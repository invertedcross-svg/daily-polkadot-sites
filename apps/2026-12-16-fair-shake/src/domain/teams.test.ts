import { test } from "node:test";
import assert from "node:assert/strict";
import fc from "fast-check";
import { balance, snake, type Player } from "./teams.ts";

// size "max" so fast-check really generates groups up to `max` (its default size stops near 10)
const players = (max: number, min = 0) =>
  fc.array(fc.integer({ min: 1, max: 5 }), { minLength: min, maxLength: max, size: "max" }).map((ls) => ls.map((level, i): Player => ({ id: "p" + String(i).padStart(2, "0"), level })));

function brute(ps: Player[], k: number): number {
  const n = ps.length;
  const base = Math.floor(n / k), extra = n % k;
  let best = Infinity;
  const assign = new Array<number>(n).fill(0);
  const rec = (i: number) => {
    if (i === n) {
      const sizes = new Array(k).fill(0), tot = new Array(k).fill(0);
      assign.forEach((t, j) => { sizes[t]++; tot[t] += ps[j].level; });
      if (sizes.filter((s) => s === base + 1).length !== extra || sizes.some((s) => s !== base && s !== base + 1)) return;
      best = Math.min(best, Math.max(...tot) - Math.min(...tot));
      return;
    }
    for (let t = 0; t < k; t++) { assign[i] = t; rec(i + 1); }
  };
  rec(0);
  return best;
}

test("every player is on exactly one team and sizes differ by at most one", () => {
  fc.assert(fc.property(players(32), fc.integer({ min: 1, max: 4 }), (ps, k) => {
    const r = balance(ps, k);
    const ids = r.teams.flat().map((p) => p.id).sort();
    assert.deepEqual(ids, ps.map((p) => p.id).sort());
    const sizes = r.teams.map((t) => t.length);
    assert.ok(Math.max(...sizes) - Math.min(...sizes) <= 1);
    r.teams.forEach((t, j) => assert.equal(t.reduce((s, p) => s + p.level, 0), r.totals[j]));
    if (ps.length) assert.equal(r.gap, Math.max(...r.totals) - Math.min(...r.totals));
  }), { numRuns: 150 });
});

test("the gap is the smallest possible (brute force on small groups)", () => {
  fc.assert(fc.property(players(9), fc.integer({ min: 2, max: 3 }), (ps, k) => {
    fc.pre(ps.length >= k);
    assert.equal(balance(ps, k).gap, brute(ps, k));
  }), { numRuns: 150 });
});

test("never worse than a snake draft", () => {
  fc.assert(fc.property(players(32), fc.integer({ min: 2, max: 4 }), (ps, k) => {
    fc.pre(ps.length >= k);
    assert.ok(balance(ps, k).gap <= snake(ps, k).gap);
  }), { numRuns: 150 });
});

test("the same players always give the same teams, whatever order they come in", () => {
  fc.assert(fc.property(players(20), fc.integer({ min: 1, max: 4 }), (ps, k) => {
    const a = balance(ps, k).teams.map((t) => t.map((p) => p.id).sort().join()).sort();
    const b = balance([...ps].reverse(), k).teams.map((t) => t.map((p) => p.id).sort().join()).sort();
    assert.deepEqual(a, b);
  }), { numRuns: 100 });
});

test("32 players in 4 teams finishes quickly", () => {
  const rnd = fc.sample(players(32, 32), 12);
  for (const ps of rnd) {
    const t0 = performance.now();
    balance(ps, 4);
    assert.ok(performance.now() - t0 < 3000, "too slow");
  }
});

test("a known case: 12 players, two teams", () => {
  const ps = [5, 5, 4, 4, 4, 3, 3, 3, 2, 2, 1, 1].map((level, i) => ({ id: "p" + i, level }));
  const r = balance(ps, 2);
  assert.equal(r.gap, 1);
  assert.deepEqual(r.teams.map((t) => t.length), [6, 6]);
});
