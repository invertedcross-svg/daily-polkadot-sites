import assert from "node:assert/strict";
import { test } from "node:test";
import { bls12_381 as bls } from "@noble/curves/bls12-381";
import { bytesToHex, hexToBytes, sha256 } from "viem";
import { AFTER, CLOCK, SHUT_BYTES, commitOf, isSigned, roundFor, secondOf, shut, unshut } from "./seal.ts";

const random = (n: number) => hexToBytes(`0x${n.toString(16).padStart(96, "7")}`);
const offer = { amount: 310_000_000n, salt: `0x${"ab".repeat(24)}` as const, name: "Tomas" };
/** A published number of the real clock: round 1000 of quicknet. */
const REAL = { round: 1000, signature: "b44679b9a59af2ec876b1a6b1ad52ea9b1615fc3982b19576350f93447cb1125e342b73a8dd2bacbe47e4b6b63ed5e39" };

test("the real clock's number checks out, and opens what was locked to it", () => {
  assert.ok(isSigned(REAL.round, REAL.signature));
  assert.ok(!isSigned(REAL.round + 1, REAL.signature));
  const s = shut(offer, REAL.round, random(1));
  assert.equal((s.length - 2) / 2, SHUT_BYTES);
  assert.deepEqual(unshut(s, REAL.signature), offer);
});
test("another round's number opens nothing that fits", () => {
  const key = 1234567n, mine = bls.G2.ProjectivePoint.BASE.multiply(key).toHex(true);
  const sign = (round: number) => (bls.G1.hashToCurve(hexToBytes(sha256(`0x${round.toString(16).padStart(16, "0")}`)), { DST: "BLS_SIG_BLS12381G1_XMD:SHA-256_SSWU_RO_NUL_" }) as unknown as InstanceType<typeof bls.G1.ProjectivePoint>).multiply(key).toHex(true);
  const s = shut(offer, 50, random(2), mine);
  assert.ok(isSigned(50, sign(50), mine));
  assert.deepEqual(unshut(s, sign(50)), offer);
  const wrong = unshut(s, sign(51))!;
  assert.notEqual(commitOf(1, "0x3f1c9a52d04be7a86c15f2b9e07d4a8831da0001", wrong), commitOf(1, "0x3f1c9a52d04be7a86c15f2b9e07d4a8831da0001", offer));
});
test("two equal offers look nothing alike", () => {
  const [a, b] = [shut(offer, 9, random(3)), shut(offer, 9, random(4))];
  assert.notEqual(a.slice(0, 40), b.slice(0, 40));
  assert.notEqual(a.slice(-40), b.slice(-40));
});
test("rubbish is null, not an error", () => {
  assert.equal(unshut("0x", REAL.signature), null);
  assert.equal(unshut(bytesToHex(new Uint8Array(SHUT_BYTES)), REAL.signature), null);
  assert.equal(isSigned(1, "zz"), false);
});
test("a long name is cut between characters", () => {
  const s = shut({ ...offer, name: "Ñandú Ñandú Ñandú Ñandú Ñandú" }, REAL.round, random(5));
  const name = unshut(s, REAL.signature)!.name;
  assert.ok("Ñandú Ñandú Ñandú Ñandú Ñandú".startsWith(name) && name.length > 15);
});
test("the number comes out after the close, never before", () => {
  for (const t of [1_798_000_000, 1_798_000_001, 1_798_000_002]) {
    const at = secondOf(roundFor(t));
    assert.ok(at >= t + AFTER && at < t + AFTER + CLOCK.period);
  }
});
