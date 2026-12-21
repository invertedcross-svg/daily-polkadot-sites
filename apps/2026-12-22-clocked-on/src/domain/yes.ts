// Back me up: a coworker signs "she worked through this lunch". The signature covers her account, the
// line, its print and the name he gives, so it fits one lunch and no other.
//
// The key is made on his phone from the app's own secret, so it is the same key every time he says yes.
// It shows that the same phone said yes. It does not show who holds the phone.

import { nacl } from "@parity/product-sdk-crypto";
import { bytesToHex, encodePacked, hexToBytes, keccak256, type Hex } from "viem";
import { fitName, type Sealed } from "./seal.ts";
import { shifts, type Line, type Yes } from "./shifts.ts";

/** The one line she wants backed up. */
export interface Lunch { who: string; index: number; print: string }

const message = (l: Lunch, name: string) =>
  hexToBytes(keccak256(encodePacked(["string", "address", "uint256", "bytes32", "string"], ["clocked-on/yes/1", l.who as Hex, BigInt(l.index), l.print as Hex, name])));

/** Null when the name is empty. `seed` is 32 secret bytes from his phone. */
export function sayYes(lunch: Lunch, name: string, seed: Uint8Array): Yes | null {
  const fit = fitName(name);
  if (!fit) return null;
  const pair = nacl.sign.keyPair.fromSeed(seed);
  return { name: fit, key: bytesToHex(pair.publicKey), sig: bytesToHex(nacl.sign.detached(message(lunch, fit), pair.secretKey)) };
}

export function isYes(lunch: Lunch, yes: Yes): boolean {
  try { return nacl.sign.detached.verify(message(lunch, yes.name), hexToBytes(yes.sig as Hex), hexToBytes(yes.key as Hex)); } catch { return false; }
}

/** The lines without any yes that does not fit the lunch it is about. `sealed` starts at line `from`. */
export function withTrueYes(lines: readonly Line[], who: string, sealed: readonly Sealed[], from = 0): Line[] {
  let out = [...lines];
  // Taking a false yes away can bring the next one forward, so look again until nothing changes.
  for (;;) {
    const bad = new Set(shifts(out).flatMap((s) => {
      const index = s.lunch?.index ?? -1, print = sealed[index - from]?.print;
      return s.backed && !(print && isYes({ who, index, print }, s.backed)) ? [s.backed] : [];
    }));
    if (bad.size === 0) return out;
    out = out.map((l) => (l.yes && bad.has(l.yes) ? { ...l, yes: null } : l));
  }
}
