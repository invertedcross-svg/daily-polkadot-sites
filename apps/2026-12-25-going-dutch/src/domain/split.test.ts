import assert from "node:assert/strict";
import { test } from "node:test";
import fc from "fast-check";
import { back, cost, covered, drop, FREE_AT, freeFrom, isFree, MAX_ASK, MIN_ASK, next, now, plan, share } from "./split.ts";

const costs = fc.record({ ask: fc.bigInt({ min: MIN_ASK, max: MAX_ASK }), first: fc.integer({ min: 1, max: 60 }) });

test("$42 over 14 people: the fifteenth pays $2.80, and each of the others gets 20 cents", () => {
  const p = { ask: 3_000_000n, first: 14, count: 14 };
  assert.equal(cost(p), 42_000_000n);
  assert.equal(next(p), 2_800_000n);
  assert.equal(drop(p), 200_000n);
  assert.equal(back({ ...p, count: 18 }, { joined: true, paid: 2_800_000n, taken: 0n }), 466_666n);
  assert.equal(freeFrom(p), 84);
});

test("property: everyone ends even, the maker gets the cost and no more, and there is always enough to pay back", () => {
  fc.assert(fc.property(costs, fc.integer({ min: 1, max: 200 }), (c, n) => {
    let maker = 0n, held = 0n;
    const paid: bigint[] = [];
    for (let i = 1; i <= n; i++) {
      const pays = next({ ...c, count: i - 1 });
      paid.push(pays);
      if (i <= c.first) maker += pays; else held += pays;
      const owed = paid.reduce((a, x) => a + back({ ...c, count: i }, { joined: true, paid: x, taken: 0n }), 0n);
      assert.ok(owed <= held);
    }
    const even = new Set(paid.map((x) => x - back({ ...c, count: n }, { joined: true, paid: x, taken: 0n })));
    assert.equal(even.size, 1);
    assert.equal(maker, covered({ ...c, count: n }));
    assert.ok(maker <= cost(c));
  }), { numRuns: 60 });
});

test("property: a share never goes up, and joining later never costs more than 50 cents less", () => {
  fc.assert(fc.property(costs, fc.integer({ min: 1, max: 500 }), (c, n) => assert.ok(share(c, n + 1) <= share(c, n))));
  // Whoever joins before it is free ends at the share everyone ends at. Whoever waits for free saves that share.
  fc.assert(fc.property(costs, (c) => {
    const n = freeFrom(c);
    assert.ok(isFree({ ...c, count: n }) && share(c, n) <= FREE_AT);
    assert.ok(!isFree({ ...c, count: n - 1 }));
  }));
});

test("a plan turns a cost into a share", () => {
  assert.deepEqual(plan(42_000_000n, 14), { ask: 3_000_000n, first: 14 });
  assert.equal(plan(42_000_000n, 60), null); // under $1 each
  assert.equal(plan(42_000_000n, 1), null); // over $25
  assert.equal(now({ ask: 3_000_000n, first: 14, count: 0 }), 3_000_000n);
});
