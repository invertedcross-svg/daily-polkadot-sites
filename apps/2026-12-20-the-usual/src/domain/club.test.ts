import { test } from "node:test";
import assert from "node:assert/strict";
import fc from "fast-check";
import {
  WEEK, bakeList, card, clockTime, costOf, currentWeek, cutoff, dateShort, dayName, isDue, nextBuy, openWeek, orderWords, phaseOf,
  pickupEnd, pickupStart, pluralName, sparesLeft, usualState, weeksCovered, windowWords,
  type Bakery, type Result, type Usual, type UsualWeek, type WeekView,
} from "./club.ts";

const C = 1_000_000n;
const EST = { offsetMin: -300 };
// Saturday 26 December 2026, 9 am in Somerville (14:00 UTC).
const SAT = Date.UTC(2026, 11, 26, 14, 0, 0) / 1000;
const BAKERY: Bakery = {
  id: 1, baker: "0x1e5", name: "Small Hours Bakery", firstPickup: SAT, pickupLength: 2 * 3600, cutoffBefore: 37 * 3600,
  items: [
    { name: "Country loaf", price: 12n * C, spares: 6 },
    { name: "Seeded rye", price: 13n * C, spares: 2 },
    { name: "Olive and rosemary", price: 14n * C, spares: 2 },
    { name: "Bun box", price: 16n * C, spares: 2 },
  ],
  usualCount: 0,
};
const usual = (id: number, who: string, qty: number[], extra: Partial<Usual> = {}): Usual => ({
  id, regular: who, bakery: 1, qty, every: 1, startWeek: 0, weeklyCap: costOf(BAKERY.items, qty), active: true, ...extra,
});

test("the schedule: Thursday 8 pm cutoff, Saturday 9 to 11 pickup, in the bakery's clock", () => {
  const c = cutoff(BAKERY, 0);
  assert.equal(dayName(c, EST), "Thursday");
  assert.equal(clockTime(c, EST), "8 pm");
  assert.equal(dayName(pickupStart(BAKERY, 0), EST), "Saturday");
  assert.equal(dateShort(pickupStart(BAKERY, 0), EST), "26 Dec");
  assert.equal(windowWords(pickupStart(BAKERY, 0), pickupEnd(BAKERY, 0), EST), "9 to 11 am");
  assert.equal(windowWords(SAT + 2 * 3600, SAT + 4 * 3600, EST), "11 am to 1 pm");
  assert.equal(clockTime(SAT + 3 * 3600, EST), "noon");
  assert.equal(clockTime(SAT + 1800, EST), "9:30 am");
  assert.equal(pickupStart(BAKERY, 2) - pickupStart(BAKERY, 0), 2 * WEEK);
});

test("open week and current week move at the cutoff and at the end of pickup", () => {
  const c0 = cutoff(BAKERY, 0);
  assert.equal(openWeek(BAKERY, c0 - 1), 0);
  assert.equal(openWeek(BAKERY, c0), 1);
  assert.equal(currentWeek(BAKERY, c0 - 1), 0);
  assert.equal(currentWeek(BAKERY, c0 + 10), 0); // closed, being baked
  assert.equal(currentWeek(BAKERY, pickupEnd(BAKERY, 0) - 1), 0);
  assert.equal(currentWeek(BAKERY, pickupEnd(BAKERY, 0)), 1);
  assert.equal(phaseOf(BAKERY, 0, c0 - 1), "open");
  assert.equal(phaseOf(BAKERY, 0, c0), "closed");
  assert.equal(phaseOf(BAKERY, 0, SAT), "pickup");
  assert.equal(phaseOf(BAKERY, 0, pickupEnd(BAKERY, 0)), "over");
  fc.assert(fc.property(fc.integer({ min: 0, max: 520 * WEEK }), (dt) => {
    const now = BAKERY.firstPickup - BAKERY.cutoffBefore - WEEK + dt;
    const w = openWeek(BAKERY, now);
    assert.ok(now < cutoff(BAKERY, w), "the open week's orders are open");
    if (w > 0) assert.ok(now >= cutoff(BAKERY, w - 1), "the week before has closed");
  }));
});

