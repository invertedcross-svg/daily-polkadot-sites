import assert from "node:assert/strict";
import { test } from "node:test";
import fc from "fast-check";
import { UNIT } from "./cash.ts";
import * as sale from "./sale.ts";
import type { Moved, Sale, Terms } from "./sale.ts";

const ONE = 1_797_714_000; // Wren's Saturday, 1:00 pm
const at = (min: number) => ONE + min * 60;
const usd = (n: number) => BigInt(Math.round(n * 100)) * (UNIT / 100n);
const terms: Terms = { stall: "Halloran Flowers", place: "Alder Street market", what: "Paperwhites", count: 14, from: usd(12), floor: usd(4), step: usd(0.5), every: 180, closesAt: at(60), collectBy: at(90) };
const ok = <T>(x: T | string): T => { assert.notEqual(typeof x, "string", String(x)); return x as T; };
const wren = (over: Partial<Terms> = {}) => ok<Sale>(sale.open({ ...terms, ...over }, 1, "wren", ONE));
const yes = (s: Sale, who: string, min: number) => ok(sale.sayYes(s, who, usd(12), who, at(min))).sale;

test("the price falls 50 cents every three minutes, from $12 to $4", () => {
  const s = wren();
  for (const [min, price] of [[0, 12], [2.9, 12], [3, 11.5], [24, 8], [33, 6.5], [48, 4], [59, 4]]) assert.equal(sale.priceNow(s, at(min)), usd(price), `${min} min`);
  assert.deepEqual(sale.nextFall(s, at(25)), { at: at(27), price: usd(7.5) });
  assert.equal(sale.nextFall(s, at(50)), null);
  assert.equal(sale.running(s, at(60)), false);
});

test("the minute a price is reached is known from the start", () => {
  const s = wren();
  assert.equal(sale.reaches(s, usd(6)), at(36));
  assert.equal(sale.reaches(s, usd(6.2)), at(36));
  assert.equal(sale.reaches(s, usd(12)), ONE);
  assert.equal(sale.reaches(s, usd(3)), null);
  assert.equal(sale.reaches(wren({ closesAt: at(30) }), usd(4)), null);
});

test("the last bunch stops the price, and everybody pays it", () => {
  let s = wren({ count: 3 });
  s = yes(s, "nora", 24);
  s = yes(s, "theo", 27);
  s = yes(s, "ana", 33);
  assert.equal(sale.priceNow(s, at(50)), usd(6.5));
  const paid = ok(sale.collect(s, "nora", at(41)));
  assert.deepEqual((paid as Exclude<Moved, string>).pays, [{ to: "wren", amount: usd(6.5) }, { to: "nora", amount: usd(1.5) }]);
  assert.deepEqual(sale.takings((paid as Exclude<Moved, string>).sale), { got: usd(6.5), coming: usd(13), byHandFrom: 0 });
});

test("a refund waits a quarter of an hour after anyone was served", () => {
  let s = wren({ count: 2 });
  s = yes(s, "nora", 24);
  s = yes(s, "theo", 27);
  s = (ok(sale.collect(s, "theo", at(41))) as Exclude<Moved, string>).sale;
  assert.equal(sale.nobodyThere(s, "nora", at(55.9)), "SomebodyThere");
  assert.deepEqual((ok(sale.nobodyThere(s, "nora", at(56))) as Exclude<Moved, string>).pays, [{ to: "nora", amount: usd(8) }]);
});

test("a move out of turn is refused by name", () => {
  const s = yes(wren({ count: 2 }), "nora", 0);
  const said = (x: unknown) => (typeof x === "string" ? x : "done");
  assert.equal(said(sale.sayYes(s, "nora", usd(12), "Nora", at(1))), "OneEach");
  assert.equal(said(sale.sayYes(s, "wren", usd(12), "Wren", at(1))), "OwnStall");
  assert.equal(said(sale.sayYes(s, "theo", usd(11), "Theo", at(1))), "PriceMoved");
  assert.equal(said(sale.sayYes(s, "theo", usd(12), "Theo", at(60))), "NotRunning");
  assert.equal(said(sale.collect(s, "nora", at(1))), "StillFalling");
  assert.equal(said(sale.collect(s, "theo", at(61))), "NoYes");
  assert.equal(said(sale.nobodyThere(s, "nora", at(91))), "TooLate");
  assert.equal(said(sale.sellByHand(s, "wren", 2, at(1))), "NotThatMany");
  assert.equal(said(sale.sellByHand(s, "nora", 1, at(1))), "NotYours");
  assert.equal(said(sale.settle(s, 60, at(90))), "TooEarly");
  assert.equal(said(sale.callOff(s, "wren", at(91))), "TooLate");
  for (const bad of [{ count: 0 }, { count: 61 }, { floor: 0n }, { from: usd(3) }, { step: 0n }, { every: 59 }, { closesAt: ONE }, { collectBy: at(59) }, { stall: "" }, { place: "" }]) assert.equal(typeof sale.open({ ...terms, ...bad }, 1, "wren", ONE), "string");
});

