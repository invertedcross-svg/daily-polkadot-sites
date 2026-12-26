import assert from "node:assert/strict";
import { test } from "node:test";
import fc from "fast-check";
import { readAsk } from "./request.ts";

const SONGS = ["Moon River", "At Last", "Piano Man", "Misty", "New York State of Mind", "Isn’t She Lovely", "1999", "Night and Day", "Fly Me to the Moon"];
const D = 1_000_000n;
const read = (t: string) => { const a = readAsk(t, SONGS); return [a.song === null ? null : SONGS[a.song], a.amount]; };

test("the ways people write it", () => {
  assert.deepEqual(read("At Last 3"), ["At Last", 3n * D]);
  assert.deepEqual(read("$2 on moon river"), ["Moon River", 2n * D]);
  assert.deepEqual(read("put 5 on Piano Man"), ["Piano Man", 5n * D]);
  assert.deepEqual(read("isnt she lovely, $2.50"), ["Isn’t She Lovely", 2_500_000n]);
  assert.deepEqual(read("new york 4"), ["New York State of Mind", 4n * D]);
  assert.deepEqual(read("misty"), ["Misty", null]);
  assert.deepEqual(read("1999"), ["1999", null]);
  assert.deepEqual(read("1999 5"), ["1999", 5n * D]);
});
test("a slip names what it may have meant, and two songs with the word are both named", () => {
  assert.deepEqual(readAsk("At Lst 3", SONGS), { song: null, near: [1], amount: 3n * D, title: "At Lst" });
  assert.deepEqual(readAsk("moon 2", SONGS).near, [0, 8]);
  assert.deepEqual(readAsk("Wonderwall 2", SONGS), { song: null, near: [], amount: 2n * D, title: "Wonderwall" });
});
test("property: any text is read without throwing, and a title with a price is always found", () => {
  fc.assert(fc.property(fc.string({ maxLength: 60 }), (t) => { readAsk(t, SONGS); }));
  fc.assert(fc.property(fc.constantFrom(...SONGS), fc.integer({ min: 1, max: 500 }), fc.boolean(), (s, n, sign) => {
    assert.deepEqual(read(`${s} ${sign ? "$" : ""}${n}`), [s, BigInt(n) * D]);
  }));
});
