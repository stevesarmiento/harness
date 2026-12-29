import * as Effect from "effect/Effect";

import upstream032AuthPairingProofKeyThumbprint from "./032_AuthPairingProofKeyThumbprint.ts";
import upstream033ProjectionThreadsSettled from "./033_ProjectionThreadsSettled.ts";
import upstream034ProjectionThreadsSnoozed from "./034_ProjectionThreadsSnoozed.ts";

// Fork: legacy Forma databases recorded their own migrations under ids 32-34, so upstream's
// 032-034 never ran there and columns such as `settled_override` are missing (938 only covers
// 26-31). Upstream 032-034 guard on PRAGMA table_info, so replaying them is safe on every
// database; the stale history rows stay, because the migrator orders by id only.
export default Effect.gen(function* () {
  yield* upstream032AuthPairingProofKeyThumbprint;
  yield* upstream033ProjectionThreadsSettled;
  yield* upstream034ProjectionThreadsSnoozed;
});
