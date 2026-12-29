import { assert, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import * as SqlClient from "effect/sql/SqlClient";

import {
  BUILD_MIGRATION_HEAD,
  checkMigrationHistory,
  checkMigrations,
  migrationManifest,
  runMigrations,
} from "./Migrations.ts";
import * as NodeSqliteClient from "@t3tools/shared/nodeSqliteClient";

const backfillLayer = it.layer(NodeSqliteClient.layer({ filename: ":memory:" }));
const idempotencyLayer = it.layer(NodeSqliteClient.layer({ filename: ":memory:" }));
const v2UpgradeLayer = it.layer(NodeSqliteClient.layer({ filename: ":memory:" }));
const postV2UpgradeLayer = it.layer(NodeSqliteClient.layer({ filename: ":memory:" }));
const clashLayer = it.layer(NodeSqliteClient.layer({ filename: ":memory:" }));

// The whole fork block, recorded the way live Forma databases carry it.
const recordForkBlock = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  yield* sql`
    INSERT INTO effect_sql_migrations (migration_id, name)
    VALUES
      (935, 'ProjectionProjectComponentPreviewConfig'),
      (936, 'ProjectionProjectComponentPreviewWorkspaceRecords'),
      (937, 'ResetProjectComponentPreviewState'),
      (938, 'ReconcileLegacyForkMigrationHistory'),
      (939, 'ThreadExtensionQueue'),
      (940, 'ProjectionThreadsForkLineage'),
      (941, 'ReconcileLegacyForkUpstreamOverlap')
  `.withoutTransform;
});

backfillLayer("Migrations backfill", (it) => {
  it.effect("applies upstream migrations that sort below an already-recorded fork 9xx id", () =>
    Effect.gen(function* () {
      const sql = yield* SqlClient.SqlClient;

      // A fork database that merged before upstream shipped 035: everything
      // through 34 ran, and a fork migration in the reserved 9xx block is
      // the latest recorded id. 941 is safe to fake as applied — it only
      // replays idempotent upstream migrations.
      yield* runMigrations({ toMigrationInclusive: 34 });
      yield* sql`
          INSERT INTO effect_sql_migrations (migration_id, name)
          VALUES (941, 'ReconcileLegacyForkUpstreamOverlap')
        `.withoutTransform;

      // The stock Migrator would skip everything below 941. The backfill
      // pass must apply upstream 035 and the fork block anyway.
      yield* runMigrations();

      const columns = yield* sql<{ readonly name: string }>`
          PRAGMA table_info(projection_threads)
        `;
      const names = new Set(columns.map((column) => column.name));
      assert.ok(names.has("title_regeneration_request_id"));

      const recorded = yield* sql<{ readonly migration_id: number }>`
          SELECT migration_id FROM effect_sql_migrations ORDER BY migration_id
        `;
      const ids = new Set(recorded.map((row) => Number(row.migration_id)));
      assert.ok(ids.has(35));
      assert.ok(ids.has(935));
      assert.ok(ids.has(940));
    }),
  );
});

v2UpgradeLayer("Migrations backfill V2 upgrade", (it) => {
  it.effect(
    "applies upstream 041-190, including OrchestrationV2, on a Forma 040 + 9xx ledger",
    () =>
      Effect.gen(function* () {
        const sql = yield* SqlClient.SqlClient;

        // The live Forma ledger before the V2 merge: upstream 1-40 plus the
        // whole fork block, so the stock Migrator's high-water mark is 941.
        yield* runMigrations({ toMigrationInclusive: 40 });
        yield* recordForkBlock;

        // The 9xx high-water mark must not hide the pending upstream ids: startup migrates
        // only while `latest` is below the build head.
        assert.strictEqual((yield* checkMigrations()).latest, 40);
        const executed = yield* runMigrations();
        assert.deepStrictEqual(
          executed.map(([id]) => id),
          Array.from({ length: 150 }, (_, index) => index + 41),
        );
        assert.strictEqual((yield* checkMigrations()).latest, BUILD_MIGRATION_HEAD);

        const tables = yield* sql<{ readonly name: string }>`
          SELECT name FROM sqlite_master
          WHERE type = 'table' AND name = 'orchestration_v2_projection_threads'
        `;
        assert.strictEqual(tables.length, 1);
        assert.deepStrictEqual(yield* runMigrations(), []);
      }),
  );
});

postV2UpgradeLayer("Migrations backfill after V2", (it) => {
  it.effect("applies upstream 097-190 on a Forma ledger already through 096", () =>
    Effect.gen(function* () {
      // The live Forma ledger before the 0.0.31 sync: upstream 1-96 plus the
      // fork block. The V2 id check must not treat 097-190 as skipped.
      yield* runMigrations({ toMigrationInclusive: 96 });
      yield* recordForkBlock;

      const executed = yield* runMigrations();
      assert.deepStrictEqual(
        executed.map(([id]) => id),
        Array.from({ length: 94 }, (_, index) => index + 97),
      );
      assert.deepStrictEqual(yield* runMigrations(), []);
    }),
  );

  it("reports the last id before the first unrecorded one as latest", () => {
    const ledger = (through: number) =>
      migrationManifest
        .filter(([id]) => id <= through || id >= 935)
        .map(([id, name]) => ({ id, name }));
    assert.strictEqual(checkMigrationHistory(ledger(96)).latest, 96);
    assert.strictEqual(checkMigrationHistory(ledger(190)).latest, BUILD_MIGRATION_HEAD);
    assert.strictEqual(checkMigrationHistory([]).latest, 0);
  });
});

clashLayer("Migrations backfill V2 clash", (it) => {
  it.effect("still refuses a V2 id recorded under another name", () =>
    Effect.gen(function* () {
      const sql = yield* SqlClient.SqlClient;
      yield* runMigrations({ toMigrationInclusive: 59 });
      yield* recordForkBlock;
      yield* sql`
        INSERT INTO effect_sql_migrations (migration_id, name)
        VALUES (60, 'SiteLocalMigration')
      `.withoutTransform;

      const exit = yield* Effect.exit(runMigrations());
      assert.isTrue(Exit.isFailure(exit));
      assert.include(String(exit), "60_ThreadSnapshotWindowIndexes (recorded: SiteLocalMigration)");
    }),
  );
});

idempotencyLayer("Migrations backfill idempotency", (it) => {
  it.effect("records nothing new when the schema is current", () =>
    Effect.gen(function* () {
      const sql = yield* SqlClient.SqlClient;

      yield* runMigrations();
      const executed = yield* runMigrations();
      assert.deepStrictEqual(executed, []);

      const recorded = yield* sql<{ readonly count: number }>`
        SELECT COUNT(*) AS count FROM effect_sql_migrations
      `;
      assert.ok(Number(recorded[0]?.count) > 0);
    }),
  );
});
