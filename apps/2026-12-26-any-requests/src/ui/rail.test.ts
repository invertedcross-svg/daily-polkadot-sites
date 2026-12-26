import assert from "node:assert/strict";
import { test } from "node:test";
import { around, downhill, hop, sideways } from "./rail.ts";

test("the line's paths are numbers at any size", () => {
  for (const [a, b, c, d] of [[0, 0, 0, 0], [195, 192, 48, 844], [1e6, -5, 48.123, 1e7], [-3, 9, 700, 2]] as const) {
    for (const path of [downhill(a, b, c, d), sideways(a, b, c), around(a, b, c, d), ...Object.values(hop({ x: a, y: b }, { x: c, y: d }, true)), ...Object.values(hop({ x: a, y: b }, { x: c, y: d }, false))]) {
      assert.match(path, /^M/);
      assert.doesNotMatch(path, /NaN|Infinity|undefined|e\+/);
    }
  }
});