test("every week and every other week", () => {
  const u = usual(1, "0xa", [1, 0, 0, 0], { every: 2, startWeek: 3 });
  assert.deepEqual([2, 3, 4, 5, 6, 7].map((w) => isDue(u, w)), [false, true, false, true, false, true]);
  assert.equal(isDue(usual(2, "0xb", [1, 0, 0, 0]), 0), true);
});

test("words: orders, plurals, money", () => {
  assert.equal(orderWords(BAKERY.items, [1, 0, 0, 0]), "1 country loaf");
  assert.equal(orderWords(BAKERY.items, [2, 1, 0, 0]), "2 country loaves and 1 seeded rye");
  assert.equal(orderWords(BAKERY.items, [1, 1, 1, 2]), "1 country loaf, 1 seeded rye, 1 olive and rosemary and 2 bun boxes");
  assert.equal(orderWords(BAKERY.items, [0, 0, 0, 0]), "nothing");
  assert.equal(pluralName("Baguette"), "Baguettes");
  assert.equal(pluralName("Morning buns"), "Morning buns");
  assert.equal(pluralName("Seeded rye"), "Seeded rye");
  assert.equal(pluralName("Olive and rosemary"), "Olive and rosemary");
  assert.equal(costOf(BAKERY.items, [1, 1, 0, 0]), 25n * C);
  assert.equal(weeksCovered(96n * C, 12n * C), 8);
  assert.equal(weeksCovered(11n * C, 12n * C), 0);
  assert.equal(weeksCovered(5n, 0n), 0);
});

const view = (usuals: UsualWeek[], extra: Partial<WeekView> = {}): WeekView => ({
  bakery: BAKERY,
  week: { index: 0, cancelled: false, baked: false, paidOut: false, bought: 0, held: 0n, refunded: 0n, spares: [6, 2, 2, 2], sparesSold: [0, 0, 0, 0] },
  usuals, spares: [], handedOver: [], ...extra,
});
const uw = (u: Usual, skipped = false, result: Result = "none"): UsualWeek => ({ usual: u, skipped, result, paid: result === "bought" ? costOf(BAKERY.items, u.qty) : 0n });

test("the bake list: Mira on, Theo bought, June skipped, Leo couldn't pay, Sam's spares", () => {
  const mira = usual(1, "0xa", [1, 0, 0, 0]);
  const theo = usual(2, "0xb", [1, 1, 0, 0]);
  const june = usual(3, "0xc", [0, 0, 1, 0]);
  const leo = usual(4, "0xd", [1, 0, 0, 0]);
  const rosa = usual(5, "0xe", [0, 1, 0, 0], { every: 2, startWeek: 1 });
  const v = view([uw(mira), uw(theo, false, "bought"), uw(june, true), uw(leo, false, "could-not-pay"), uw(rosa)], {
    spares: [{ buyer: "0xf", qty: [2, 0, 0, 0], paid: 24n * C }, { buyer: "0xb", qty: [0, 0, 1, 0], paid: 14n * C }],
    handedOver: ["0xB"],
  });
  const l = bakeList(v);
  assert.deepEqual(l.fromUsuals, [2, 1, 0, 0]);
  assert.deepEqual(l.fromSpares, [2, 0, 1, 0]);
  assert.deepEqual(l.total, [4, 1, 1, 0]);
  assert.equal(l.items, 6);
  assert.deepEqual([l.due, l.skipped, l.toRun, l.bought, l.notBought], [4, 1, 1, 1, 1]);
  assert.equal(l.held, 25n * C + 24n * C + 14n * C);
  assert.equal(l.expected, 12n * C);
  assert.deepEqual(l.pending, [1]);
  assert.equal(l.missed[0].who, "0xd");
  const theoLine = l.lines.find((x) => x.who === "0xb")!;
  assert.deepEqual(theoLine.qty, [1, 1, 1, 0], "Theo's spare joins his usual on one line");
  assert.equal(theoLine.handedOver, true);
  assert.equal(l.lines.find((x) => x.who === "0xf")!.state, "spares");
  assert.equal(usualState(uw(rosa), 0), "not-due");
  assert.equal(usualState(uw({ ...mira, active: false }), 0), "not-due");
  assert.equal(sparesLeft(v.week, 0), 6);
});

