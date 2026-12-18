// Sealed messages. A guest's name, their request and every message about a booking are stored on
// Paseo with the booking, so the restaurant and the guest each read the same thread from any
// device, but sealed: only those two can open them.
//
// Each side has an X25519 key pair; the public halves are on chain (the restaurant's with the
// restaurant, the guest's with each booking). Sealing from one side to the other uses the shared
// secret of the two keys (the same from either side, so both can read the whole thread, their own
// messages included), stretched with HKDF-SHA256 for that booking, and XChaCha20-Poly1305 with a
// fresh 24-byte nonce. Layout: 0x01 version, nonce, ciphertext with its tag.
//
// The nonce is passed in (the screens use the platform's random source), so tests are exact.

import { x25519 } from "@noble/curves/ed25519.js";
import { xchacha20poly1305 } from "@noble/ciphers/chacha.js";
import { hkdf } from "@noble/hashes/hkdf.js";
import { sha256 } from "@noble/hashes/sha2.js";

const VERSION = 1;
const SALT = new TextEncoder().encode("reserved-dec18 sealed v1");

export interface KeyPair { secret: Uint8Array; public: Uint8Array }

/** A key pair from 32 bytes of seed (the app's per-site entropy, or random bytes kept on the device). */
export function keyPair(seed: Uint8Array): KeyPair {
  if (seed.length < 32) throw new Error("seed too short");
  const secret = hkdf(sha256, seed, SALT, new TextEncoder().encode("x25519 key"), 32);
  return { secret, public: x25519.getPublicKey(secret) };
}

/** What both sides of one thread share. `topic` keeps threads apart, e.g. "booking 12". */
export function threadKey(mySecret: Uint8Array, theirPublic: Uint8Array, topic: string): Uint8Array {
  const shared = x25519.getSharedSecret(mySecret, theirPublic);
  return hkdf(sha256, shared, SALT, new TextEncoder().encode(topic), 32);
}

export function seal(key: Uint8Array, plain: string, nonce: Uint8Array): Uint8Array {
  if (nonce.length !== 24) throw new Error("nonce must be 24 bytes");
  const ct = xchacha20poly1305(key, nonce).encrypt(new TextEncoder().encode(plain));
  const out = new Uint8Array(1 + 24 + ct.length);
  out[0] = VERSION;
  out.set(nonce, 1);
  out.set(ct, 25);
  return out;
}

/** The plain text, or null when it wasn't sealed for this key or was changed. */
export function open(key: Uint8Array, sealed: Uint8Array): string | null {
  if (sealed.length < 1 + 24 + 16 || sealed[0] !== VERSION) return null;
  try {
    const plain = xchacha20poly1305(key, sealed.subarray(1, 25)).decrypt(sealed.subarray(25));
    return new TextDecoder().decode(plain);
  } catch { return null; }
}

/** The bytes a message adds on chain: 41 plus the text's UTF-8 length. */
export const sealedSize = (plain: string) => 41 + new TextEncoder().encode(plain).length;

export const toHex = (b: Uint8Array) => "0x" + Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
export function fromHex(h: string): Uint8Array {
  const s = h.startsWith("0x") ? h.slice(2) : h;
  if (s.length % 2 || /[^0-9a-f]/i.test(s)) return new Uint8Array();
  const out = new Uint8Array(s.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(s.slice(i * 2, i * 2 + 2), 16);
  return out;
}
export const isZero = (h: string) => !h || /^0x0*$/.test(h);

/** A booking's details as the guest writes them: a name, a phone number, a request. */
export interface Details { name: string; phone?: string; note?: string }
export const packDetails = (d: Details) => JSON.stringify({ n: d.name.slice(0, 60), p: d.phone?.slice(0, 30) || undefined, r: d.note?.slice(0, 160) || undefined });
export function unpackDetails(text: string | null): Details | null {
  if (!text) return null;
  try {
    const v = JSON.parse(text) as { n?: unknown; p?: unknown; r?: unknown };
    return { name: typeof v.n === "string" ? v.n : "", phone: typeof v.p === "string" ? v.p : undefined, note: typeof v.r === "string" ? v.r : undefined };
  } catch { return null; }
}

/** The topic of a booking's thread, of a guest's details (sealed before the booking has a number), and of the restaurant's own entries. */
export const bookingTopic = (id: number) => `booking ${id}`;
export const detailsTopic = (restaurant: number) => `details ${restaurant}`;
export const entryTopic = (restaurant: number) => `entry ${restaurant}`;
