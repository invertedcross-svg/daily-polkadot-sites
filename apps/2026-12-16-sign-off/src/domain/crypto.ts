// The keys behind a job, all made on the person's own device.
//
// The link Ana sends carries the job number and a 16-byte link key. From the link key:
//   invite      = keccak256("sign-off/invite" || linkKey)   given to lock(); the contract
//   inviteHash  = keccak256(invite)                          stores only this, so a stranger who
//                                                            guesses the job number can't lock it
//   previewKey  = SHA-256("sign-off/preview" || linkKey)     opens the previews (AES-GCM)
// Ana also makes a 32-byte secret, kept on her device and never in the link:
//   keyHash     = keccak256(secret)                          given at delivery
//   fileKey     = SHA-256("sign-off/files" || linkKey || secret)  opens the full files
// Collecting publishes the secret in the contract (which checks it against keyHash), so from then
// on anyone holding the link can work out fileKey, and nobody without the link can.

import { keccak_256 } from "@noble/hashes/sha3.js";

export type Hex = `0x${string}`;

export const enc = (s: string) => new TextEncoder().encode(s);

export function toHex(b: Uint8Array): Hex {
  return ("0x" + Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("")) as Hex;
}

export function fromHex(hex: string): Uint8Array {
  const h = hex.startsWith("0x") ? hex.slice(2) : hex;
  if (h.length % 2 || /[^0-9a-f]/i.test(h)) throw new Error("bad hex");
  const out = new Uint8Array(h.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(h.slice(2 * i, 2 * i + 2), 16);
  return out;
}

export function concat(...parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}

export const keccak = (b: Uint8Array): Hex => toHex(keccak_256(b));

export function b64url(b: Uint8Array): string {
  let s = "";
  for (const x of b) s += String.fromCharCode(x);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function fromB64url(s: string): Uint8Array {
  if (!/^[A-Za-z0-9_-]*$/.test(s)) throw new Error("bad base64url");
  const pad = s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4);
  const bin = atob(pad);
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

/** Random bytes from the platform's generator. `seeded` is only for the demo and tests. */
export function randomBytes(n: number, seeded?: () => number): Uint8Array {
  const out = new Uint8Array(n);
  if (seeded) for (let i = 0; i < n; i++) out[i] = seeded() & 0xff;
  else crypto.getRandomValues(out);
  return out;
}

export const invite = (linkKey: Uint8Array): Hex => keccak(concat(enc("sign-off/invite"), linkKey));
export const inviteHash = (linkKey: Uint8Array): Hex => keccak(fromHex(invite(linkKey)));
export const keyHash = (secret: Uint8Array): Hex => keccak(secret);

async function sha256(b: Uint8Array): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", b as BufferSource));
}

async function aesKey(raw: Uint8Array): Promise<CryptoKey> {
  return crypto.subtle.importKey("raw", raw as BufferSource, { name: "AES-GCM" }, false, ["encrypt", "decrypt"]);
}

export const previewKey = async (linkKey: Uint8Array) => sha256(concat(enc("sign-off/preview"), linkKey));
export const fileKey = async (linkKey: Uint8Array, secret: Uint8Array) => sha256(concat(enc("sign-off/files"), linkKey, secret));

const MAGIC = enc("SO1"); // so a wrong blob fails with words, not garbage

/** AES-GCM with a fresh 12-byte nonce: "SO1" || nonce || ciphertext-and-tag. */
export async function seal(key: Uint8Array, plain: Uint8Array, nonce = randomBytes(12)): Promise<Uint8Array> {
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce as BufferSource }, await aesKey(key), plain as BufferSource));
  return concat(MAGIC, nonce, ct);
}

/** Opens what seal() made. Null when the key is wrong or the bytes were changed. */
export async function open(key: Uint8Array, sealed: Uint8Array): Promise<Uint8Array | null> {
  if (sealed.length < 3 + 12 + 16 || sealed[0] !== MAGIC[0] || sealed[1] !== MAGIC[1] || sealed[2] !== MAGIC[2]) return null;
  try {
    const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv: sealed.slice(3, 15) as BufferSource }, await aesKey(key), sealed.slice(15) as BufferSource);
    return new Uint8Array(pt);
  } catch { return null; }
}

/** A short fingerprint to show people ("A1F3 9C2E"), so both sides can see they hold the same files. */
export function fingerprint(b: Uint8Array): string {
  const h = keccak(b).slice(2, 10).toUpperCase();
  return `${h.slice(0, 4)} ${h.slice(4)}`;
}
