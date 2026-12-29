import { describe, expect, it } from "vite-plus/test";
import * as Schema from "effect/Schema";
import { VcsDriverKind } from "@t3tools/contracts/vcs";

const decodeVcsDriverKind = Schema.decodeSync(VcsDriverKind);

describe("VCS contracts", () => {
  it("keeps git as a supported driver kind", () => {
    expect(decodeVcsDriverKind("git")).toBe("git");
  });
});
