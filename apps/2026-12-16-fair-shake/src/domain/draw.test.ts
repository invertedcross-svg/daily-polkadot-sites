import { test } from "node:test";
import assert from "node:assert/strict";
import fc from "fast-check";
import { rank, ticketOf, seedOf, accumulate, keyOfAccount, missesAfter, longestWait, before, type Contender } from "./draw.ts";
import type { Hex } from "../chain/hash.ts";

const hex32 = fc.uint8Array({ minLength: 32, maxLength: 32 }).map((b) => ("0x" + Buffer.from(b).toString("hex")) as Hex);
const contenders = fc.uniqueArray(fc.record({ key: hex32, misses: fc.nat(6) }), { selector: (c) => c.key, minLength: 1, maxLength: 48 });

test("the draw is a permutation of the entries", () => {
  fc.assert(fc.property(hex32, contenders, (seed, cs) => {
    const r = rank(seed, cs);
    assert.equal(r.length, cs.length);
    assert.deepEqual(new Set(r.map((x) => x.key)), new Set(cs.map((c) => c.key)));
    r.forEach((x, i) => assert.equal(x.rank, i + 1));
  }));
});

test("the draw is deterministic and doesn't depend on entry order", () => {
  fc.assert(fc.property(hex32, contenders, (seed, cs) => {
    const a = rank(seed, cs).map((x) => x.key);
    const b = rank(seed, [...cs].reverse()).map((x) => x.key);
    assert.deepEqual(a, b);
  }));
});

test("whoever missed more weeks is always ahead of whoever missed fewer", () => {
  fc.assert(fc.property(hex32, contenders, (seed, cs) => {
    const r = rank(seed, cs);
    for (let i = 1; i < r.length; i++) {
      assert.ok(r[i - 1].misses >= r[i].misses);
      if (r[i - 1].misses === r[i].misses) assert.ok(BigInt(r[i - 1].ticket) < BigInt(r[i].ticket));
      assert.ok(before(r[i - 1], r[i]));
    }
  }));
});

test("tickets come from the seed and the key alone", () => {
  fc.assert(fc.property(hex32, hex32, hex32, (seed, k1, k2) => {
    assert.equal(ticketOf(seed, k1), ticketOf(seed, k1));
    if (k1 !== k2) assert.notEqual(ticketOf(seed, k1), ticketOf(seed, k2));
  }));
});

test("a different block hash gives a different seed", () => {
  fc.assert(fc.property(hex32, hex32, hex32, fc.nat(1000), (b1, b2, acc, sid) => {
    fc.pre(b1 !== b2);
    assert.notEqual(seedOf(b1, acc, sid), seedOf(b2, acc, sid));
  }));
});

test("regulars never wait more than ceil(E/C) - 1 weeks in a row", () => {
  fc.assert(fc.property(fc.integer({ min: 2, max: 30 }), fc.integer({ min: 1, max: 29 }), hex32, (E, c, salt) => {
    const C = Math.min(c, E);
    const keys = Array.from({ length: E }, (_, i) => keyOfAccount((i + 1).toString(16).padStart(40, "0")));
    const misses = new Map(keys.map((k) => [k, 0]));
    const run = new Map(keys.map((k) => [k, 0]));
    const bound = longestWait(E, C);
    let seed = salt;
    for (let week = 0; week < 2 * E; week++) {
      seed = ticketOf(seed, salt);
      const r = rank(seed, keys.map((key): Contender => ({ key, misses: misses.get(key)! })));
      r.forEach((x, i) => {
        const gotIn = i < C;
        misses.set(x.key, missesAfter(x.misses, gotIn));
        run.set(x.key, gotIn ? 0 : run.get(x.key)! + 1);
        assert.ok(run.get(x.key)! <= bound, `waited ${run.get(x.key)} > ${bound} with E=${E} C=${C}`);
      });
    }
  }), { numRuns: 200 });
});

test("misses reset when in and grow when out", () => {
  fc.assert(fc.property(fc.nat(70000), fc.boolean(), (m, gotIn) => {
    const n = missesAfter(Math.min(m, 65535), gotIn);
    if (gotIn) assert.equal(n, 0);
    else assert.equal(n, Math.min(Math.min(m, 65535) + 1, 65535));
  }));
});

test("the entries hash changes with every entry", () => {
  fc.assert(fc.property(hex32, hex32, fc.uint8Array({ minLength: 20, maxLength: 20 }), (acc, key, a) => {
    const account = ("0x" + Buffer.from(a).toString("hex")) as Hex;
    assert.notEqual(accumulate(acc, key, account), acc);
  }));
});

test("an account key is the address padded to 32 bytes", () => {
  assert.equal(keyOfAccount("0xAbCd000000000000000000000000000000000001"), "0x000000000000000000000000abcd000000000000000000000000000000000001");
});
