import assert from "node:assert/strict";
import { test } from "node:test";
import fc from "fast-check";
import { COLD_CASE, ICE_CREAM_VAN, SHORT_DAYS } from "../demo/puzzles.ts";
import { readFile, toIpuz } from "./puz.ts";
import { answersOf, shapeOf, type Puzzle } from "./puzzle.ts";

/** A .puz file as Across Lite writes it. */
function puz(p: Puzzle, scrambled = 0): Uint8Array {
  const w = p.rows[0]!.length, h = p.rows.length, grid = p.rows.join("").replace(/#/g, ".");
  const order = answersOf(shapeOf(p.rows)).sort((x, y) => x.n - y.n || (x.dir === "across" ? -1 : 1));
  const latin = (s: string) => [...s].map((c) => ({ "’": 0x92, "“": 0x93, "”": 0x94 })[c] ?? c.charCodeAt(0));
  const strings = [p.title, `by ${p.by}`, "", ...order.map((a) => p.clues[a.id]!), ""].flatMap((s) => [...latin(s), 0]);
  const head = new Uint8Array(0x34);
  head.set(latin("ACROSS&DOWN"), 2);
  head[0x2c] = w; head[0x2d] = h; head[0x2e] = order.length; head[0x32] = scrambled;
  return Uint8Array.from([...head, ...latin(grid), ...latin(grid.replace(/[A-Z]/g, "-")), ...strings]);
}

test("a .puz file reads back as its puzzle", () => {
  for (const p of [SHORT_DAYS, COLD_CASE, ICE_CREAM_VAN]) assert.deepEqual(readFile(puz(p)), { ok: true, puzzle: p });
});
test("an .ipuz file reads back as its puzzle, and that is the copy a buyer keeps", () => {
  for (const p of [SHORT_DAYS, COLD_CASE, ICE_CREAM_VAN]) assert.deepEqual(readFile(new TextEncoder().encode(toIpuz(p))), { ok: true, puzzle: p });
});
test("a scrambled, empty or foreign file says why", () => {
  const why = (b: Uint8Array) => { const r = readFile(b); return r.ok ? "ok" : r.why; };
  assert.equal(why(puz(SHORT_DAYS, 4)), "scrambled");
  assert.equal(why(puz({ ...SHORT_DAYS, rows: SHORT_DAYS.rows.map((r) => r.replace(/[A-Z]/g, "X")) })), "no-answers");
  assert.equal(why(new TextEncoder().encode('{"title":"x"}')), "no-answers");
  assert.equal(why(new TextEncoder().encode("hello")), "unknown");
});
test("no file makes it throw, or gives a puzzle that could not be put up", () => {
  fc.assert(fc.property(fc.uint8Array({ maxLength: 300 }), (b) => { assert.equal(readFile(b).ok, false); }));
  const whole = puz(SHORT_DAYS);
  fc.assert(fc.property(fc.nat(whole.length), (n) => { const r = readFile(whole.slice(0, n)); assert.ok(!r.ok || n > whole.length - 40); }), { numRuns: 80 });
});
