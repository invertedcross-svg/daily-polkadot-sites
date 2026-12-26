import assert from "node:assert/strict";
import { test } from "node:test";
import fc from "fast-check";
import * as n from "./night.ts";

const NINA = "nina";
const GUESTS = ["grace", "walt", "june", "ted"];
const T0 = 1_000_000;
const barOf = () => { const b = n.emptyBar(); n.open(b, NINA, T0, "Nina", "The Alder Room", T0 + 3 * 3600, "Moon River\nAt Last\nPiano Man"); return b; };
const refused = (why: string, f: () => unknown) => assert.throws(f, (e) => e instanceof n.Refused && e.why === why, why);
const stopsOf = (b: n.Bar): n.Stop[] => b.nights[0]!.piles.map((p, pile) => ({ ...p, pile, guests: p.pledges.length }));

test("a list is trimmed, and repeats go", () => {
  assert.deepEqual(n.cleanSongs(" At  Last \r\n\nat last\nMoon River\n"), ["At Last", "Moon River"]);
  assert.equal(n.listFault(["At Last"]), null);
  assert.deepEqual(n.listFault([]), { why: "none" });
  assert.deepEqual(n.listFault(["é".repeat(25)]), { why: "long", title: "é".repeat(25) });
  assert.deepEqual(n.listFault(Array.from({ length: 201 }, (_, i) => `s${i}`)), { why: "many" });
});

test("the evening in the scenario: $9 to Nina, $7 back to Ted", () => {
  const b = barOf();
  n.back(b, "walt", T0, 1, 1, 4n, "Walt"); n.back(b, "june", T0, 1, 1, 2n, "June"); n.back(b, "ted", T0, 1, 2, 7n, "Ted");
  assert.deepEqual(n.placeWith(n.inLine(stopsOf(b)), 1, 3n), { place: 0, total: 9n });
  assert.deepEqual(n.placeWith(n.inLine(stopsOf(b)), 1, 1n), { place: 1, total: 7n }); // the same money goes to who got there first
  n.back(b, "grace", T0 + 1, 1, 1, 3n, "Grace");
  n.start(b, NINA, T0 + 2, 1, 0);
  refused("AlreadyStarted", () => n.takeOff(b, "grace", T0 + 3, 1, 0));
  refused("TooEarly", () => n.settle(b, T0 + 3, 1, [0], []));
  assert.deepEqual(n.settle(b, T0 + 602, 1, [0], []), [{ to: NINA, amount: 9n }]);
  refused("TooEarly", () => n.settle(b, T0 + 700, 1, [], [1]));
  assert.deepEqual(n.settle(b, T0 + 3 * 3600, 1, [], [1]), [{ to: "ted", amount: 7n }]);
  refused("NothingThere", () => n.takeOff(b, "ted", T0 + 3 * 3600, 1, 1));
});

test("more than half the money sends it all back, and who said so is out", () => {
  const b = barOf();
  n.back(b, "walt", T0, 1, 1, 4n, ""); n.back(b, "june", T0, 1, 1, 2n, ""); n.back(b, "grace", T0, 1, 1, 2n, "");
  n.start(b, NINA, T0, 1, 0);
  assert.deepEqual(n.notPlayed(b, "walt", T0, 1, 0), []);
  refused("SaidSo", () => n.notPlayed(b, "walt", T0, 1, 0));
  assert.deepEqual(n.notPlayed(b, "june", T0, 1, 0).sort((x, y) => x.to.localeCompare(y.to)), [{ to: "grace", amount: 2n }, { to: "june", amount: 2n }, { to: "walt", amount: 4n }]);
  refused("OutTonight", () => n.back(b, "walt", T0, 1, 0, 1n, ""));
  assert.equal(b.nights[0]!.undone, 1);
});

