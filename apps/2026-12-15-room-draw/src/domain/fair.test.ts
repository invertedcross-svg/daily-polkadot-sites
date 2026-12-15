import { test } from "node:test";
import assert from "node:assert/strict";
import fc from "fast-check";
import { check, divide, evenSplit, bestAssignment, maxEnvy, lcmUpTo, canonical, type Problem } from "./fair.ts";

const ok = (p: Problem) => { const o = divide(p); if (!o.ok) throw new Error("expected a result"); return o; };

/** Random problem: n people, rent, each row a random split of the rent. */
const problemArb = (min = 2, max = 6, withCaps = false) =>
  fc.integer({ min, max }).chain((n) =>
    fc.tuple(
      fc.integer({ min: n, max: 2_000_000 }),
      fc.array(fc.array(fc.integer({ min: 0, max: 1000 }), { minLength: n, maxLength: n }), { minLength: n, maxLength: n }),
      fc.array(fc.option(fc.integer({ min: 1, max: 2_000_000 }), { nil: null }), { minLength: n, maxLength: n }),
    ).map(([rent, weights, caps]) => {
      const values = weights.map((w) => {
        const total = w.reduce((a, b) => a + b, 0);
        if (total === 0) return evenSplit(rent, n);
        const row = w.map((x) => Math.floor((x * rent) / total));
        row[0]! += rent - row.reduce((a, b) => a + b, 0);
        return row;
      });
      return withCaps ? { rent, values, caps } : { rent, values };
    }),
  );

test("even split adds up and differs by at most one", () => {
  assert.deepEqual(evenSplit(1000, 3), [334, 333, 333]);
  assert.equal(evenSplit(99_999, 7).reduce((a, b) => a + b, 0), 99_999);
});

test("lcm of 1..n", () => {
  assert.equal(lcmUpTo(2), 2);
  assert.equal(lcmUpTo(4), 12);
  assert.equal(lcmUpTo(8), 840);
});

test("check catches bad input in plain categories", () => {
  assert.deepEqual(check({ rent: 100, values: [[100]] }), { kind: "rooms", detail: "between 2 and 8 rooms" });
  assert.equal(check({ rent: 0, values: [[0, 0], [0, 0]] })?.kind, "rent");
  assert.deepEqual(check({ rent: 100, values: [[60, 30], [50, 50]] }), { kind: "sum", person: 0, diff: -10 });
  assert.deepEqual(check({ rent: 100, values: [[120, -20], [50, 50]] }), { kind: "value", person: 0, room: 0 });
  assert.equal(check({ rent: 100, values: [[60, 40], [50, 50]], caps: [0, null] })?.kind, "cap");
  assert.equal(check({ rent: 100, values: [[60, 40], [50, 50]] }), null);
});

test("two people who want different rooms split the extra evenly", () => {
  // A loves room 0, B loves room 1.
  const o = ok({ rent: 1000, values: [[700, 300], [400, 600]] });
  assert.deepEqual(o.roomOf, [0, 1]);
  assert.equal(o.prices[0]! + o.prices[1]!, 1000);
  // surpluses equal: 700 - p0 = 600 - (1000 - p0) => p0 = 550
  assert.deepEqual(o.prices, [550, 450]);
  assert.deepEqual(o.surplus, [150, 150]);
});

test("identical bids mean identical surplus for everyone", () => {
  const row = [500, 300, 200];
  const o = ok({ rent: 1000, values: [row, row, row] });
  assert.deepEqual(o.prices, row);
  assert.deepEqual(o.surplus, [0, 0, 0]);
});

test("a three-room example: no one envies anyone", () => {
  const p = { rent: 300_000, values: [[150_000, 100_000, 50_000], [120_000, 120_000, 60_000], [100_000, 90_000, 110_000]] };
  const o = ok(p);
  assert.equal(o.prices.reduce((a, b) => a + b, 0), 300_000);
  assert.ok(maxEnvy(p, o) <= 1);
  assert.deepEqual(o.roomOf, [0, 1, 2]);
});

test("canonical text is stable", () => {
  const o = ok({ rent: 1000, values: [[700, 300], [400, 600]] });
  assert.equal(canonical(o, 1000), "room-draw/v1|rent=1000|rooms=0,1|prices=550,450");
});

