import assert from "node:assert/strict";
import { test } from "node:test";
import fc from "fast-check";
import type { Hex } from "../chain/ports.ts";
import { partSeed, placeOf } from "./place.ts";

const seed = fc.uint8Array({ minLength: 32, maxLength: 32 }).map((b) => `0x${Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("")}` as Hex);

test("every place is taken exactly once, whatever the seed and the size of the crowd", () => {
  fc.assert(fc.property(seed, fc.integer({ min: 1, max: 260 }), (s, n) => {
    const places = Array.from({ length: n }, (_, i) => placeOf(s, i, n));
    assert.equal(new Set(places).size, n);
    assert.ok(places.every((p) => p >= 0 && p < n));
  }), { numRuns: 60 });
});

test("coming first or last changes nothing: 12 of 16 is three in four for everyone", () => {
  const won = new Array<number>(16).fill(0);
  for (let d = 0; d < 1200; d++) for (let i = 0; i < 16; i++) if (placeOf(partSeed(`0x${d.toString(16).padStart(64, "0")}`, 1), i, 16) < 12) won[i]!++;
  for (const w of won) assert.ok(Math.abs(w - 900) < 75, `${w} of 1200`);
});
