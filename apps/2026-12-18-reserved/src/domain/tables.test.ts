import { test } from "node:test";
import assert from "node:assert/strict";
import fc from "fast-check";
import { bestTable, freeTables, openStarts, planAll, type Stay, type Want } from "./tables.ts";

// Cevichería Marisol: tables 1-6 seat two, 7-10 seat four, 11-12 seat six.
const MARISOL = [2, 2, 2, 2, 2, 2, 4, 4, 4, 4, 6, 6];
const SAT8 = 1_798_329_600; // any half-hour; the tests only use differences
const H = 3600;

const seatsArb = fc.array(fc.integer({ min: 1, max: 8 }), { minLength: 1, maxLength: 6 });
const wantArb = fc.record({
  start: fc.integer({ min: 0, max: 12 }).map((k) => SAT8 + k * 1800),
  mins: fc.constantFrom(60, 90, 120),
  party: fc.integer({ min: 1, max: 8 }),
});
const stayArb = (tables: number) => fc.record({
  table: fc.integer({ min: 0, max: tables - 1 }),
  start: fc.integer({ min: 0, max: 12 }).map((k) => SAT8 + k * 1800),
  len: fc.constantFrom(3600, 5400, 7200),
}).map((s) => ({ table: s.table, start: s.start, end: s.start + s.len }));

/** Stays on the same table never overlap (what the contract enforces). */
function consistent(stays: Stay[]): Stay[] {
  const out: Stay[] = [];
  for (const s of stays) if (!out.some((o) => o.table === s.table && o.start < s.end && s.start < o.end)) out.push(s);
  return out;
}

const fits = (seats: number[], stays: Stay[], t: number, w: Want) =>
  seats[t] >= w.party && !stays.some((s) => s.table === t && s.start < w.start + w.mins * 60 && w.start < s.end);

test("Daniel's four at 8 on an empty Saturday gets a four-top, not the six", () => {
  assert.equal(bestTable(MARISOL, [], { start: SAT8, mins: 120, party: 4 }), 6);
  assert.equal(bestTable(MARISOL, [], { start: SAT8, mins: 120, party: 6 }), 10);
  assert.equal(bestTable(MARISOL, [], { start: SAT8, mins: 120, party: 7 }), null);
});

test("best fit in time: the table whose gap the stay fills most closely", () => {
  const held: Stay[] = [{ table: 6, start: SAT8 - 2 * H, end: SAT8 }, { table: 7, start: SAT8 - 4 * H, end: SAT8 - 2 * H }];
  assert.equal(bestTable(MARISOL, held, { start: SAT8, mins: 120, party: 3 }), 6);
});

test("the chosen table always seats the party and is free for the whole stay", () => {
  fc.assert(fc.property(seatsArb, wantArb, fc.array(fc.integer({ min: 0, max: 1e6 })), (seats, w, raw) => {
    const held = consistent(raw.map((r) => ({ table: r % seats.length, start: SAT8 + (r % 13) * 1800, end: SAT8 + (r % 13) * 1800 + 5400 })));
    const t = bestTable(seats, held, w);
    if (t === null) assert.equal(freeTables(seats, held, w).length, 0);
    else {
      assert.ok(fits(seats, held, t, w));
      // No free table is smaller.
      for (const o of freeTables(seats, held, w)) assert.ok(seats[o] >= seats[t]);
    }
  }));
});

/** Every assignment by brute force: does one exist? */
function anyAssignment(seats: number[], held: Stay[], wants: Want[]): boolean {
  const go = (i: number, stays: Stay[]): boolean => {
    if (i === wants.length) return true;
    for (let t = 0; t < seats.length; t++) {
      if (!fits(seats, stays, t, wants[i])) continue;
      if (go(i + 1, [...stays, { table: t, start: wants[i].start, end: wants[i].start + wants[i].mins * 60 }])) return true;
    }
    return false;
  };
  return go(0, held);
}

test("saving several entries at once: a valid plan whenever one exists, and only then", () => {
  fc.assert(fc.property(
    seatsArb.chain((seats) => fc.tuple(fc.constant(seats), fc.array(stayArb(seats.length), { maxLength: 6 }), fc.array(wantArb, { minLength: 1, maxLength: 5 }))),
    ([seats, raw, wants]) => {
      const held = consistent(raw);
      const plan = planAll(seats, held, wants);
      const exists = anyAssignment(seats, held, wants);
      assert.equal(plan.ok, exists);
      if (plan.ok) {
        const stays = [...held];
        wants.forEach((w, i) => {
          const t = plan.tables[i];
          assert.ok(fits(seats, stays, t, w), `want ${i} doesn't fit table ${t}`);
          stays.push({ table: t, start: w.start, end: w.start + w.mins * 60 });
        });
      } else {
        assert.ok(plan.stuck >= 0 && plan.stuck < wants.length);
      }
    },
  ), { numRuns: 300 });
});

test("a plan that needs a swap: the five goes to the six-top so the second six still fits", () => {
  const seats = [4, 6, 6];
  const wants: Want[] = [{ start: SAT8, mins: 120, party: 5 }, { start: SAT8, mins: 120, party: 6 }, { start: SAT8, mins: 120, party: 3 }];
  const plan = planAll(seats, [], wants);
  assert.ok(plan.ok);
  if (plan.ok) assert.deepEqual([...plan.tables].sort(), [0, 1, 2]);
  const nope = planAll([4, 6], [], wants);
  assert.equal(nope.ok, false);
});

test("Marisol's phone bookings: Mr Herrera's two at 7 and Ana's five at 8:30", () => {
  const plan = planAll(MARISOL, [{ table: 6, start: SAT8, end: SAT8 + 2 * H }], [
    { start: SAT8 - H, mins: 120, party: 2 },
    { start: SAT8 + 1800, mins: 120, party: 5 },
  ]);
  assert.deepEqual(plan, { ok: true, tables: [0, 10] });
});

test("open times: a party of six waits until a six-top comes free", () => {
  const held: Stay[] = [{ table: 10, start: SAT8, end: SAT8 + 2 * H }, { table: 11, start: SAT8 - H, end: SAT8 + H }];
  const starts = [SAT8 - H, SAT8, SAT8 + H, SAT8 + 2 * H];
  assert.deepEqual(openStarts(MARISOL, held, starts, 6, 120), [SAT8 + H, SAT8 + 2 * H]);
  assert.deepEqual(openStarts(MARISOL, held, starts, 2, 120), starts);
});
