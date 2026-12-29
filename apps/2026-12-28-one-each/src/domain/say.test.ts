import assert from "node:assert/strict";
import { test } from "node:test";
import fc from "fast-check";
import { crowdOf, every, nextTime, tidy } from "./say.ts";

test("what people type keeps its characters whole and fits the contract", () => {
  fc.assert(fc.property(fc.string({ unit: "grapheme", maxLength: 90 }), (s) => {
    const t = tidy(s, 60);
    assert.ok(new TextEncoder().encode(t).length <= 60);
    assert.ok(!/[\ud800-\udbff](?![\udc00-\udfff])/.test(t));
    assert.equal(tidy(t, 60), t);
  }));
});
test("a pictured crowd is never bigger than the picture, and shows someone missing out only when someone does", () => {
  fc.assert(fc.property(fc.integer({ min: 0, max: 5000 }), fc.integer({ min: 1, max: 5000 }), (want, count) => {
    const c = crowdOf(want, count);
    assert.ok(c.people <= 20 && c.miss <= c.people);
    assert.equal(c.miss > 0, want > count);
    if (want <= 20) assert.deepEqual(c, { people: want, miss: Math.max(0, want - count) });
  }));
});
test("the rhythm is said the way people say it", () => {
  assert.equal(every(7 * 86400), "every week");
  assert.equal(nextTime(86400), "tomorrow");
  assert.equal(nextTime(0), "next time");
});
