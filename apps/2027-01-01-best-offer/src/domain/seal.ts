// An offer locked to a future second. Nobody holds a key for it: the key is a number that drand, a
// public clock run by about twenty organizations, signs and publishes at that second. Anyone can then
// open every offer locked to it, on any phone, without its maker.
//
// The sum is the usual one for locking to a BLS signature that doesn't exist yet. The clock's public
// key is P (on G2) and its signature for round n is S = x·H(n) (on G1). Whoever seals picks a random r
// and keeps nothing: U = r·G goes with the offer, and the pad is a hash of e(H(n), P)^r. Once S is
// out, e(S, U) is the same number, so anyone can make the pad.

import { bls12_381 as bls } from "@noble/curves/bls12-381";
import { bytesToHex, concat, encodeAbiParameters, hexToBytes, keccak256, sha256, stringToBytes } from "viem";
import type { Hex } from "../chain/ports.ts";

/** drand's "quicknet": a number every 3 seconds. */
export const CLOCK = {
  hash: "52db9ba70e0cc0f6eaf7803dd07447a1f5477735fd3f661792ba94600c84e971",
  key: "83cf0f2896adee7eb8b5f01fcad3912212c437e0073e911fb90022d3e760183c8c4b450b6a0a6c3ac6a5776a2d1064510d1fec758c921cc22b0e17e63aaf4bcb5ed66304de9cf809bd274ca73bab4af5a6e9c76a4bc09e76eae8991ef5ece45a",
  genesis: 1692803367,
  period: 3,
} as const;
const DST = "BLS_SIG_BLS12381G1_XMD:SHA-256_SSWU_RO_NUL_";

/** Offers stop at the closing second. The chain's clock can run a few seconds behind, so the number that opens them comes a little after. */
export const AFTER = 15;
/** The round whose number opens what closes at `opensAt`, and the second it comes out. */
export const roundFor = (opensAt: number): number => Math.ceil((opensAt + AFTER - CLOCK.genesis) / CLOCK.period) + 1;
export const secondOf = (round: number): number => CLOCK.genesis + (round - 1) * CLOCK.period;

const be = (n: bigint, size: number): Uint8Array => hexToBytes(`0x${n.toString(16).padStart(size * 2, "0")}`);
const point = (round: number) => bls.G1.hashToCurve(hexToBytes(sha256(be(BigInt(round), 8))), { DST }) as unknown as InstanceType<typeof bls.G1.ProjectivePoint>;

/** Whether `signature` is really the clock's number for the round. */
export function isSigned(round: number, signature: string, key: string = CLOCK.key): boolean {
  try {
    const s = bls.G1.ProjectivePoint.fromHex(signature.replace(/^0x/, ""));
    s.assertValidity();
    return bls.fields.Fp12.eql(bls.pairing(s, bls.G2.ProjectivePoint.BASE), bls.pairing(point(round), bls.G2.ProjectivePoint.fromHex(key)));
  } catch { return false; }
}

export interface Inside {
  amount: bigint;
  /** 24 random bytes, so an amount can't be guessed from its fingerprint. */
  salt: Hex;
  /** Shown beside the amount once it is open. */
  name: string;
}
const U = 96, AMOUNT = 8, SALT = 24, NAME = 24;
export const SHUT_BYTES = U + AMOUNT + SALT + NAME;
export const NAME_MAX = 24;

/** The name cut to what fits, never through the middle of a character. */
function nameBytes(name: string): Uint8Array {
  let s = [...name];
  while (stringToBytes(s.join("")).length > NAME) s = s.slice(0, -1);
  const out = new Uint8Array(NAME);
  out.set(stringToBytes(s.join("")));
  return out;
}
/** As many bytes as needed from one pairing value. */
function pad(gt: unknown, size: number): Uint8Array {
  const secret = bls.fields.Fp12.toBytes(gt as Parameters<typeof bls.fields.Fp12.toBytes>[0]);
  const parts = Array.from({ length: Math.ceil(size / 32) }, (_, i) => hexToBytes(sha256(concat([secret, Uint8Array.of(i)]))));
  return concat(parts).slice(0, size);
}
const xor = (a: Uint8Array, b: Uint8Array): Uint8Array => a.map((x, i) => x ^ b[i]!);

/** Locks an offer to a round. `random` gives 48 fresh bytes, and nobody keeps them. */
export function shut(inside: Inside, round: number, random: Uint8Array, key: string = CLOCK.key): Hex {
  const r = (BigInt(bytesToHex(random)) % (bls.fields.Fr.ORDER - 1n)) + 1n;
  const gt = bls.fields.Fp12.pow(bls.pairing(point(round), bls.G2.ProjectivePoint.fromHex(key)), r);
  const body = concat([be(inside.amount, AMOUNT), hexToBytes(inside.salt), nameBytes(inside.name)]);
  return bytesToHex(concat([bls.G2.ProjectivePoint.BASE.multiply(r).toRawBytes(true), xor(body, pad(gt, body.length))]));
}
/** Opens one with the clock's number. Null when it was never sealed properly. What comes out still has to fit the fingerprint. */
export function unshut(sealed: string, signature: string): Inside | null {
  try {
    const b = hexToBytes(sealed as Hex);
    if (b.length !== SHUT_BYTES) return null;
    const u = bls.G2.ProjectivePoint.fromHex(b.slice(0, U));
    u.assertValidity();
    const body = xor(b.slice(U), pad(bls.pairing(bls.G1.ProjectivePoint.fromHex(signature.replace(/^0x/, "")), u), SHUT_BYTES - U));
    const raw = body.slice(AMOUNT + SALT), end = raw.indexOf(0);
    let name = "";
    try { name = new TextDecoder("utf-8", { fatal: true }).decode(end < 0 ? raw : raw.slice(0, end)).replace(/[\u0000-\u001f\u007f\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, ""); } catch { /* someone else's idea of a name */ }
    return { amount: BigInt(bytesToHex(body.slice(0, AMOUNT))), salt: bytesToHex(body.slice(AMOUNT, AMOUNT + SALT)), name };
  } catch { return null; }
}

/** The salt as the contract takes it. */
export const salt32 = (salt: Hex): Hex => bytesToHex(concat([hexToBytes(salt), new Uint8Array(32 - SALT)]));
/** The contract's own fingerprint of an offer. */
export const commitOf = (id: number, who: string, i: Pick<Inside, "amount" | "salt">): Hex =>
  keccak256(encodeAbiParameters([{ type: "uint256" }, { type: "address" }, { type: "uint128" }, { type: "bytes32" }], [BigInt(id), who as Hex, i.amount, salt32(i.salt)]));
