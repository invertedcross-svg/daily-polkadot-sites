// The in-memory club follows TheUsual.sol's rules (contracts/test/TheUsual.t.sol checks the
// contract; this checks the mirror the demo and the chat tests run on).

import { test } from "node:test";
import assert from "node:assert/strict";
import fc from "fast-check";
import { FakeClub } from "./fake.ts";
import { ChainError } from "./types.ts";
import { cutoff, pickupEnd, pickupStart } from "../domain/club.ts";

const BAKER = "0x00000000000000000000000000000000000000b1";
const A = "0x00000000000000000000000000000000000000a1";
const B = "0x00000000000000000000000000000000000000a2";
const T0 = 1_800_000_000;
const ITEMS = [{ name: "Country loaf", price: 12_000_000n, spares: 2 }, { name: "Seeded rye", price: 13_000_000n, spares: 0 }];

function club() {
  const c = new FakeClub(T0);
  const id = c.apply({ fn: "openBakery", name: "Small Hours", items: ITEMS, firstPickup: T0 + 3 * 86_400, pickupLength: 7200, cutoffBefore: 133_200 }, BAKER)!;
  c.mint(A, 100_000_000n);
  c.mint(B, 100_000_000n);
  return { c, id, b: { firstPickup: T0 + 3 * 86_400, pickupLength: 7200, cutoffBefore: 133_200 } };
}

const code = (f: () => unknown) => { try { f(); return null; } catch (e) { return e instanceof ChainError ? e.code : "other"; } };

test("a usual buys once at the cutoff, within its cap and its allowance", async () => {
  const { c, id, b } = club();
  const u = c.apply({ fn: "join", bakery: id, qty: [1, 1], every: 1, weeklyCap: 25_000_000n, allowance: 50_000_000n }, A)!;
  assert.equal(code(() => c.apply({ fn: "buyUsuals", bakery: id, week: 0, ids: [u] }, BAKER)), "TooEarly");
  c.setNow(cutoff(b, 0) + 1);
  c.apply({ fn: "buyUsuals", bakery: id, week: 0, ids: [u] }, B); // anyone may run it
  c.apply({ fn: "buyUsuals", bakery: id, week: 0, ids: [u] }, BAKER); // a second run charges nothing
  assert.equal(c.cash.get(A), 75_000_000n);
  assert.equal((await c.week(id, 0)).week.held, 25_000_000n);
  assert.equal((await c.history(u, [0])).get(0)?.result, "bought");
});

test("a usual over its cap, or past its allowance, isn't charged", async () => {
  const { c, id, b } = club();
  const cheap = c.apply({ fn: "join", bakery: id, qty: [1, 0], every: 1, weeklyCap: 12_000_000n, allowance: 50_000_000n }, A)!;
  const broke = c.apply({ fn: "join", bakery: id, qty: [0, 1], every: 1, weeklyCap: 13_000_000n, allowance: 5_000_000n }, B)!;
  c.apply({ fn: "setItem", bakery: id, item: 0, name: "Country loaf", price: 14_000_000n, spares: 2 }, BAKER);
  c.setNow(cutoff(b, 0) + 1);
  c.apply({ fn: "buyUsuals", bakery: id, week: 0, ids: [cheap, broke] }, BAKER);
  const h = await c.history(cheap, [0]);
  assert.equal(h.get(0)?.result, "over-cap");
  assert.equal((await c.history(broke, [0])).get(0)?.result, "could-not-pay");
  assert.equal(c.cash.get(A), 100_000_000n);
  assert.equal(c.cash.get(B), 100_000_000n);
});

test("a skip holds until the cutoff and only for a week the usual is due", () => {
  const { c, id, b } = club();
  const u = c.apply({ fn: "join", bakery: id, qty: [1, 0], every: 2, weeklyCap: 12_000_000n, allowance: 50_000_000n }, A)!;
  assert.equal(code(() => c.apply({ fn: "skip", usual: u, week: 1, on: true }, A)), "NotDue");
  assert.equal(code(() => c.apply({ fn: "skip", usual: u, week: 0, on: true }, B)), "NotYours");
  c.apply({ fn: "skip", usual: u, week: 0, on: true }, A);
  c.setNow(cutoff(b, 0));
  assert.equal(code(() => c.apply({ fn: "skip", usual: u, week: 0, on: false }, A)), "TooLate");
});

