import { test } from "node:test";
import assert from "node:assert/strict";
import fc from "fast-check";
import { fold, tally, makePayload, h160OfPublicKey, SIGNALS, type Heard, type Mark, type Signal } from "./rollcall.ts";
import type { Hex } from "../chain/hash.ts";

const pub = fc.uint8Array({ minLength: 32, maxLength: 32 }).map((b) => ("0x" + Buffer.from(b).toString("hex")) as Hex);
const signal = fc.constantFrom<Signal>(...SIGNALS);

test("the player's own signature outranks any other key, whatever the order", () => {
  fc.assert(fc.property(pub, pub, signal, signal, fc.nat(1e9), fc.nat(1e9), (me, other, s1, s2, t1, t2) => {
    fc.pre(me !== other);
    const a = h160OfPublicKey(me);
    const players = new Set([a]);
    const mine: Heard = { data: makePayload(s1, a, t1), signerHex: me };
    const theirs: Heard = { data: makePayload(s2, a, t2), signerHex: other };
    for (const order of [[mine, theirs], [theirs, mine]]) {
      const m = fold(new Map(), order, players).get(a)!;
      assert.equal(m.verified, true);
      assert.equal(m.signal, s1);
    }
  }));
});

test("once a key is pinned for a player, another key can't speak for them", () => {
  fc.assert(fc.property(pub, pub, pub, signal, signal, fc.nat(1e6), (me, k1, k2, s1, s2, at) => {
    fc.pre(new Set([me, k1, k2]).size === 3);
    const a = h160OfPublicKey(me);
    const players = new Set([a]);
    const first = fold(new Map(), [{ data: makePayload(s1, a, at), signerHex: k1 }], players);
    assert.equal(first.get(a)?.verified, false);
    const later = fold(first, [{ data: makePayload(s2, a, at + 10), signerHex: k2 }], players);
    assert.equal(later.get(a)?.signal, s1);
    const same = fold(first, [{ data: makePayload(s2, a, at + 10), signerHex: k1 }], players);
    assert.equal(same.get(a)?.signal, s2);
  }));
});

test("the latest statement per player wins, in any arrival order", () => {
  fc.assert(fc.property(pub, fc.array(fc.tuple(signal, fc.nat(1e6)), { minLength: 1, maxLength: 12 }), (me, said) => {
    const a = h160OfPublicKey(me);
    const heard: Heard[] = said.map(([s, at]) => ({ data: makePayload(s, a, at), signerHex: me }));
    const one = fold(new Map(), heard, new Set([a])).get(a)!;
    const two = fold(new Map(), [...heard].reverse(), new Set([a])).get(a)!;
    const latest = Math.max(...said.map(([, at]) => at));
    assert.equal(one.at, latest);
    assert.equal(two.at, latest);
  }));
});

test("junk, outsiders and unsigned statements are handled", () => {
  const a = "0x" + "1".repeat(40);
  const players = new Set([a]);
  const junk: Heard[] = [{ data: null }, { data: { v: 2, s: "here", a, at: 1 } }, { data: { v: 1, s: "dance", a, at: 1 } }, { data: makePayload("here", "0x" + "2".repeat(40), 5) }];
  assert.equal(fold(new Map(), junk, players).size, 0);
  const unsigned = fold(new Map(), [{ data: makePayload("omw", a, 9) }], players);
  assert.equal(unsigned.get(a)?.verified, false);
});

test("the tally covers every player exactly once", () => {
  fc.assert(fc.property(fc.uniqueArray(pub, { minLength: 0, maxLength: 20 }), fc.array(signal, { maxLength: 20 }), (pubs, sigs) => {
    const players = new Set(pubs.map(h160OfPublicKey));
    const marks = new Map<string, Mark>();
    [...players].forEach((a, i) => { if (sigs[i]) marks.set(a, { signal: sigs[i], at: 1, verified: true }); });
    const t = tally(marks, players);
    assert.equal(t.here + t.omw + t.late + t.out + t.silent, players.size);
  }));
});

test("an ETA is only kept for running late, and kept sane", () => {
  assert.equal(makePayload("late", "0x" + "a".repeat(40), 1, 500).eta, 120);
  assert.equal(makePayload("here", "0x" + "a".repeat(40), 1, 5).eta, undefined);
});
