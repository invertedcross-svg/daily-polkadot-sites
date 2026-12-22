// Back me up: a coworker signs "she worked through this lunch". The signature covers her account, the
// line, its print and the name he gives, so it fits one lunch and no other.
//
// Two kinds, and the log says which:
// - Signed in to the Polkadot app, his own account signs. Anyone can then check that the account is not
//   hers. It still does not show who he is: the name is what he typed, and a person can have two accounts.
// - Otherwise a key made on his phone signs. That shows one phone said yes to this lunch, and no more:
//   she could have opened the link herself.

import { nacl } from "@parity/product-sdk-crypto";
import { verify } from "@scure/sr25519";
import { bytesToHex, concat, encodePacked, hexToBytes, keccak256, stringToBytes, type Hex } from "viem";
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

/** An account that can sign bytes: its public key, and the app's own signing. */
export interface Account { key: Uint8Array; sign(bytes: Uint8Array): Promise<Uint8Array> }

/** The words his app shows him to sign. The code at the end fixes the account, the line and his name. */
export const letter = (l: Lunch, name: string): Uint8Array => stringToBytes(`Clocked On: I saw this lunch worked through. ${bytesToHex(message(l, name))}`);
/** The app signs `<Bytes>...</Bytes>`, so a signed message can never pass for a transaction. */
const wrapped = (b: Uint8Array) => concat([stringToBytes("<Bytes>"), b, stringToBytes("</Bytes>")]);

/** The address the network gives an account's contract calls: the end of its key's hash. */
export const addressOf = (key: Hex): string => (key.endsWith("ee".repeat(12)) ? key.slice(0, 42) : `0x${keccak256(key).slice(-40)}`);

/** His yes, signed by his account. Null when the name is empty, the app does not sign, or the account is hers. */
export async function sayYesAs(lunch: Lunch, name: string, by: Account): Promise<Yes | null> {
  const fit = fitName(name);
  if (!fit) return null;
  const sig = await by.sign(letter(lunch, fit));
  const yes: Yes = { name: fit, key: bytesToHex(by.key), sig: bytesToHex(sig), account: true };
  return isYes(lunch, yes) ? yes : null;
}

export function isYes(lunch: Lunch, yes: Yes): boolean {
  if (yes.account) {
    try {
      if (addressOf(yes.key as Hex) === lunch.who.toLowerCase()) return false; // nobody backs herself up
      const said = letter(lunch, yes.name), sig = hexToBytes(yes.sig as Hex), key = hexToBytes(yes.key as Hex);
      return verify(wrapped(said), sig, key) || verify(said, sig, key);
    } catch { return false; }
  }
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
