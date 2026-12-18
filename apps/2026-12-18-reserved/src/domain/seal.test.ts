import { test } from "node:test";
import assert from "node:assert/strict";
import fc from "fast-check";
import { fromHex, keyPair, open, packDetails, seal, sealedSize, threadKey, toHex, unpackDetails } from "./seal.ts";

const seed = (n: number) => new Uint8Array(32).fill(n);
const NONCE = new Uint8Array(24).fill(7);
const marisol = keyPair(seed(1));
const sofia = keyPair(seed(2));
const stranger = keyPair(seed(3));

test("Sofía's candle request: Marisol reads it, and so does Sofía later; nobody else can", () => {
  const sKey = threadKey(sofia.secret, marisol.public, "booking 9");
  const mKey = threadKey(marisol.secret, sofia.public, "booking 9");
  assert.deepEqual(sKey, mKey);
  const sealed = seal(sKey, "It's my mum's birthday, could you bring a candle?", NONCE);
  assert.equal(sealed.length, sealedSize("It's my mum's birthday, could you bring a candle?"));
  assert.equal(open(mKey, sealed), "It's my mum's birthday, could you bring a candle?");
  assert.equal(open(threadKey(stranger.secret, marisol.public, "booking 9"), sealed), null);
  assert.equal(open(threadKey(sofia.secret, marisol.public, "booking 10"), sealed), null); // another booking's thread
});

test("a changed byte is refused rather than misread", () => {
  const key = threadKey(sofia.secret, marisol.public, "booking 9");
  const sealed = seal(key, "Of course, we'll bring one with the tres leches.", NONCE);
  for (let i = 0; i < sealed.length; i += 7) {
    const bad = sealed.slice();
    bad[i] ^= 1;
    assert.equal(open(key, bad), null);
  }
});

test("seal then open gives back any text, for any pair of keys", () => {
  fc.assert(fc.property(fc.uint8Array({ minLength: 32, maxLength: 32 }), fc.uint8Array({ minLength: 32, maxLength: 32 }), fc.string({ maxLength: 300 }), fc.uint8Array({ minLength: 24, maxLength: 24 }), (a, b, text, nonce) => {
    const ka = keyPair(a);
    const kb = keyPair(b);
    const key = threadKey(ka.secret, kb.public, "t");
    assert.equal(open(threadKey(kb.secret, ka.public, "t"), seal(key, text, nonce)), text);
  }), { numRuns: 60 });
});

test("hex and details round-trip", () => {
  const b = Uint8Array.from([0, 1, 254, 255]);
  assert.equal(toHex(b), "0x0001feff");
  assert.deepEqual(fromHex("0x0001feff"), b);
  assert.deepEqual(unpackDetails(packDetails({ name: "Daniel Ruiz", phone: "+1 305 555 0142", note: "high chair please" })), { name: "Daniel Ruiz", phone: "+1 305 555 0142", note: "high chair please" });
  assert.equal(unpackDetails("not json"), null);
});