test("property: the bake list adds up", () => {
  const arbUsual = fc.record({
    qty: fc.array(fc.integer({ min: 0, max: 3 }), { minLength: 4, maxLength: 4 }).filter((q) => q.some((x) => x > 0)),
    every: fc.constantFrom(1 as const, 2 as const),
    startWeek: fc.integer({ min: 0, max: 2 }),
    active: fc.boolean(),
    skipped: fc.boolean(),
    result: fc.constantFrom<Result>("none", "bought", "over-cap", "could-not-pay"),
  });
  fc.assert(fc.property(fc.array(arbUsual, { minLength: 0, maxLength: 60 }), fc.integer({ min: 0, max: 3 }), (rows, w) => {
    const usuals = rows.map((r, i) => {
      const u = usual(i + 1, `0x${(i + 1).toString(16)}`, r.qty, { every: r.every, startWeek: r.startWeek, active: r.active });
      // The contract only stores a result for a due week.
      const due = r.active && isDue(u, w);
      return uw(u, due && r.result === "none" ? r.skipped : false, due ? r.result : "none");
    });
    const l = bakeList({ ...view(usuals), week: { ...view([]).week, index: w } });
    assert.equal(l.due, l.skipped + l.toRun + l.bought + l.notBought);
    const lineSum = [0, 1, 2, 3].map((i) => l.lines.reduce((s, x) => s + x.qty[i], 0));
    assert.deepEqual(lineSum, l.total);
    assert.equal(l.items, l.total.reduce((a, b) => a + b, 0));
    assert.equal(l.held, l.lines.reduce((s, x) => s + x.paid, 0n));
    assert.equal(l.pending.length, l.toRun);
  }), { numRuns: 300 });
});

test("the punch card: bought, skipped, missed, off and ahead, turning over every eight weeks", () => {
  const u = usual(1, "0xa", [1, 0, 0, 0]);
  const results = new Map<number, { skipped: boolean; result: Result }>([
    [0, { skipped: false, result: "bought" }],
    [1, { skipped: true, result: "none" }],
    [2, { skipped: false, result: "could-not-pay" }],
    [3, { skipped: false, result: "bought" }],
  ]);
  // Monday of week 4.
  const now = cutoff(BAKERY, 4) - 3 * 86_400;
  const slots = card(BAKERY, u, results, now);
  assert.deepEqual(slots.map((s) => s.state), ["bought", "skipped", "missed", "bought", "next", "ahead", "ahead", "ahead"]);
  assert.equal(slots[0].at, SAT);
  // Week 9: the second card.
  const later = card(BAKERY, u, results, cutoff(BAKERY, 9) - 3600);
  assert.equal(later[0].week, 8);
  assert.equal(later[0].state, "missed", "a week that closed with nothing run counts as missed");
  // Every other week shows its off weeks.
  const fortnight = card(BAKERY, usual(2, "0xb", [1, 0, 0, 0], { every: 2 }), new Map(), cutoff(BAKERY, 0) - 3600);
  assert.deepEqual(fortnight.map((s) => s.state).slice(0, 4), ["next", "off", "ahead", "off"]);
  // An ended order shows nothing ahead.
  const ended = card(BAKERY, { ...u, active: false }, new Map(), cutoff(BAKERY, 0) - 3600);
  assert.ok(ended.every((s) => s.state === "ended"));
});

test("the next week a standing order buys in passes skips and off weeks", () => {
  const u = usual(1, "0xa", [1, 0, 0, 0], { every: 2 });
  const now = cutoff(BAKERY, 0) - 3600;
  assert.equal(nextBuy(BAKERY, u, new Set(), now), 0);
  assert.equal(nextBuy(BAKERY, u, new Set([0]), now), 2);
  assert.equal(nextBuy(BAKERY, { ...u, active: false }, new Set(), now), null);
});
