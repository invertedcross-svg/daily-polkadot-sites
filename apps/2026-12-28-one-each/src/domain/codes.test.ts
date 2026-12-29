import assert from "node:assert/strict";
import { test } from "node:test";
import fc from "fast-check";
import { boxOf, openCode, readCodes, sealCodes } from "./codes.ts";

const key = (n: number) => new Uint8Array(32).fill(n + 1);

test("each phone opens its own code and nobody else can", async () => {
  await fc.assert(fc.asyncProperty(fc.array(fc.string({ minLength: 1, maxLength: 60, unit: "grapheme" }), { minLength: 1, maxLength: 9 }), async (codes) => {
    const file = await sealCodes(codes, codes.map((_, i) => boxOf(key(i))), key(200));
    for (const [i, c] of codes.entries()) assert.equal(await openCode(file, key(i)), c);
    assert.equal(await openCode(file, key(50)), null);
  }), { numRuns: 25 });
});

test("a changed byte opens nothing, and a cut file does no harm", async () => {
  const file = await sealCodes(["KEY-1"], [boxOf(key(1))], key(9));
  for (const at of [0, 5, 45, file.length - 1]) { const bad = file.slice(); bad[at]! ^= 1; assert.equal(await openCode(bad, key(1)), null); }
  assert.equal(await openCode(file.slice(0, 40), key(1)), null);
  assert.equal(await openCode(new Uint8Array(), key(1)), null);
});

test("codes are read one to a line", () => {
  assert.deepEqual(readCodes(" A-1 \r\n\nB-2\n"), ["A-1", "B-2"]);
});