test("who may do what", () => {
  const b = barOf();
  refused("OwnNight", () => n.back(b, NINA, T0, 1, 1, 1n, ""));
  refused("NoSong", () => n.back(b, "grace", T0, 1, 3, 1n, ""));
  refused("BadAmount", () => n.back(b, "grace", T0, 1, 1, 0n, ""));
  refused("NoNight", () => n.back(b, "grace", T0, 2, 1, 1n, ""));
  refused("StillOpen", () => n.open(b, NINA, T0, "Nina", "x", T0 + 9, ""));
  refused("NoList", () => n.open(b, "grace", T0, "Grace", "x", T0 + 9, ""));
  refused("NotYours", () => n.close(b, "grace", T0, 1));
  n.addSong(b, NINA, "La Vie en Rose");
  n.back(b, "grace", T0, 1, 3, 1n, "");
  refused("BadSongs", () => n.addSong(b, NINA, "a\nb"));
  n.close(b, NINA, T0 + 1, 1);
  refused("NightOver", () => n.back(b, "grace", T0 + 1, 1, 1, 1n, ""));
});

const step = fc.record({
  who: fc.constantFrom(...GUESTS), act: fc.constantFrom("back", "back", "back", "off", "start", "not"),
  song: fc.integer({ min: 0, max: 2 }), pile: fc.integer({ min: 0, max: 11 }), amount: fc.bigInt({ min: 0n, max: 50_000_000n }), wait: fc.integer({ min: 0, max: 700 }),
});

test("any evening: money in is money out, unplayed money comes back whole, and an undone song pays nobody", () => {
  fc.assert(fc.property(fc.array(step, { minLength: 1, maxLength: 60 }), (steps) => {
    const b = barOf();
    const flow = new Map<string, bigint>();
    const add = (who: string, x: bigint) => flow.set(who, (flow.get(who) ?? 0n) + x);
    const pay = (l: n.Paid[]) => { for (const p of l) { assert.ok(p.amount > 0n); add(p.to, p.amount); } };
    let now = T0;
    for (const s of steps) {
      now += s.wait;
      try {
        if (s.act === "back") { n.back(b, s.who, now, 1, s.song, s.amount, ""); add(s.who, -s.amount); }
        if (s.act === "off") pay(n.takeOff(b, s.who, now, 1, s.pile));
        if (s.act === "start") n.start(b, NINA, now, 1, s.pile);
        if (s.act === "not") pay(n.notPlayed(b, s.who, now, 1, s.pile));
      } catch (e) { if (!(e instanceof n.Refused)) throw e; }
      // what the jar holds is what the songs say it holds
      const held = b.nights[0]!.piles.flatMap((p) => p.pledges).filter((g) => !g.returned).reduce((x, g) => x + g.amount, 0n);
      assert.equal([...flow.values()].reduce((x, y) => x + y, 0n), -held);
    }
    now += 4 * 3600;
    let earned = 0n;
    b.nights[0]!.piles.forEach((p, i) => {
      if (p.state === "started") { pay(n.settle(b, now, 1, [i], [])); earned += p.total; }
      while (p.state !== "paid" && p.sent < p.pledges.length) pay(n.settle(b, now, 1, [], [i]));
    });
    assert.equal(flow.get(NINA) ?? 0n, earned);
    assert.equal([...flow.values()].reduce((x, y) => x + y, 0n), 0n);
    for (const who of GUESTS) {
      const spent = b.nights[0]!.piles.filter((p) => p.state === "paid").flatMap((p) => p.pledges).filter((g) => g.who === who).reduce((x, g) => x + g.amount, 0n);
      assert.equal(flow.get(who) ?? 0n, -spent);
    }
  }), { numRuns: 300 });
});

test("the line: more money is always ahead, and placeWith says where a song really lands", () => {
  fc.assert(fc.property(fc.array(fc.record({ who: fc.constantFrom(...GUESTS), song: fc.integer({ min: 0, max: 2 }), amount: fc.bigInt({ min: 1n, max: 9n }) }), { minLength: 1, maxLength: 24 }), (backs) => {
    const b = barOf();
    backs.forEach((x, i) => {
      const said = n.placeWith(n.inLine(stopsOf(b)), x.song, x.amount);
      n.back(b, x.who, T0 + i + 1, 1, x.song, x.amount, "");
      const line = n.inLine(stopsOf(b));
      assert.equal(line.findIndex((s) => s.song === x.song), said.place);
      assert.equal(line[said.place]!.total, said.total);
      for (let k = 1; k < line.length; k++) assert.ok(line[k - 1]!.total >= line[k]!.total);
    });
  }), { numRuns: 200 });
});
