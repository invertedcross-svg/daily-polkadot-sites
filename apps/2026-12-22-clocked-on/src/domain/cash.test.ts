import assert from "node:assert/strict";
import { test } from "node:test";
import fc from "fast-check";
import { formatCash, parseCash, UNIT } from "./cash.ts";

test("reads what people type", () => {
  for (const [text, units] of [["2", 2n * UNIT], ["$2.50", 2_500_000n], [" 1,234.5 ", 1_234_500_000n], [".75", 750_000n], ["0.000001", 1n], ["3.", 3n * UNIT]] as const) assert.equal(parseCash(text), units);
  for (const text of ["", ".", "$", "-1", "1.0000001", "1,23", "five", "1e3"]) assert.equal(parseCash(text), null);
});

test("writes whole amounts short and never rounds", () => {
  for (const [units, text] of [[44n * UNIT, "44"], [30_800_000n, "30.80"], [1n, "0.000001"], [1_234_500_000n, "1,234.50"], [0n, "0"], [-2_500_000n, "-2.50"]] as const) assert.equal(formatCash(units), text);
});

test("property: every amount survives being written and read back", () => {
  fc.assert(fc.property(fc.bigInt({ min: 0n, max: 10n ** 18n }), (u) => parseCash(formatCash(u)) === u));
});
