import assert from "node:assert/strict";
import { test } from "node:test";
import { SHORT_DAYS } from "../demo/puzzles.ts";
import { blank, boardOf } from "./play.ts";
import { frontOf } from "./puzzle.ts";
import { asked, handFor, hear, writeIn } from "./talk.ts";

const b = boardOf(frontOf(SHORT_DAYS, 4), null), leads = b.answers.find((a) => a.id === "12D")!;

test("a typed message is a clue's name, an answer, or both", () => {
  const id = (t: string) => { const s = hear(b, t); return [s.clue?.id ?? null, s.word, s.unknown]; };
  assert.deepEqual(id("leads"), [null, "LEADS", null]);
  assert.deepEqual(id("12 Down"), ["12D", "", null]);
  assert.deepEqual(id("12d: leads"), ["12D", "LEADS", null]);
  assert.deepEqual(id("9 across LEAN"), ["9A", "LEAN", null]);
  assert.deepEqual(id("99a"), [null, "", "99A"]);
  assert.deepEqual(id("café"), [null, "CAFE", null]);
});
test("an answer that runs into the locked half goes in as far as it can", () => {
  const w = writeIn(b, blank(b), leads, "LEADS");
  assert.deepEqual([w.locked, w.changed, w.marks.letters.filter(Boolean)], [3, 0, ["L", "E"]]);
  assert.equal(writeIn(b, w.marks, leads, "SLOPE").changed, 2);
  assert.equal(asked(b, w.marks, leads), "12 Down (5): A detective follows them\nL E _ _ _");
});
test("a clue in the locked half cannot be taken in hand", () => {
  assert.equal(handFor(b, "21A"), null);
  assert.equal(handFor(b, "12D")?.dir, "down");
});