test("spares are paid at once and can't oversell", () => {
  const { c, id } = club();
  c.allow(A, 50_000_000n);
  c.apply({ fn: "buySpares", bakery: id, week: 0, qty: [2, 0] }, A);
  assert.equal(c.cash.get(A), 76_000_000n);
  c.allow(B, 50_000_000n);
  assert.equal(code(() => c.apply({ fn: "buySpares", bakery: id, week: 0, qty: [1, 0] }, B)), "SoldOut");
  assert.equal(code(() => c.apply({ fn: "buySpares", bakery: id, week: 0, qty: [0, 1] }, B)), "SoldOut");
});

test("the baker collects only after a baked pickup; an unbaked week is refunded", async () => {
  const { c, id, b } = club();
  const u = c.apply({ fn: "join", bakery: id, qty: [1, 0], every: 1, weeklyCap: 12_000_000n, allowance: 50_000_000n }, A)!;
  c.setNow(cutoff(b, 0) + 1);
  c.apply({ fn: "buyUsuals", bakery: id, week: 0, ids: [u] }, BAKER);
  c.setNow(pickupStart(b, 0) + 60);
  assert.equal(code(() => c.apply({ fn: "collect", bakery: id, week: 0 }, BAKER)), "NotBaked");
  assert.equal(code(() => c.apply({ fn: "refund", bakery: id, week: 0 }, A)), "NotYet");
  c.setNow(pickupEnd(b, 0));
  assert.equal(code(() => c.apply({ fn: "markBaked", bakery: id, week: 0 }, BAKER)), "PastWeek");
  c.apply({ fn: "refund", bakery: id, week: 0 }, A);
  assert.equal(c.cash.get(A), 100_000_000n);
  assert.equal(code(() => c.apply({ fn: "refund", bakery: id, week: 0 }, A)), "NothingToRefund");
});

test("money is never made or lost: what left the regulars is held, paid out or refunded", async () => {
  await fc.assert(fc.asyncProperty(
    fc.array(fc.record({ a: fc.integer({ min: 0, max: 3 }), r: fc.integer({ min: 0, max: 2 }), cap: fc.integer({ min: 10, max: 60 }), allow: fc.integer({ min: 0, max: 120 }) }), { minLength: 1, maxLength: 6 }),
    fc.boolean(),
    async (orders, bake) => {
      const { c, id, b } = club();
      const people = orders.map((_, i) => `0x${(0xc0 + i).toString(16).padStart(40, "0")}`);
      const ids: number[] = [];
      orders.forEach((o, i) => {
        c.mint(people[i], 200_000_000n);
        if (o.a + o.r === 0 || BigInt(o.a) * 12_000_000n + BigInt(o.r) * 13_000_000n > BigInt(o.cap) * 1_000_000n) return;
        ids.push(c.apply({ fn: "join", bakery: id, qty: [o.a, o.r], every: 1, weeklyCap: BigInt(o.cap) * 1_000_000n, allowance: BigInt(o.allow) * 1_000_000n }, people[i])!);
      });
      c.setNow(cutoff(b, 0) + 1);
      c.apply({ fn: "buyUsuals", bakery: id, week: 0, ids }, BAKER);
      if (bake) c.apply({ fn: "markBaked", bakery: id, week: 0 }, BAKER);
      c.setNow(pickupEnd(b, 0) + 1);
      if (bake) c.apply({ fn: "collect", bakery: id, week: 0 }, BAKER);
      else for (const p of people) { try { c.apply({ fn: "refund", bakery: id, week: 0 }, p); } catch { /* nothing to refund */ } }
      const total = [...people, BAKER].reduce((s, p) => s + (c.cash.get(p) ?? 0n), 0n);
      assert.equal(total, BigInt(people.length) * 200_000_000n);
      for (const p of people) assert.ok((c.cash.get(p) ?? 0n) <= 200_000_000n);
    },
  ), { numRuns: 60 });
});
