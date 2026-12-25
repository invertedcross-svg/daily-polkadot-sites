import assert from "node:assert/strict";
import { test } from "node:test";
import fc from "fast-check";
import { hashMessage, keccak256, recoverAddress, toHex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { COLD_CASE, SHORT_DAYS } from "../demo/puzzles.ts";
import { gridAddress, gridKey, MAX_FILE, open, readFront, seal, signerOf, signWith, toSign } from "./lock.ts";

const DEV = `0x${"d1".repeat(20)}`, HERE = `0x${"fa".repeat(20)}` as const, RUTH = `0x${"52".repeat(20)}` as const;

test("a sealed puzzle shows its front, and opens whole with the key", async () => {
  const s = await seal(SHORT_DAYS, 4, DEV, "June Abara"), front = readFront(s.bytes, DEV)!;
  assert.deepEqual([front.title, front.cut, front.helper], ["Short Days", 4, "June Abara"]);
  assert.deepEqual(await open(s.bytes, s.key, front), SHORT_DAYS);
});

test("nothing of the locked half can be read from the file", async () => {
  const s = await seal(SHORT_DAYS, 4, DEV), text = new TextDecoder().decode(s.bytes);
  for (const secret of ["MONASTERY", "LORD", "brothers", "Rope fiber", ...SHORT_DAYS.rows.slice(4)]) assert.ok(!text.includes(secret), secret);
  const again = await seal(SHORT_DAYS, 4, DEV);
  assert.notEqual(again.key, s.key);
  assert.notDeepEqual(again.bytes, s.bytes);
});

test("a wrong key, a changed byte or another maker's name opens nothing", async () => {
  const s = await seal(COLD_CASE, 3, DEV), front = readFront(s.bytes, DEV)!;
  assert.equal(await open(s.bytes, keccak256(s.key), front), null);
  assert.equal(readFront(s.bytes, `0x${"e2".repeat(20)}`), null); // someone listed a copy under their own account
  const from = new TextDecoder().decode(s.bytes).indexOf('"box":"') + 40;
  await fc.assert(fc.asyncProperty(fc.integer({ min: from, max: s.bytes.length - 6 }), async (i) => {
    const bytes = Uint8Array.from(s.bytes);
    bytes[i] = bytes[i] === 65 ? 66 : 65;
    assert.equal(await open(bytes, s.key, front), null);
  }), { numRuns: 25 });
  assert.equal(readFront(new Uint8Array(MAX_FILE + 1), DEV), null);
});

test("junk in place of a file is refused, never thrown", () => {
  fc.assert(fc.property(fc.uint8Array({ maxLength: 400 }), (b) => { assert.equal(readFront(b, DEV), null); }));
  fc.assert(fc.property(fc.json(), (j) => { assert.equal(readFront(new TextEncoder().encode(j), DEV), null); }));
});

test("the finished grid's signature is the one Solidity checks", async () => {
  const letters = SHORT_DAYS.rows.join(""), key = gridKey(letters, DEV), hash = toSign(HERE, 2n, RUTH), s = signWith(key, hash);
  assert.equal(gridAddress(key), privateKeyToAccount(toHex(key)).address.toLowerCase());
  assert.equal(signerOf(hash, s), gridAddress(key));
  assert.equal((await recoverAddress({ hash, signature: { r: s.r, s: s.s, v: BigInt(s.v) } })).toLowerCase(), gridAddress(key));
  // One other letter, another account or another puzzle, and it is somebody else's signature.
  assert.notEqual(gridAddress(gridKey(letters.replace("AFRO", "AFRA"), DEV)), gridAddress(key));
  assert.notEqual(signerOf(toSign(HERE, 2n, DEV as `0x${string}`), s), gridAddress(key));
  assert.notEqual(signerOf(toSign(HERE, 3n, RUTH), s), gridAddress(key));
  assert.equal(signerOf(hashMessage("x"), { v: 99, r: "0x00", s: "0x00" }), null);
});
