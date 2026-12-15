import { test } from "node:test";
import assert from "node:assert/strict";
import fc from "fast-check";
import { setRoom, moveDivider, dividerAt } from "./split.ts";
import { evenSplit } from "./fair.ts";

test("raising one room takes evenly from the rest", () => {
  assert.deepEqual(setRoom([100, 100, 100], 0, 160, 300), [160, 70, 70]);
  assert.deepEqual(setRoom([100, 100, 100], 0, 40, 300), [40, 130, 130]);
  assert.deepEqual(setRoom([100, 100, 100], 1, 101, 300), [99, 101, 100]);
});

test("a room can't go above the rent or below zero", () => {
  assert.deepEqual(setRoom([100, 100, 100], 2, 1000, 300), [0, 0, 300]);
  assert.deepEqual(setRoom([100, 100, 100], 2, -5, 300), [150, 150, 0]);
  assert.deepEqual(setRoom([0, 290, 10], 0, 30, 300), [30, 270, 0]);
});

test("dividers move value between neighbours only", () => {
  assert.deepEqual(moveDivider([100, 100, 100], 0, 130), [130, 70, 100]);
  assert.deepEqual(moveDivider([100, 100, 100], 1, 150), [100, 50, 150]);
  assert.deepEqual(moveDivider([100, 100, 100], 1, 999), [100, 200, 0]);
  assert.equal(dividerAt([100, 50, 150], 1), 150);
});

test("property: edits always keep the total and never go negative", () => {
  fc.assert(fc.property(fc.integer({ min: 2, max: 8 }), fc.integer({ min: 8, max: 10_000_000 }), fc.array(fc.tuple(fc.nat(7), fc.integer({ min: -1000, max: 10_000_000 }), fc.boolean()), { maxLength: 30 }), (n, rent, edits) => {
    let v = evenSplit(rent, n);
    for (const [r, x, divider] of edits) {
      v = divider ? moveDivider(v, r % (n - 1), x) : setRoom(v, r % n, x, rent);
      if (v.reduce((a, b) => a + b, 0) !== rent || v.some((y) => y < 0 || !Number.isInteger(y))) return false;
    }
    return true;
  }), { numRuns: 500 });
});
