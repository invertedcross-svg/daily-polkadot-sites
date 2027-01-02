import assert from "node:assert/strict";
import { test } from "node:test";
import { cut, flight, mix, side, tones, type Flight } from "./stairs.ts";

// Five minutes, the first one free, each 20 wide and 10 high.
const DOWN: Flight = { down: true, lefts: [0, 20, 40, 60, 80], tops: [0, 0, 10, 20, 30], right: 100 };
const UP: Flight = { down: false, lefts: [0, 20, 40, 60, 80], tops: [30, 30, 20, 10, 0], right: 100 };
const D = { x: 8, y: 5, thick: 6 };

test("the front edge of the stairs is the chart's own line", () => {
  for (const f of [DOWN, UP]) {
    const edge = side(f, D).slice(0, f.tops.length * 2);
    f.tops.forEach((y, i) => assert.deepEqual(edge.slice(i * 2, i * 2 + 2), [[f.lefts[i], y], [f.lefts[i + 1] ?? 100, y]]));
  }
});

test("a cut in the middle of a minute keeps both halves on the same line, above and below", () => {
  for (const f of [DOWN, UP]) {
    const a = cut(f, 0, 50)!, b = cut(f, 50, 100)!;
    const end = side(a, D), start = side(b, D);
    assert.equal(a.right, 50);
    assert.equal(b.lefts[0], 50);
    assert.equal(a.tops.at(-1), b.tops[0]);
    assert.ok(Math.abs(end.find(([x], i) => x === 50 && i >= a.tops.length * 2)![1] - start.at(-1)![1]) < 1e-9);
  }
  assert.equal(cut(DOWN, 50, 50), null);
});

test("only stairs that go down show their risers, and nothing is drawn for a minute that costs nothing", () => {
  const c = { ground: "#808080", yours: "#000000", theirs: "#ffffff", now: "#0000ff" };
  assert.equal(flight(DOWN, D, tones(c, true)).length, 5 + 3 + 2);
  assert.equal(flight(UP, D, tones(c, false)).length, 5 + 2);
  assert.equal(mix("#000000", "#ffffff", 0.5), "#808080");
});
