import assert from "node:assert/strict";
import { test } from "node:test";
import fc from "fast-check";
import type { Row } from "./board.ts";
import { trim } from "./night.ts";

const rows = (n: number): Row[] => Array.from({ length: n }, (_, i) => ({ key: `s${i}`, title: `Song ${i}`, right: `$${n - i}`, weight: n - i, mark: "song" }));

test("a long line keeps its first song, yours, and says how many are between", () => {
  assert.deepEqual(trim(rows(3), 2).map((r) => r.key), ["s0", "s1", "s2"]);
  assert.deepEqual(trim(rows(9), 1).map((r) => r.key), ["s0", "s1", "s2", "s3"]);
  const far = trim(rows(9), 5);
  assert.deepEqual(far.map((r) => r.key), ["s0", "more", "s5", "s6"]);
  assert.equal(far[1]!.title, "4 more");
  assert.deepEqual(trim(rows(9), 8).map((r) => r.key), ["s0", "more", "s7", "s8"]);
});
test("property: whatever the length, your song is on the screen and at most four rows are", () => {
  fc.assert(fc.property(fc.integer({ min: 1, max: 60 }), fc.nat(), (n, k) => {
    const at = k % n, shown = trim(rows(n), at);
    assert.ok(shown.length <= 4);
    assert.ok(shown.some((r) => r.key === `s${at}`));
    assert.equal(shown[0]!.key, "s0");
  }));
});
