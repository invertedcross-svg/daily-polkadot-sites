import { test } from "node:test";
import assert from "node:assert/strict";
import fc from "fast-check";
import { settle } from "./settle.ts";
import type { Meta } from "./codec.ts";

const meta: Meta = { title: "Villa", currency: "EUR", rent: 300000, period: "stay", rooms: [{ name: "Master", tags: [] }, { name: "Twin", tags: [] }, { name: "Bunk", tags: [] }] };
const who = (i: number) => `0x${String(i).repeat(40)}`;

test("a normal draw: everyone placed, prices add up, nobody would swap", () => {
  const s = settle({ drawId: 3, round: 0, meta, members: [
    { who: who(1), bid: { values: [150000, 100000, 50000], cap: null } },
    { who: who(2), bid: { values: [120000, 120000, 60000], cap: null } },
    { who: who(3), bid: { values: [100000, 90000, 110000], cap: null } },
  ] });
  assert.equal(s.prices.reduce((a, b) => a + b, 0), 300000);
  assert.deepEqual(s.placements.map((p) => p.room), [0, 1, 2]);
  for (const p of s.placements) assert.ok(p.margin.every((m) => m >= -1), "no envy beyond a cent");
  assert.equal(s.capsIgnored, false);
  assert.match(s.text, /^room-draw\/v1\|draw=3\|round=0\|rent=300000\|members=0x1+,0x2+,0x3+\|rooms=0,1,2\|prices=\d+,\d+,\d+\|caps=none$/);
});

test("an unreadable or wrong bid counts as an even split, and says so", () => {
  const s = settle({ drawId: 1, round: 2, meta, members: [
    { who: who(1), bid: { values: [150000, 100000, 50000], cap: null } },
    { who: who(2), bid: null },
    { who: who(3), bid: { values: [1, 2, 3], cap: null } },
  ] });
  assert.deepEqual(s.placements.map((p) => p.bidCounted), ["own", "even", "even"]);
});

test("caps are honoured when they can be, and dropped for everyone when they can't", () => {
  const base = [
    { who: who(1), bid: { values: [150000, 100000, 50000], cap: null as number | null } },
    { who: who(2), bid: { values: [140000, 100000, 60000], cap: null as number | null } },
    { who: who(3), bid: { values: [100000, 100000, 100000], cap: null as number | null } },
  ];
  const free = settle({ drawId: 1, round: 0, meta, members: base });
  assert.equal(free.placements[0]!.price, 133334); // the master costs more than this person can pay
  const capped = settle({ drawId: 1, round: 0, meta, members: base.map((m, i) => (i === 0 ? { ...m, bid: { ...m.bid, cap: 130000 } } : m)) });
  assert.equal(capped.capsIgnored, false);
  assert.equal(capped.placements[0]!.room, 0);
  assert.ok(capped.placements[0]!.price <= 130000);
  assert.equal(capped.placements[0]!.capMet, true);
  assert.equal(capped.prices.reduce((a, b) => a + b, 0), 300000);
  const impossible = settle({ drawId: 1, round: 0, meta, members: base.map((m) => ({ ...m, bid: { ...m.bid, cap: 1000 } })) });
  assert.equal(impossible.capsIgnored, true);
  assert.match(impossible.text, /caps=ignored$/);
  assert.equal(impossible.placements[0]!.capMet, false);
});

test("property: the settlement text is the same however often it is worked out", () => {
  fc.assert(fc.property(fc.array(fc.array(fc.nat({ max: 100 }), { minLength: 3, maxLength: 3 }), { minLength: 3, maxLength: 3 }), (w) => {
    const members = w.map((row, i) => {
      const t = row.reduce((a, b) => a + b, 0) || 1;
      const v = row.map((x) => Math.floor((x * meta.rent) / t));
      v[0]! += meta.rent - v.reduce((a, b) => a + b, 0);
      return { who: who(i + 1), bid: { values: v, cap: null } };
    });
    const a = settle({ drawId: 9, round: 1, meta, members });
    const b = settle({ drawId: 9, round: 1, meta, members: structuredClone(members) });
    return a.text === b.text && a.prices.reduce((x, y) => x + y, 0) === meta.rent;
  }), { numRuns: 200 });
});
