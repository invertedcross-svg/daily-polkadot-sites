import assert from "node:assert/strict";
import { test } from "node:test";
import fc from "fast-check";
import type { Hex } from "../chain/ports.ts";
import { NOBODY } from "./deposit.ts";
import { NAME_MAX, SHORT, THING_MAX, bytesIn, inviteHash, isYesTo, keyFor, lendHash, numberOf, openShort, proofOf, readInvite, readLend, readYes, roomOf, sealShort, termsOf, tidy, yesHash, type Offer } from "./link.ts";

const hex = (n: number) => fc.uint8Array({ minLength: n, maxLength: n }).map((b) => `0x${Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("")}` as Hex);
const name = (max: number) => fc.string({ minLength: 1, maxLength: max, unit: "grapheme" }).map((s) => tidy(s, max) || "x");
const offer: fc.Arbitrary<Offer> = fc.record({
  thing: name(THING_MAX), from: name(NAME_MAX), to: name(NAME_MAX), amount: fc.bigInt({ min: 1n, max: 10n ** 15n }), backAt: fc.integer({ min: 1, max: 4_000_000_000 }),
  lender: hex(20), who: fc.option(fc.tuple(name(NAME_MAX), hex(20))), photo: fc.option(fc.record({ blob: hex(32), print: hex(32) })), salt: fc.string({ maxLength: 12 }),
}).map(({ who, photo, ...o }) => ({ ...o, photo: photo ? { ...photo } : null, judge: who?.[0] ?? "", decider: who?.[1] ?? NOBODY }));
const SECRET = `0x${"5e".repeat(32)}` as Hex;

test("property: a link reads back as the sentence it was made from", () => {
  fc.assert(fc.property(offer, hex(32), (o, key) => { assert.deepEqual(readLend(lendHash(o, key)), { offer: o, key }); }));
});

test("property: changing anything in a sentence changes its fingerprint", () => {
  fc.assert(fc.property(offer, (o) => {
    const t = termsOf(o);
    for (const other of [{ ...o, amount: o.amount + 1n }, { ...o, backAt: o.backAt + 1 }, { ...o, thing: `${o.thing}!` }, { ...o, salt: `${o.salt}x` }, { ...o, judge: `${o.judge}j` }]) assert.notEqual(termsOf(other), t);
  }));
});

test("property: a cut or mangled link is called bad, and never throws", () => {
  fc.assert(fc.property(offer, hex(32), fc.nat(), (o, key, n) => {
    const whole = lendHash(o, key);
    assert.equal(readLend(whole.slice(0, 6 + (n % (whole.length - 6)))), "bad");
  }));
  fc.assert(fc.property(fc.string(), (s) => { for (const [k, read] of [["lend", readLend], ["decide", readInvite], ["yes", readYes]] as const) assert.equal(read(`#${k}=${s}`), "bad"); }));
  assert.deepEqual([readLend("#demo"), readInvite(""), readYes("#lend=x")], [null, null, null]);
});

test("an invitation and its yes belong together", () => {
  const i = { from: "Dan", name: "Sam", lender: `0x${"da".repeat(20)}`, secret: SECRET };
  assert.deepEqual(readInvite(inviteHash(i)), i);
  const address = `0x${"5a".repeat(20)}`;
  const y = { name: "Sam", address, proof: proofOf(SECRET, address) };
  assert.deepEqual(readYes(yesHash(y)), y);
  assert.equal(isYesTo(SECRET, y), true);
  assert.equal(isYesTo(SECRET, { ...y, address: `0x${"66".repeat(20)}` }), false);
  assert.equal(isYesTo(`0x${"11".repeat(32)}`, y), false);
  assert.equal(roomOf(SECRET).length, 32);
  assert.match(numberOf(address), /^\d{4}\u00a0\d{4}$/);
});

test("property: short words come back whole, and only with the key", () => {
  fc.assert(fc.property(fc.string({ maxLength: SHORT, unit: "grapheme" }), hex(32), hex(32), (words, key, other) => {
    const note = sealShort(words, key);
    if (bytesIn(words) > SHORT) { assert.equal(note, null); return; }
    assert.equal(openShort(note!, key), words);
    if (other !== key) assert.notEqual(openShort(note!, other), words || " ");
  }));
  assert.equal(openShort(`0x${"ab".repeat(32)}`, SECRET), null);
  assert.notEqual(keyFor(SECRET, `0x${"01".repeat(32)}`), keyFor(SECRET, `0x${"02".repeat(32)}`));
});
