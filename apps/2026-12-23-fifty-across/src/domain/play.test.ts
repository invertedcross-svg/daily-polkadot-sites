import assert from "node:assert/strict";
import { test } from "node:test";
import fc from "fast-check";
import { SHORT_DAYS } from "../demo/puzzles.ts";
import { answersIn, blank, boardOf, canType, erase, inHand, isDone, isPacked, loadMarks, morning, pickUp, show, step, tap, turn, type, wrongs, type Hand, type Marks } from "./play.ts";
import { frontOf } from "./puzzle.ts";

const front = frontOf(SHORT_DAYS, 4), half = boardOf(front, null), whole = boardOf(front, SHORT_DAYS);
const right: Marks = { letters: [...whole.shape].map((c, i) => (c === "#" ? "" : whole.right[i]!)), shown: [] };
const key = fc.oneof(fc.constantFrom("tap", "next", "back", "erase", "show", "up", "left"), fc.constantFrom(..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"));

test("whatever is pressed, the hand stays on an open square and no letter lands on a locked or black one", () => {
  fc.assert(fc.property(fc.boolean(), fc.array(fc.tuple(key, fc.nat(80)), { maxLength: 120 }), (paid, presses) => {
    const b = paid ? whole : half;
    let m = blank(b), h: Hand = pickUp(b, m);
    for (const [k, at] of presses) {
      if (k === "tap") h = tap(b, h, at);
      else if (k === "next" || k === "back") h = turn(b, m, h, k === "next" ? 1 : -1);
      else if (k === "up") h = step(b, h, -1, 0);
      else if (k === "left") h = step(b, h, 0, -1);
      else ({ marks: m, hand: h } = k === "erase" ? erase(b, m, h) : k === "show" ? show(b, m, h) : type(b, m, h, k));
      assert.ok(canType(b, h.cell));
      assert.ok(inHand(b, h).cells.includes(h.cell));
      m.letters.forEach((ch, i) => assert.ok(ch === "" || canType(b, i)));
      for (const i of m.shown) assert.equal(m.letters[i], b.right[i]);
    }
    assert.deepEqual(loadMarks(b, JSON.parse(JSON.stringify(m))), m);
  }), { numRuns: 120 });
});

test("showing every letter finishes the grid, and the sun only rises", () => {
  let m = blank(whole), h = pickUp(whole, m), last = 0;
  for (let k = 0; k < 200 && !isDone(whole, m); k++) {
    ({ marks: m, hand: h } = show(whole, m, h));
    if (whole.right[h.cell] === m.letters[h.cell]) h = turn(whole, m, h, 1, true);
    assert.ok(morning(whole, m) >= last);
    last = morning(whole, m);
  }
  assert.ok(isDone(whole, m));
  assert.equal(last, 1);
  assert.equal(m.shown.length, 67);
});

test("a full grid with a wrong letter is packed and not done, and only that square is wrong", () => {
  const letters = [...right.letters];
  letters[0] = letters[0] === "Z" ? "Y" : "Z";
  assert.deepEqual([isPacked(whole, { letters, shown: [] }), isDone(whole, { letters, shown: [] }), wrongs(whole, { letters, shown: [] })], [true, false, [0]]);
  assert.deepEqual([isDone(whole, right), answersIn(whole, right)], [true, 32]);
  assert.equal(isDone(half, right), false); // the free half alone is never the whole puzzle
});

test("an answer that runs on keeps the hand at the lock", () => {
  const m = blank(half), leads = half.answers.find((a) => a.id === "12D")!;
  let at = { marks: m, hand: { cell: leads.cells[0]!, dir: "down" as const } as Hand };
  for (const ch of "LE") at = type(half, at.marks, at.hand, ch);
  assert.equal(at.hand.cell, leads.cells[1]);
  assert.equal(inHand(half, at.hand).id, "12D");
});

test("damaged marks load as far as they make sense", () => {
  for (const x of [null, 3, "x", {}, { letters: "ABC" }]) assert.deepEqual(loadMarks(half, x), blank(half));
  const m = loadMarks(half, { letters: ["A", "?", "bb", 4, "Q", "M"], shown: [0, 1, 99, "2"] });
  assert.deepEqual([m.letters.slice(0, 6), m.shown], [["A", "", "", "", "", "M"], [0]]);
});
