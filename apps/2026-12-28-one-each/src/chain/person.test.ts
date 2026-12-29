// The parts of the personhood proof that can be checked without a phone.
import assert from "node:assert/strict";
import { test } from "node:test";
import { blake2b } from "@noble/hashes/blake2.js";
import { bytesToHex } from "viem";
import { SITE_NAME } from "../site.ts";
import { CONTEXT } from "../state/world.ts";
import { scaleBytes } from "./host.ts";

test("the context the contract was deployed with is this site's own, as the app works it out", () => {
  const utf8 = (s: string) => new TextEncoder().encode(s), b2 = (b: Uint8Array) => blake2b(b, { dkLen: 32 });
  const suffix = new Uint8Array(32);
  suffix.set(b2(utf8("product-account-index")).subarray(0, 28), 4); // Index(0)
  assert.equal(bytesToHex(b2(new Uint8Array([...utf8(`product/${SITE_NAME}/`), ...suffix]))), CONTEXT);
});
test("a proof goes to the precompile with its length in front, in all three sizes", () => {
  for (const [n, head] of [[3, [12]], [785, [0x45, 0x0c]], [70000, [0xc2, 0x45, 0x04, 0x00]]] as const) {
    const out = scaleBytes(new Uint8Array(n).fill(1));
    assert.equal(out.length, head.length + n);
    assert.deepEqual([...out.slice(0, head.length)], [...head]);
  }
});
