import assert from "node:assert/strict";
import { test } from "node:test";
import fc from "fast-check";
import { crowdOf, every, lateAt, nextTime, placed, shapeFor, spotOf, tidy } from "./say.ts";
import { at } from "./when.ts";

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
test("what is given picks its own shape until someone picks another", () => {
  for (const [what, shape] of [["loaves", 0], ["Friday tickets", 1], ["beta keys", 2], ["old bikes", 3], ["jars of honey", 4], ["tomato seedlings", 5], ["signed copies", 6], ["", 3]] as const) assert.equal(shapeFor(what), shape, what);
});

test("the hour to come by travels with the place", () => {
  for (const h of [0, 9, 12, 23, null]) assert.deepEqual(spotOf(placed("the side door", h)), { spot: "the side door", until: h });
  assert.deepEqual(spotOf("open until late"), { spot: "open until late", until: null });
  assert.equal(placed("", 12), "");
  const r = { closesAt: at(2027, 1, 2, 10) };
  assert.equal(lateAt("the side door", r), null);
  assert.equal(lateAt("the side door, until 12 pm", r), at(2027, 1, 2, 12));
  assert.equal(lateAt("the side door, until 9 am", r), at(2027, 1, 3, 9)); // the next morning
});
