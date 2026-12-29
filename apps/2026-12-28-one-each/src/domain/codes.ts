// Codes for the people who got one: the giver's phone seals each to one person, puts them all in one
// file, and writes only the file's fingerprint to the contract. Each phone opens its own and no other.
//
// X25519 for the key each pair shares, SHA-256 to make it one-use, AES-GCM to seal. One new key pair
// for every file, so the same code sent twice never looks the same.

import { x25519 } from "@noble/curves/ed25519";
import { sha256, hexToBytes, bytesToHex } from "viem";
import type { Hex } from "../chain/ports.ts";

export const CODE_MAX = 200;
type Bytes = Uint8Array<ArrayBuffer>;
const VERSION = 1;
const join = (...parts: Uint8Array[]): Bytes => { const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let at = 0; for (const p of parts) { out.set(p, at); at += p.length; } return out; };

/** The public half of the secret this phone keeps: people send it along when they join. */
export const boxOf = (secret: Uint8Array): Hex => bytesToHex(x25519.getPublicKey(secret));

async function keyFor(mine: Uint8Array, theirs: Uint8Array, eph: Uint8Array, box: Uint8Array): Promise<CryptoKey> {
  const shared = x25519.getSharedSecret(mine, theirs);
  return crypto.subtle.importKey("raw", hexToBytes(sha256(join(shared, eph, box))) as Bytes, "AES-GCM", false, ["encrypt", "decrypt"]);
}
const IV = new Uint8Array(12); // each key seals one thing, once

/** Seals `codes[i]` to `boxes[i]`. `secret` is new random bytes for this file. */
export async function sealCodes(codes: readonly string[], boxes: readonly Hex[], secret: Uint8Array): Promise<Uint8Array> {
  const eph = x25519.getPublicKey(secret);
  const parts: Uint8Array[] = [Uint8Array.of(VERSION), eph];
  for (const [i, code] of codes.entries()) {
    const box = hexToBytes(boxes[i]!), text = new TextEncoder().encode(code);
    if (text.length > 255 * 4) throw new Error("a code is too long");
    const sealed = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: IV }, await keyFor(secret, box, eph, box), text as Bytes));
    parts.push(box.slice(0, 8), Uint8Array.of(sealed.length >> 8, sealed.length & 255), sealed);
  }
  return join(...parts);
}

/** This phone's own code, or null when the file holds none for it or was changed. */
export async function openCode(file: Uint8Array, secret: Uint8Array): Promise<string | null> {
  if (file[0] !== VERSION || file.length < 33) return null;
  const eph = file.slice(1, 33), box = x25519.getPublicKey(secret);
  for (let at = 33; at + 10 <= file.length;) {
    const size = (file[at + 8]! << 8) | file[at + 9]!, end = at + 10 + size;
    if (end > file.length) return null;
    if (box.slice(0, 8).every((b, i) => b === file[at + i])) {
      try {
        return new TextDecoder("utf-8", { fatal: true }).decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: IV }, await keyFor(secret, eph, eph, box), file.slice(at + 10, end) as Bytes));
      } catch { /* another box that starts the same, or a changed byte */ }
    }
    at = end;
  }
  return null;
}

/** One code to a line, as people paste them. */
export const readCodes = (text: string): string[] => text.split(/\r?\n/).map((l) => l.trim()).filter((l) => l !== "" && l.length <= CODE_MAX);
