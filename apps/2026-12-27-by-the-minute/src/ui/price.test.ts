import assert from "node:assert/strict";
import { test } from "node:test";
import { parseCash, UNIT } from "../domain/cash.ts";
import { PICKS, usual } from "./price.ts";

test("any price fills in a round sum that buys about a quarter of an hour", () => {
  assert.deepEqual(PICKS.map((p) => usual(p.rate) / UNIT), [24n, 15n, 30n]);
  assert.deepEqual(["2.75", "1.50", "0.75", "0.05", "0.01", "12"].map((s) => usual(parseCash(s)!) / UNIT), [40n, 25n, 10n, 1n, 1n, 180n]);
});
