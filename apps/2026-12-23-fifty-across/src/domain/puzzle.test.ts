import assert from "node:assert/strict";
import { test } from "node:test";
import fc from "fast-check";
import { COLD_CASE, ICE_CREAM_VAN, SHORT_DAYS } from "../demo/puzzles.ts";
import { answersOf, cutsOf, faultOf, frontOf, matches, runsOn, shapeOf, startsFree, usualCut, type Puzzle } from "./puzzle.ts";

const ALL = [SHORT_DAYS, COLD_CASE, ICE_CREAM_VAN];
const shape = fc.integer({ min: 5, max: 15 }).chain((w) => fc.array(fc.array(fc.constantFrom(".", ".", ".", "#"), { minLength: w, maxLength: w }).map((r) => r.join("")), { minLength: 5, maxLength: 15 }));

test("the sample's puzzles are whole, and can be cut", () => {
  for (const p of ALL) { assert.equal(faultOf(p), null); assert.ok(cutsOf(p.rows).includes(usualCut(p.rows))); }
  assert.deepEqual(answersOf(shapeOf(SHORT_DAYS.rows)).length, 32);
});

test("every answer is a longest run, and numbers rise in reading order", () => {
  fc.assert(fc.property(shape, (s) => {
    const w = s[0]!.length, flat = s.join(""), answers = answersOf(s);
    for (const a of answers) {
      const step = a.dir === "across" ? 1 : w, from = a.cells[0]!, to = a.cells.at(-1)!;
      assert.ok(a.cells.length >= 2 && a.cells.every((i) => flat[i] === "."));
      const before = from - step, after = to + step;
      if (a.dir === "across") { assert.ok(from % w === 0 || flat[before] === "#"); assert.ok(to % w === w - 1 || flat[after] === "#"); }
      else { assert.ok(before < 0 || flat[before] === "#"); assert.ok(after >= flat.length || flat[after] === "#"); }
    }
    const starts = new Map(answers.map((a) => [a.n, a.cells[0]!]));
    const inOrder = [...starts].sort((x, y) => x[0] - y[0]).map(([, i]) => i);
    assert.deepEqual(inOrder, [...inOrder].sort((x, y) => x - y));
  }), { numRuns: 200 });
});

test("the front gives away no letter and no clue of the locked half", () => {
  for (const p of ALL) for (const cut of cutsOf(p.rows)) {
    const f = frontOf(p, cut), w = f.width;
    assert.deepEqual(f.free, p.rows.slice(0, cut));
    assert.ok(f.shape.every((r) => /^[.#]+$/.test(r)));
    for (const a of answersOf(f.shape)) assert.equal(a.id in f.clues, startsFree(a, w, cut));
    assert.ok(answersOf(f.shape).some((a) => runsOn(a, w, cut)));
    assert.ok(matches(f, p));
  }
});

test("an opened puzzle that differs anywhere in its front is not the one that was sold", () => {
  const f = frontOf(SHORT_DAYS, 4);
  const other = (change: Partial<Puzzle>) => matches(f, { ...SHORT_DAYS, ...change });
  assert.equal(other({ title: "Long Days" }), false);
  assert.equal(other({ rows: SHORT_DAYS.rows.map((r, i) => (i === 0 ? "AFRO#MENS" : r)) }), false);
  assert.equal(other({ clues: { ...SHORT_DAYS.clues, "9A": "Rests" } }), false);
});

test("grids that cannot be put up say why", () => {
  const bad = (rows: string[], clues = SHORT_DAYS.clues) => faultOf({ ...SHORT_DAYS, rows, clues });
  assert.equal(bad(["ABC", "DEF", "GHI"]), "size");
  assert.equal(bad(["ABCDE", "ABCD", "ABCDE", "ABCDE", "ABCDE"]), "ragged");
  assert.equal(bad(["ABC1E", "ABCDE", "ABCDE", "ABCDE", "ABCDE"]), "letters");
  assert.equal(bad(["A#CDE", "##CDE", "ABCDE", "ABCDE", "ABCDE"]), "loose");
  assert.equal(bad(SHORT_DAYS.rows, { ...SHORT_DAYS.clues, "9A": " " }), "clue");
});