test("property: prices add up to the rent exactly", () => {
  fc.assert(fc.property(problemArb(), (p) => { const o = ok(p); return o.prices.reduce((a, b) => a + b, 0) === p.rent; }), { numRuns: 400 });
});

test("property: nobody envies anyone by more than one cent", () => {
  fc.assert(fc.property(problemArb(), (p) => maxEnvy(p, ok(p)) <= 1), { numRuns: 400 });
});

test("property: the assignment is welfare-maximising (checked against random permutations)", () => {
  fc.assert(fc.property(problemArb(2, 6), fc.array(fc.nat(), { minLength: 8, maxLength: 8 }), (p, seeds) => {
    const n = p.values.length;
    const best = bestAssignment(p.values).reduce((s, room, i) => s + p.values[i]![room]!, 0);
    const perm = Array.from({ length: n }, (_, i) => i);
    for (let i = n - 1; i > 0; i--) { const j = seeds[i % seeds.length]! % (i + 1); [perm[i], perm[j]] = [perm[j]!, perm[i]!]; }
    return perm.reduce((s, room, i) => s + p.values[i]![room]!, 0) <= best;
  }), { numRuns: 300 });
});

test("property: two people end up with surpluses within a cent of each other", () => {
  fc.assert(fc.property(problemArb(2, 2), (p) => { const o = ok(p); return Math.abs(o.surplus[0]! - o.surplus[1]!) <= 1; }), { numRuns: 300 });
});

test("property: the result is the maximin one (no envy-free price vector does better for the worst-off)", () => {
  // Local search: nudge prices of the computed outcome; any envy-free neighbour with the same total
  // must not raise the minimum surplus by more than rounding.
  fc.assert(fc.property(problemArb(2, 5), fc.array(fc.tuple(fc.nat(), fc.nat(), fc.integer({ min: 1, max: 5000 })), { minLength: 1, maxLength: 20 }), (p, moves) => {
    const o = ok(p);
    const n = p.values.length;
    for (const [a, b, d] of moves) {
      const from = a % n, to = b % n;
      if (from === to) continue;
      const prices = o.prices.slice();
      prices[from]! -= d; prices[to]! += d;
      const surplus = o.roomOf.map((room, person) => p.values[person]![room]! - prices[room]!);
      const envyFree = o.roomOf.every((mine, person) => prices.every((pr, room) => p.values[person]![room]! - pr <= surplus[person]!));
      if (envyFree && Math.min(...surplus) > o.floor + 1) return false;
    }
    return true;
  }), { numRuns: 300 });
});

test("property: same input, same output (deterministic)", () => {
  fc.assert(fc.property(problemArb(), (p) => JSON.stringify(divide(p)) === JSON.stringify(divide(structuredClone(p)))), { numRuns: 100 });
});

test("property: caps that are never binding change nothing", () => {
  fc.assert(fc.property(problemArb(), (p) => {
    const loose = { ...p, caps: p.values.map(() => p.rent) };
    return JSON.stringify(ok(p).prices) === JSON.stringify(ok(loose).prices);
  }), { numRuns: 200 });
});

test("property: when caps can be met, nobody pays more than their cap (allowing a cent of rounding)", () => {
  fc.assert(fc.property(problemArb(2, 5, true), (p) => {
    const o = divide(p);
    if (!o.ok) return true;
    return o.roomOf.every((room, person) => { const c = p.caps?.[person]; return c == null || o.prices[room]! <= c + 1; }) && maxEnvy(p, o) <= 1;
  }), { numRuns: 300 });
});

test("caps that add up to less than the rent can't be met", () => {
  const o = divide({ rent: 1000, values: [[500, 500], [500, 500]], caps: [400, 400] });
  assert.equal(o.ok, false);
});

test("eight rooms stays fast", () => {
  const n = 8, rent = 9_999_999;
  const values = Array.from({ length: n }, (_, i) => { const row = Array.from({ length: n }, (_, j) => ((i + 3) * (j + 7)) % 13 + 1); const t = row.reduce((a, b) => a + b, 0); const r = row.map((x) => Math.floor((x * rent) / t)); r[0]! += rent - r.reduce((a, b) => a + b, 0); return r; });
  const t0 = performance.now();
  const o = ok({ rent, values });
  assert.ok(performance.now() - t0 < 1000);
  assert.ok(maxEnvy({ rent, values }, o) <= 1);
});
