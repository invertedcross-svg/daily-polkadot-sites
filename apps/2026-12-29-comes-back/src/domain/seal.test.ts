import assert from "node:assert/strict";
import { test } from "node:test";
import fc from "fast-check";
import { sha256 } from "viem";
import type { Hex } from "../chain/ports.ts";
import { isPhoto, packTold, seal, unpackTold, unseal } from "./seal.ts";

const KEY = `0x${"11".repeat(32)}` as Hex;
const bytes = fc.uint8Array({ maxLength: 300 });

test("property: what a claim says comes back whole, and a changed byte shows", async () => {
  await fc.assert(fc.asyncProperty(fc.string(), fc.string(), fc.option(bytes), fc.option(bytes), fc.nat(), async (thing, words, before, after, at) => {
    const told = { thing, from: "Dan", to: "Priya", words, before: before?.length ? before : null, after: after?.length ? after : null };
    const sealed = await seal(packTold(told), KEY);
    assert.deepEqual(unpackTold((await unseal(sealed, KEY))!), told);
    const bent = sealed.slice();
    bent[at % bent.length]! ^= 1;
    assert.equal(await unseal(bent, KEY), null);
    assert.equal(await unseal(sealed, `0x${"12".repeat(32)}`), null);
  }));
});

test("property: anything else is not a claim, and never throws", () => {
  fc.assert(fc.property(bytes, (b) => { assert.equal(unpackTold(b), null); }));
  const photo = new Uint8Array([1, 2, 3]);
  assert.deepEqual([isPhoto(photo, sha256(photo)), isPhoto(new Uint8Array([1, 2]), sha256(photo))], [true, false]);
});