test("calling it off gives everybody everything back", () => {
  let s = yes(yes(wren(), "nora", 0), "theo", 24);
  s = (ok(sale.callOff(s, "wren", at(30))) as Exclude<Moved, string>).sale;
  assert.equal(sale.canSettle(s, at(30)), true);
  const done = ok(sale.settle(s, 60, at(30))) as Exclude<Moved, string>;
  assert.deepEqual(done.pays, [{ to: "nora", amount: usd(12) }, { to: "theo", amount: usd(8) }, { to: "wren", amount: 0n }]);
  assert.equal(sale.canSettle(done.sale, at(30)), false);
});

/** A random sale: arrivals at any time, some sold by hand, everyone's claim ending some way. */
const story = fc.record({
  count: fc.integer({ min: 1, max: 12 }),
  from: fc.integer({ min: 1, max: 40 }), floor: fc.integer({ min: 1, max: 40 }), step: fc.integer({ min: 1, max: 9 }),
  every: fc.integer({ min: 60, max: 900 }),
  moves: fc.array(fc.record({ gap: fc.integer({ min: 0, max: 700 }), hand: fc.boolean(), end: fc.constantFrom("collect", "nobody", "settle") }), { maxLength: 16 }),
});

test("property: one last price for all, nobody over their yes, and every cent accounted for", () => {
  fc.assert(fc.property(story, (r) => {
    let s = ok<Sale>(sale.open({ ...terms, count: r.count, from: BigInt(Math.max(r.from, r.floor)), floor: BigInt(r.floor), step: BigInt(r.step), every: r.every }, 1, "wren", ONE));
    let now = ONE, held = 0n, before = s.from;
    const ends = new Map<string, string>();
    r.moves.forEach((m, i) => {
      now += m.gap;
      if (sale.running(s, now)) { const p = sale.priceNow(s, now); assert.ok(p <= before && p >= s.floor); before = p; }
      if (m.hand) { const x = sale.sellByHand(s, "wren", 1, now); if (typeof x !== "string") s = x.sale; return; }
      const x = sale.sayYes(s, `b${i}`, s.from, "B", now);
      if (typeof x !== "string") { s = x.sale; held += x.price; ends.set(`b${i}`, m.end); }
    });
    now = Math.max(now, s.closesAt);
    const last = sale.lastPrice(s);
    const net = new Map<string, bigint>([...ends.keys()].map((w) => [w, -(sale.yesOf(s, w)?.paid ?? 0n)]));
    const land = (m: Moved) => { if (typeof m === "string") return; s = m.sale; for (const p of m.pays) { held -= p.amount; net.set(p.to, (net.get(p.to) ?? 0n) + p.amount); } };
    if (now <= s.collectBy) for (const [who, end] of ends) { if (end === "collect") land(sale.collect(s, who, now)); if (end === "nobody") land(sale.nobodyThere(s, who, now)); }
    while (sale.canSettle(s, s.collectBy + 1)) land(sale.settle(s, 5, s.collectBy + 1));
    assert.equal(held, 0n);
    for (const y of s.yeses) {
      assert.ok(last <= y.paid);
      assert.equal(net.get(y.who), y.state === "returned" ? 0n : -last);
      assert.notEqual(y.state, "waiting");
    }
    assert.equal(net.get("wren") ?? 0n, last * BigInt(s.yeses.filter((y) => y.state === "collected").length));
  }));
});

test("property: the computed minute is the first one at that price", () => {
  fc.assert(fc.property(fc.integer({ min: 4, max: 12 }), fc.integer({ min: 60, max: 900 }), fc.integer({ min: 1, max: 300 }), (price, every, step) => {
    const s = wren({ every, step: BigInt(step) * 10_000n });
    const t = sale.reaches(s, usd(price));
    if (t === null) return assert.ok(sale.priceAt(s, s.closesAt - 1) > usd(price));
    assert.ok(sale.priceAt(s, t) <= usd(price));
    assert.ok(t === s.openedAt || sale.priceAt(s, t - 1) > usd(price));
  }));
});

test("property: a stall opened from three answers reaches its lowest price before it closes", () => {
  assert.deepEqual(sale.fallFor(usd(12), usd(4), 60), { every: 180, step: usd(0.5) });
  fc.assert(fc.property(fc.integer({ min: 1, max: 800 }), fc.integer({ min: 0, max: 800 }), fc.constantFrom(30, 45, 60, 90, 120), (low, more, minutes) => {
    const [floor, from] = [BigInt(low) * 50_000n, BigInt(low + more) * 50_000n];
    const s = wren({ from, floor, ...sale.fallFor(from, floor, minutes), closesAt: at(minutes), collectBy: at(minutes + 30) });
    assert.equal(sale.priceAt(s, s.closesAt - 1), floor);
  }));
});
