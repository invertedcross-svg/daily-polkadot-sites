import assert from "node:assert/strict";
import { test } from "node:test";
import fc from "fast-check";
import * as m from "./meter.ts";

const USD = 1_000_000n;
const T = 1_797_000_000;
const TERMS: m.Terms = { name: "Lina Duarte", about: "Portuguese", rate: USD, free: 2, every: 10, walkIn: false };
const why = (f: () => unknown) => { try { f(); return null; } catch (e) { if (e instanceof m.Refused) return e.why; throw e; } };
const desk = (terms: Partial<m.Terms> = {}) => { const d = m.emptyDesk(); m.openPage(d, "lina", T, { ...TERMS, ...terms }, "Lina", "0x01"); return d; };
const running = (limit = 15n * USD) => { const d = desk(); m.ask(d, "theo", T, 1, 1, limit, "0x"); m.ready(d, "lina", T + 60, 1); m.start(d, "theo", T + 120, 1); return { d, a: d.asks[0]!, t0: T + 120 }; };

test("Theo's call: 16 minutes with 2 free is $14, and $1 of his $15 goes back", () => {
  const { d, a, t0 } = running();
  assert.equal(a.until, t0 + 12 * 60, "2 free minutes and 10 more");
  assert.deepEqual(m.counted(a, t0 + 12 * 60), { mins: 12, cost: 10n * USD });
  m.keepOn(d, "theo", t0 + 12 * 60, 1, 0n);
  assert.deepEqual(m.stop(d, "theo", t0 + 16 * 60 + 40, 1), [{ to: "lina", amount: 14n * USD }, { to: "theo", amount: USD }]);
  assert.deepEqual([d.pages[0]!.calls, d.pages[0]!.mins, d.pages[0]!.running], [1, 16, 0]);
  assert.equal(why(() => m.stop(d, "theo", t0 + 9999, 1)), "AlreadyOver");
});

test("with no answer to 'still talking?' the money stands still, and starts again only when he says so", () => {
  const { d, a, t0 } = running();
  assert.equal(m.counted(a, t0 + 3600).cost, 10n * USD);
  assert.equal(m.still(a, t0 + 12 * 60), true);
  m.keepOn(d, "theo", t0 + 14 * 60, 1, 0n); // two minutes of standing still are not counted
  assert.equal(m.counted(a, t0 + 15 * 60).cost, 11n * USD);
  assert.equal(a.until, t0 + 19 * 60, "only 5 minutes of money were left");
  assert.equal(why(() => m.keepOn(d, "theo", t0 + 18 * 60, 1, 0n)), "UsedUp");
  m.keepOn(d, "theo", t0 + 18 * 60, 1, 5n * USD);
  assert.equal(a.until, t0 + 24 * 60);
});

test("keep going is refused while it would buy no time", () => {
  const { d, t0 } = running();
  assert.equal(why(() => m.keepOn(d, "theo", t0 + 60, 1, 0n)), "TooEarly");
  assert.equal(why(() => m.keepOn(d, "lina", t0 + 700, 1, 0n)), "NotYours");
});

test("before the clock starts everything comes back, whoever ends it", () => {
  for (const who of ["theo", "lina"]) {
    const d = desk();
    m.ask(d, "theo", T, 1, 1, 15n * USD, "0x");
    assert.deepEqual(m.stop(d, who, T + 30, 1), [{ to: "theo", amount: 15n * USD }]);
  }
  const d = desk();
  m.ask(d, "theo", T, 1, 1, 15n * USD, "0x");
  assert.equal(why(() => m.stop(d, "passer", T + m.WAIT - 1, 1)), "TooEarly");
  assert.equal(why(() => m.ready(d, "lina", T + m.WAIT, 1)), "TooLate");
  assert.deepEqual(m.stop(d, "passer", T + m.WAIT, 1), [{ to: "theo", amount: 15n * USD }]);
});

test("the seller can end it for less, never for more", () => {
  const { d, t0 } = running();
  assert.equal(why(() => m.stopFor(d, "theo", t0 + 600, 1, 0n)), "NotYours");
  assert.deepEqual(m.stopFor(d, "lina", t0 + 600, 1, 99n * USD), [{ to: "lina", amount: 8n * USD }, { to: "theo", amount: 7n * USD }]);
  const again = running();
  assert.deepEqual(m.stopFor(again.d, "lina", again.t0 + 600, 1, 0n), [{ to: "theo", amount: 15n * USD }]);
});

test("a walk-in starts at once, holds the room, and settles whoever walked off", () => {
  const d = desk({ walkIn: true, free: 0, every: 30, rate: 400_000n });
  m.ask(d, "band", T, 1, 1, 24n * USD, "0x");
  assert.equal(d.asks[0]!.state, "running");
  assert.equal(why(() => m.ask(d, "duo", T + 1800, 1, 1, 12n * USD, "0x")), "InUse");
  const { paid } = m.ask(d, "duo", T + 1800 + m.WAIT, 1, 1, 12n * USD, "0x");
  assert.deepEqual(paid, [{ to: "lina", amount: 12n * USD }, { to: "band", amount: 12n * USD }]);
  assert.equal(d.pages[0]!.running, 1);
});

