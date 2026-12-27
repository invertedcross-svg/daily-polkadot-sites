import assert from "node:assert/strict";
import { test } from "node:test";
import fc from "fast-check";
import { hexToBytes, keysFrom, NO_KEY, packNote, seal, unpackNote, unseal } from "./seal.ts";

const of = (n: number) => keysFrom(new Uint8Array(32).fill(n));
const RANDOM = Uint8Array.from({ length: 88 }, (_, i) => i + 1);
const [lina, ana, stranger] = [of(1), of(2), of(3)];

test("Theo's number: anyone on the page can read it, and nobody else", () => {
  const note = packNote({ name: "Theo", reach: "WhatsApp, the usual one", about: "Two quick questions about my exam" });
  const sealed = seal(note, [lina.public, ana.public], RANDOM)!;
  for (const k of [lina, ana]) assert.equal(unpackNote(unseal(sealed, k.secret))?.name, "Theo");
  assert.equal(unseal(sealed, stranger.secret), null);
  assert.doesNotMatch(Buffer.from(hexToBytes(sealed)).toString("latin1"), /Theo|WhatsApp/);
});

test("eight people and the longest note fit in the contract's 1000 bytes", () => {
  const long = packNote({ name: "n".repeat(99), reach: "r".repeat(99), about: "a".repeat(999) });
  assert.ok(hexToBytes(seal(long, Array.from({ length: 8 }, (_, i) => of(i + 1).public), RANDOM)!).length <= 1000);
});

test("a page with no key has nobody to seal for", () => {
  assert.equal(seal("x", [NO_KEY], RANDOM), null);
  assert.equal(seal("x", [], RANDOM), null);
});

test("a changed byte reads as nothing", () => {
  const sealed = seal("hello", [lina.public], RANDOM)!;
  for (let i = 2; i < sealed.length; i += 9) {
    const other = sealed[i] === "0" ? "1" : "0";
    assert.equal(unseal(sealed.slice(0, i) + other + sealed.slice(i + 1), lina.secret), null);
  }
});

test("property: any words come back as they were, and junk never throws", () => {
  const bytes = (n: number) => fc.uint8Array({ minLength: n, maxLength: n });
  fc.assert(fc.property(fc.string({ maxLength: 200 }), bytes(32), bytes(88), (words, seed, random) => {
    const k = keysFrom(seed);
    assert.equal(unseal(seal(words, [ana.public, k.public], random)!, k.secret), words);
  }), { numRuns: 40 });
  fc.assert(fc.property(fc.uint8Array({ maxLength: 300 }), (b) => { unseal(`0x01${Buffer.from(b).toString("hex")}`, lina.secret); }), { numRuns: 60 });
  for (const x of [null, "", "3", "[1,2,3]", "{}"]) assert.equal(unpackNote(x), null);
});
