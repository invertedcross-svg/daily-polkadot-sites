import assert from "node:assert/strict";
import { test } from "node:test";
import { startWith, steps } from "./caller.ts";

test("at any price the sum a page opens with is one of its answers", () => {
  const terms = { name: "Lina", about: "", free: 0, every: 10 };
  for (const rate of [1n, 50_000n, 199_999n, 200_000n, 400_000n, 1_000_000n, 1_999_999n, 2_000_000n, 3_000_000n, 90_000_000n]) for (const walkIn of [false, true]) {
    const p = { terms: { ...terms, rate, walkIn } };
    assert.ok(steps(p).map((n) => BigInt(n) * rate).includes(startWith(p)), `${rate} ${walkIn}`);
  }
  const at = (rate: bigint, walkIn = false) => startWith({ terms: { ...terms, rate, walkIn } }) / rate;
  assert.deepEqual([at(1_000_000n), at(3_000_000n), at(400_000n, true), at(100_000n)], [15n, 10n, 60n, 20n]);
});
