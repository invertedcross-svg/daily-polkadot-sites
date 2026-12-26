import assert from "node:assert/strict";
import { test } from "node:test";
import fc from "fast-check";
import { awayOver, badTerms, DAY, door, DOOR, due, ends, LASTS, left, nextPart, paid, QUIET, quietAt, quote, still, weekly, type Pack, type Teacher } from "./pack.ts";

const T0 = 1_800_000_000;
const packs = fc.record({ count: fc.integer({ min: 2, max: 12 }), price: fc.bigInt({ min: 12n, max: 10n ** 12n }), more: fc.bigInt({ min: 0n, max: 10n ** 9n }) })
  .chain(({ count, price, more }) => fc.integer({ min: 0, max: count - 1 }).map((taken): Pack => {
    const floor = (price + BigInt(count) - 1n) / BigInt(count), single = floor + more > price ? price : floor + more;
    return { id: 1, teacher: 1, who: "0xa", name: "A", count, taken, state: "open", boughtAt: T0, awayBefore: 0, price, single, back: 0n };
  }));
const teacher = (over: Partial<Teacher> = {}): Teacher => ({ id: 1, who: "0xb", terms: { count: 10, mats: 12, price: 150n, single: 20n }, name: "Ines", what: "Yoga", place: "Hall", zone: "UTC", lastTaught: T0, awayFrom: 0, awayTo: 0, awayAll: 0, stoppedAt: 0, open: 1, aside: 0n, earned: 0n, ...over });

test("property: the parts add up to the price, and no part differs from another by more than one unit", () => {
  fc.assert(fc.property(packs, (p) => {
    assert.equal(due(p, p.count), p.price);
    assert.equal(paid(p) + still(p), p.price);
    const each = Array.from({ length: p.count }, (_, i) => nextPart({ ...p, taken: i }));
    assert.equal(each.reduce((a, b) => a + b, 0n), p.price);
    assert.ok(each.every((x) => x - p.price / BigInt(p.count) <= 1n && x >= p.price / BigInt(p.count)));
  }));
});

test("property: closing a pack never makes or loses money, and stopping pays a student at least as much as leaving", () => {
  fc.assert(fc.property(packs, fc.integer({ min: 0, max: 200 }), (p, days) => {
    const now = T0 + days * DAY, on = quote(p, teacher({ lastTaught: now }), now), stopped = quote(p, teacher({ lastTaught: now, stoppedAt: now }), now);
    for (const q of [on, stopped]) { assert.equal(q.back + q.toTeacher, still(p)); assert.ok(q.back >= 0n && q.toTeacher >= 0n); }
    assert.ok(stopped.back >= on.back);
    assert.equal(stopped.toTeacher, 0n);
  }));
});

test("three weeks without a class gives everything back, and time away does not count", () => {
  const p: Pack = { id: 1, teacher: 1, who: "0xa", name: "A", count: 10, taken: 6, state: "open", boughtAt: T0, awayBefore: 0, price: 150n, single: 20n, back: 0n };
  assert.equal(quote(p, teacher(), T0 + QUIET - 1).full, false);
  assert.deepEqual(quote(p, teacher(), T0 + QUIET), { back: 60n, toTeacher: 0n, full: true, why: "quiet" });
  const gone = teacher({ awayFrom: T0 + 5 * DAY, awayTo: T0 + 16 * DAY, awayAll: 11 * DAY });
  assert.equal(quietAt(p, gone), T0 + QUIET + 11 * DAY);
  assert.equal(ends(p, gone), T0 + LASTS + 11 * DAY);
  assert.equal(left(p), 4);
  // bought after the time away was named, or half way through it
  assert.equal(awayOver(gone, T0), 0);
  assert.equal(awayOver(gone, T0 + 10 * DAY), 5 * DAY);
  assert.equal(awayOver(gone, T0 + 20 * DAY), 11 * DAY);
});

test("the door opens 30 minutes before a class and shuts when it ends", () => {
  const c = { id: 1, teacher: 1, start: T0, minutes: 60, mats: 2, came: 1, off: false, paid: 0n }, t = teacher();
  assert.deepEqual([T0 - DOOR - 1, T0 - DOOR, T0 + 3599, T0 + 3600].map((n) => door(c, t, n)), ["soon", "open", "open", "over"]);
  assert.equal(door({ ...c, came: 2 }, t, T0), "full");
  assert.equal(door({ ...c, off: true }, t, T0), "off");
});

test("terms: a pack is never dearer per class than one class", () => {
  const x = { count: 10, mats: 12, price: 150n, single: 20n };
  assert.equal(badTerms(x), false);
  for (const bad of [{ single: 14n }, { single: 151n }, { count: 1 }, { count: 13 }, { mats: 0 }, { price: 5n }]) assert.equal(badTerms({ ...x, ...bad }), true);
});

test("weekly dates skip the time away and never pass 30", () => {
  const at = (d: number) => ({ weekday: d % 7, start: T0 + d * DAY + 3600 });
  assert.deepEqual(weekly([1, 4], at, 2, T0, { awayFrom: 0, awayTo: 0 }).map((s) => (s - T0 - 3600) / DAY), [1, 4, 8, 11]);
  assert.deepEqual(weekly([1, 4], at, 2, T0, { awayFrom: T0 + 3 * DAY, awayTo: T0 + 9 * DAY }).map((s) => (s - T0 - 3600) / DAY), [1, 11]);
  assert.equal(weekly([0, 1, 2, 3, 4, 5, 6], at, 20, T0, { awayFrom: 0, awayTo: 0 }).length, 30);
});
