import assert from "node:assert/strict";
import { test } from "node:test";
import { first, lasted, money, nth } from "./words.ts";

test("money reads as people write it", () => {
  assert.deepEqual([500_000n, 1_000_000n, 1_250_000n, 1_500_000n, 18_450_000n, 45_000n, 0n].map(money), ["50¢", "$1", "$1.25", "$1.50", "$18.45", "$0.045", "0¢"]);
});
test("a first name is taken only from a name in two parts", () => {
  assert.deepEqual(["Dev Malhotra", "Sean O’Neill", "Ward 6 night shift", "Hollis", "Two Of Us", "Fifty Across"].map(first), ["Dev", "Sean", "Ward 6 night shift", "Hollis", "Two Of Us", "Fifty Across"]);
});
test("places and times", () => {
  assert.deepEqual([1, 2, 3, 4, 11, 12, 13, 21, 24, 111].map(nth), ["1st", "2nd", "3rd", "4th", "11th", "12th", "13th", "21st", "24th", "111th"]);
  assert.deepEqual([10, 60, 1440, 7200, 86_400 * 3].map(lasted), ["1 minute", "1 minute", "24 minutes", "2 hours", "3 days"]);
});