test("a price that changed since the caller read it is refused, and an ask keeps its own", () => {
  const d = desk();
  m.ask(d, "theo", T, 1, 1, 15n * USD, "0x");
  m.setPage(d, "lina", 1, { ...TERMS, rate: 3n * USD });
  assert.equal(why(() => m.ask(d, "ada", T, 1, 1, 15n * USD, "0x")), "Changed");
  assert.equal(d.asks[0]!.rate, USD);
});

test("eight can answer a page, and only its owner lets them", () => {
  const d = desk();
  assert.equal(why(() => m.addPerson(d, "ana", 1, "ana", "Ana", "0x")), "NotYours");
  for (let i = 1; i < 8; i++) m.addPerson(d, "lina", 1, `p${i}`, "", "0x");
  assert.equal(why(() => m.addPerson(d, "lina", 1, "p9", "", "0x")), "Full");
  assert.equal(why(() => m.removePerson(d, "p1", 1, "p2")), "NotYours");
  m.removePerson(d, "p1", 1, "p1");
  assert.equal(why(() => m.ready(d, "p1", T, 1)), "NoAsk");
  assert.equal(why(() => m.removePerson(d, "lina", 1, "lina")), "OwnPage");
});

const step = fc.record({
  fn: fc.constantFrom("ask", "ready", "start", "keepOn", "stop", "stopFor", "price"),
  who: fc.constantFrom("lina", "ana", "theo", "ada", "passer"),
  id: fc.integer({ min: 1, max: 6 }), wait: fc.integer({ min: 0, max: 1500 }), amount: fc.bigInt({ min: 0n, max: 40n * USD }),
});

test("property: money is never made or lost, nobody pays past their limit, and only counted minutes are paid", () => {
  fc.assert(fc.property(fc.boolean(), fc.integer({ min: 0, max: 5 }), fc.array(step, { minLength: 1, maxLength: 80 }), (walkIn, free, steps) => {
    const d = desk({ walkIn, free });
    m.addPerson(d, "lina", 1, "ana", "Ana", "0x02");
    const net = new Map<string, bigint>();
    const move = (who: string, by: bigint) => net.set(who, (net.get(who) ?? 0n) + by);
    let now = T;
    for (const x of steps) {
      now += x.wait;
      let paid: m.Paid[] = [];
      try {
        if (x.fn === "ask") { paid = m.ask(d, x.who, now, 1, d.pages[0]!.version, x.amount, "0x").paid; move(x.who, -x.amount); }
        if (x.fn === "ready") m.ready(d, x.who, now, x.id);
        if (x.fn === "start") m.start(d, x.who, now, x.id);
        if (x.fn === "keepOn") { m.keepOn(d, x.who, now, x.id, x.amount); move(x.who, -x.amount); }
        if (x.fn === "stop") paid = m.stop(d, x.who, now, x.id);
        if (x.fn === "stopFor") paid = m.stopFor(d, x.who, now, x.id, x.amount);
        if (x.fn === "price") m.setPage(d, x.who, 1, { ...TERMS, walkIn, free, rate: x.amount });
      } catch (e) { if (!(e instanceof m.Refused)) throw e; }
      for (const p of paid) move(p.to, p.amount);
      const held = d.asks.reduce((s, a) => s + (a.state === "over" ? 0n : a.limit), 0n);
      assert.equal([...net.values()].reduce((a, b) => a + b, 0n) + held, 0n, "all of it is somewhere");
      for (const a of d.asks) {
        const c = m.counted(a, now + 10 ** 6);
        assert.ok(c.cost <= a.limit && c.cost >= 0n);
        assert.ok(c.cost <= m.costOf(a, c.mins), "never more than its minutes");
        if (a.state === "running") assert.ok(a.until <= now + (a.free + a.every) * 60, "forgetting to stop costs at most one stretch");
      }
      assert.equal(d.pages[0]!.running, d.asks.filter((a) => a.state === "running").length);
    }
  }), { numRuns: 300 });
});

test("property: whoever stops it and however often it stood still, only time the clock ran is counted", () => {
  fc.assert(fc.property(fc.array(fc.integer({ min: 1, max: 2000 }), { minLength: 1, maxLength: 12 }), (gaps) => {
    const { d, a, t0 } = running(500n * USD);
    let now = t0, ran = 0, until = a.until;
    for (const g of gaps) {
      ran += Math.max(0, Math.min(now + g, until) - now);
      now += g;
      if (now >= until) { m.keepOn(d, "theo", now, 1, 0n); until = a.until; }
      assert.equal(m.seconds(a, now), ran);
    }
  }));
});
