// A caller's number and question, sealed so that only the people on the page can read them.
//
// The words are locked with a fresh key (XChaCha20-Poly1305). That key is locked once for each person
// on the page: X25519 between a key pair made for this one ask and the person's own public key,
// stretched with HKDF-SHA256. Layout: version 1, the ask's public key (32), how many people (1), one
// locked key each (48), nonce (24), the locked words. The random bytes are passed in.

import { xchacha20poly1305 } from "@noble/ciphers/chacha.js";
import { x25519 } from "@noble/curves/ed25519.js";
import { hkdf } from "@noble/hashes/hkdf.js";
import { sha256 } from "@noble/hashes/sha2.js";

const VERSION = 1, PLAIN_NONCE = new Uint8Array(24);
const SALT = new TextEncoder().encode("by-the-minute sealed v1");
const stretch = (x: Uint8Array, use: string) => hkdf(sha256, x, SALT, new TextEncoder().encode(use), 32);
export const hexToBytes = (h: string) => Uint8Array.from((/^0x([0-9a-f]{2})*$/i.test(h) ? h.slice(2) : "").match(/../g) ?? [], (b) => parseInt(b, 16));
export const bytesToHex = (b: Uint8Array) => `0x${Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("")}`;

export interface Keys { secret: Uint8Array; public: string }
/** The same 32 secret bytes always give the same pair. */
export function keysFrom(seed: Uint8Array): Keys {
  const secret = stretch(seed, "key");
  return { secret, public: bytesToHex(x25519.getPublicKey(secret)) };
}
export const NO_KEY = `0x${"00".repeat(32)}`;

/** `random` is 88 fresh bytes. Null when nobody on the page has a key. */
export function seal(words: string, people: readonly string[], random: Uint8Array): string | null {
  if (random.length < 88) throw new Error("88 random bytes");
  const keys = people.filter((k) => k !== NO_KEY).map(hexToBytes).filter((k) => k.length === 32);
  if (keys.length === 0) return null;
  const mine = random.slice(0, 32), lock = random.slice(32, 64), nonce = random.slice(64, 88);
  // The key pair is new each time, so each shared secret locks one thing once and a fixed nonce is safe.
  const locked = keys.map((k) => xchacha20poly1305(stretch(x25519.getSharedSecret(mine, k), "lock"), PLAIN_NONCE).encrypt(lock));
  const body = xchacha20poly1305(lock, nonce).encrypt(new TextEncoder().encode(words));
  return bytesToHex(Uint8Array.from([VERSION, ...x25519.getPublicKey(mine), locked.length, ...locked.flatMap((x) => [...x]), ...nonce, ...body]));
}

/** The words, or null when they were not sealed for this key or were changed. */
export function unseal(sealed: string, secret: Uint8Array): string | null {
  const b = hexToBytes(sealed);
  const n = b[33] ?? 0, from = 34 + n * 48;
  if (b[0] !== VERSION || b.length < from + 40) return null;
  try {
    const shared = stretch(x25519.getSharedSecret(secret, b.slice(1, 33)), "lock");
    for (let i = 0; i < n; i++) {
      let lock: Uint8Array;
      try { lock = xchacha20poly1305(shared, PLAIN_NONCE).decrypt(b.slice(34 + i * 48, 82 + i * 48)); } catch { continue; }
      return new TextDecoder().decode(xchacha20poly1305(lock, b.slice(from, from + 24)).decrypt(b.slice(from + 24)));
    }
  } catch { /* not a key, or changed */ }
  return null;
}

/** What a caller leaves: a name, how to reach them, and what it's about. */
export interface Note { name: string; reach: string; about: string }
export const packNote = (n: Note) => JSON.stringify([n.name.slice(0, 40), n.reach.slice(0, 80), n.about.slice(0, 160)]);
export function unpackNote(text: string | null): Note | null {
  try {
    const x = JSON.parse(text ?? "") as unknown;
    if (!Array.isArray(x) || x.length < 3 || x.some((y) => typeof y !== "string")) return null;
    return { name: x[0] as string, reach: x[1] as string, about: x[2] as string };
  } catch { return null; }
}
