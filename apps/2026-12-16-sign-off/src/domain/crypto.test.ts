// The privacy promises: the chain holds only ciphertext, the link opens the words and previews,
// and the full files open only with the link and the key published at collect.

import { test } from "node:test";
import assert from "node:assert/strict";
import fc from "fast-check";
import { b64url, fileKey, fingerprint, fromB64url, fromHex, invite, inviteHash, keccak, open, previewKey, seal, toHex } from "./crypto.ts";
import { pack, unpack } from "./bundle.ts";
import { jobHash, parseHash } from "./link.ts";
import { checkWords, openClient, openWords, sealClient, sealWords, type Words } from "./words.ts";
import { LINK, SECRET } from "../test/fixtures.ts";

const WORDS: Words = {
  title: "Logo for Harbour Street Roasters", checklist: ["Two logo concepts", "Final logo in SVG and PNG", "One-page colour guide"],
  from: "Ana Vella", to: "Marco Ferreira", toOrg: "Harbour Street Roasters", tz: "Europe/Malta",
};

test("hex and base64url round-trip any bytes", () => {
  fc.assert(fc.property(fc.uint8Array({ maxLength: 200 }), (b) => {
    assert.deepEqual(fromHex(toHex(b)), b);
    assert.deepEqual(fromB64url(b64url(b)), b);
    assert.ok(!/[+/=]/.test(b64url(b)));
  }));
});

test("the invite proves the link without putting the link on chain", () => {
  assert.equal(inviteHash(LINK), keccak(fromHex(invite(LINK))));
  assert.notEqual(invite(LINK), invite(new Uint8Array(16)));
  assert.ok(!invite(LINK).includes(toHex(LINK).slice(2)));
});

test("seal opens with the right key only, and any changed byte is refused", async () => {
  await fc.assert(fc.asyncProperty(fc.uint8Array({ minLength: 0, maxLength: 300 }), fc.nat(1000), async (plain, flip) => {
    const key = await previewKey(LINK);
    const sealed = await seal(key, plain);
    assert.deepEqual(await open(key, sealed), plain);
    assert.equal(await open(await previewKey(new Uint8Array(16)), sealed), null);
    const bad = sealed.slice();
    bad[flip % bad.length] ^= 1;
    assert.equal(await open(key, bad), null);
  }), { numRuns: 60 });
});

test("the file key needs both the link and the secret", async () => {
  const k = await fileKey(LINK, SECRET);
  assert.notDeepEqual(k, await fileKey(LINK, new Uint8Array(32)));
  assert.notDeepEqual(k, await fileKey(new Uint8Array(16), SECRET));
  assert.notDeepEqual(k, await previewKey(LINK));
  assert.match(fingerprint(k), /^[0-9A-F]{4} [0-9A-F]{4}$/);
});

test("the job's words are sealed with the link and fit the contract's limits", async () => {
  const sealed = await sealWords(LINK, WORDS);
  const n = (sealed.length - 2) / 2;
  assert.ok(n >= 31 && n <= 1024, `${n} bytes`);
  assert.ok(!sealed.includes(toHex(new TextEncoder().encode("Harbour")).slice(2)));
  assert.deepEqual(await openWords(LINK, sealed), WORDS);
  assert.equal(await openWords(new Uint8Array(16), sealed), null);
  const client = await sealClient(LINK, { name: "Marco Ferreira", tz: "America/Toronto" });
  assert.ok((client.length - 2) / 2 <= 256);
  assert.deepEqual(await openClient(LINK, client), { name: "Marco Ferreira", tz: "America/Toronto" });
  assert.equal(await openClient(LINK, "0x"), null);
});

test("the words a person types are checked in plain words", () => {
  assert.equal(checkWords(WORDS), null);
  assert.match(checkWords({ ...WORDS, title: " " })!, /title/);
  assert.match(checkWords({ ...WORDS, checklist: [] })!, /at least one/);
  assert.match(checkWords({ ...WORDS, checklist: Array(9).fill("x") })!, /up to 8/);
  assert.match(checkWords({ ...WORDS, to: "" })!, /who the job is for/);
});

test("the fullest job still fits on chain", async () => {
  const big: Words = { title: "T".repeat(80), checklist: Array(8).fill("L".repeat(80)), from: "F".repeat(40), to: "C".repeat(40), note: "N".repeat(60), tz: "America/Argentina/Buenos_Aires" };
  const n = ((await sealWords(LINK, big)).length - 2) / 2;
  assert.ok(n <= 1024, `${n} bytes`);
});

test("bundles round-trip and refuse damaged blobs", () => {
  fc.assert(fc.property(fc.array(fc.record({ name: fc.string({ maxLength: 30 }), type: fc.constantFrom("image/png", "application/pdf", ""), bytes: fc.uint8Array({ maxLength: 500 }) }), { minLength: 1, maxLength: 6 }), (files) => {
    const blob = pack(files);
    assert.deepEqual(unpack(blob), files.map((f) => ({ ...f, name: f.name.slice(0, 120) })));
    assert.equal(unpack(blob.subarray(0, blob.length - 1)), null);
  }));
  assert.equal(unpack(new Uint8Array([0, 0, 0, 9, 1])), null);
  assert.throws(() => pack([]));
});

test("job links parse, and damaged ones say so", () => {
  assert.deepEqual(parseHash(jobHash(7, LINK)), { id: 7, key: LINK });
  assert.deepEqual(parseHash("#j=3"), { id: 3, key: null });
  assert.equal(parseHash("#about"), null);
  assert.equal(parseHash("#j=abc"), "bad");
  assert.equal(parseHash("#j=1&k=short"), "bad");
});
