import assert from "node:assert/strict";
import { test } from "node:test";
import { around, dollars, downhill, hop, sideways } from "./rail.ts";

test("a mark for every dollar between two songs, and none when there is no room", () => {
  const [a, b] = [{ x: 48, y: 300 }, { x: 48, y: 370 }];
  assert.equal(dollars(a, b, 5, true).split("M").length - 1, 4);
  assert.equal(dollars(a, b, 5, false).split("M").length - 1, 4);
  for (const gap of [-3, 0, 1, 15, 1e9]) assert.equal(dollars(a, b, gap, true), "");
});
test("the line's paths are numbers at any size", () => {
  for (const [a, b, c, d] of [[0, 0, 0, 0], [195, 192, 48, 844], [1e6, -5, 48.123, 1e7], [-3, 9, 700, 2]] as const) {
    for (const path of [downhill(a, b, c, d), sideways(a, b, c), around(a, b, c, d), ...Object.values(hop({ x: a, y: b }, { x: c, y: d }, true)), ...Object.values(hop({ x: a, y: b }, { x: c, y: d }, false))]) {
      assert.match(path, /^M/);
      assert.doesNotMatch(path, /NaN|Infinity|undefined|e\+/);
    }
  }
});
