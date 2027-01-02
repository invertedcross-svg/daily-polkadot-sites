import assert from "node:assert/strict";
import { test } from "node:test";
import fc from "fast-check";
import { bestOf, inOrder, moves, nextBest, nudge, opener, type Lot } from "./lot.ts";
import { breakName, onDesktop, onPhone, plain } from "./fit.ts";
import { packPoster, unpackPoster } from "./poster.ts";

const lot = (x: Partial<Lot> = {}): Lot => ({ seller: "s", name: "x", poster: "0x", state: "selling", floor: 150_000_000n, hold: 400_000_000n, price: 0n, paid: 0n, buyer: "b", listedAt: 0, opensAt: 1000, collectBy: 90_000, missedAt: 0, shown: 0, paidTo: 9, best: 0, ...x });

test("the best offer is the highest, then the earliest, whatever order they come in", () => {
  fc.assert(fc.property(fc.array(fc.record({ open: fc.boolean(), amount: fc.bigInt({ min: 1n, max: 5n }), at: fc.nat(5) })), (all) => {
    const b = all[bestOf(all) - 1];
    if (!b) return all.every((o) => !o.open);
    return b.open && all.every((o) => !o.open || o.amount < b.amount || (o.amount === b.amount && o.at >= b.at));
  }));
});
test("plus and minus stay between the lowest price and the sum, and always move", () => {
  fc.assert(fc.property(fc.bigInt({ min: 1n, max: 900n }), fc.bigInt({ min: 0n, max: 3000n }), fc.nat(40), (f, more, n) => {
    const l = { floor: f * 1_000_000n, hold: (f + more) * 1_000_000n };
    let a = opener(l);
    for (let i = 0; i < n; i++) { const b = nudge(a, 1n, l); if (b < a || b > l.hold || (b === a && a !== l.hold)) return false; a = b; }
    for (let i = 0; i < n; i++) { const b = nudge(a, -1n, l); if (b > a || b < l.floor || (b === a && a !== l.floor)) return false; a = b; }
    return true;
  }));
});
test("the next best stands below the one before, and the earlier of two equal ones comes first", () => {
  const o = [[30, 1], [50, 2], [50, 1], [70, 9], [0, 1]].map(([n, at]) => ({ open: n! > 0, amount: BigInt(n!), at: at! }));
  const order = [bestOf(o)];
  for (let n = nextBest(o, order[0]!); n; n = nextBest(o, n)) order.push(n);
  assert.deepEqual(order, [4, 3, 2, 1]);
  assert.equal(nextBest(o, 0), 0);
});
test("who can do what, and when", () => {
  assert.deepEqual(moves(lot(), 3, "me", false, 10), ["offer"]);
  assert.deepEqual(moves(lot(), 3, "s", false, 10), ["callOff"]);
  assert.deepEqual(moves(lot(), 3, "me", true, 1000), ["open"]);
  assert.deepEqual(moves(lot(), 0, "me", false, 1000), ["settle"]);
  assert.deepEqual(moves(lot({ state: "sold" }), 3, "b", false, 2000), ["gotIt", "coming", "drop"]);
  assert.deepEqual(moves(lot({ state: "sold" }), 3, "s", false, 90_000), ["noShow"]);
  assert.deepEqual(moves(lot({ state: "missed", missedAt: 90_000 }), 3, "b", false, 91_000), ["gotIt", "object", "drop"]);
  assert.deepEqual(moves(lot({ state: "missed", missedAt: 90_000 }), 3, "x", false, 90_000 + 2 * 86400), ["finish"]);
});
test("opened offers run from the ones that won't open to the best", () => {
  const s = (amount: bigint | null, at: number) => ({ who: "", at, place: 1, amount, name: "", salt: null });
  assert.deepEqual(inOrder([s(5n, 1), s(null, 2), s(3n, 3), s(5n, 4)]).map((x) => [x.amount, x.at]), [[null, 2], [3n, 3], [5n, 4], [5n, 1]]);
});

const measure = (t: string) => t.length * 0.34;
test("a name fits on a phone and a desktop whatever it is", () => {
  fc.assert(fc.property(fc.array(fc.string({ minLength: 1, maxLength: 12, unit: fc.constantFrom(..."abcdefgh") }), { minLength: 1, maxLength: 7 }), fc.double({ min: 0.2, max: 3, noNaN: true }), fc.boolean(), (words, ratio, cut) => {
    const name = words.join(" ").slice(0, 40).trim(), o = plain(ratio);
    const p = onPhone(name, measure, o, { top: 318, bottom: 542 }, cut), d = onDesktop(name, measure, o, 1280, 800, { top: 402 }, 880, cut);
    return p.lines.join(" ") === name && p.size >= 44 - 1 || p.size > 20 && d.lines.every((l) => measure(l) * d.size <= 1230) && p.lines.every((l) => 15 + measure(l) * p.size <= 380);
  }));
  assert.deepEqual(breakName("Gaming laptop two years old", measure, 3), ["Gaming", "laptop two", "years old"]);
});
test("a poster comes back as it went in, and rubbish is null", () => {
  const p = { by: "Jun", note: "", place: "3 Mill Lane", color: "pink" as const, picture: { cut: true, outline: { ratio: 0.5, left: [0, 0.5], right: [1, 0.9] } }, image: new Uint8Array([1, 2, 3]) };
  assert.deepEqual(unpackPoster(packPoster(p)), p);
  assert.equal(unpackPoster(new Uint8Array([0, 3, 1, 2, 3])), null);
  assert.equal(unpackPoster(new Uint8Array()), null);
});
