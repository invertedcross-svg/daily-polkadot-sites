// Sealed answer sheets. A team's sheet goes on chain at hand-in, sealed so that only two people
// can read it: the host, who marks it, and the team that wrote it, from any of its devices. The
// next table can read the chain but not the answers.
//
// The host and each team have an X25519 key pair; the host's public key is in the quiz, and the
// team's travels in the clear at the head of every sheet it seals. The key of a sheet is the shared
// secret of the two (the same from either side) stretched with HKDF-SHA256 for that quiz and
// round, so a sheet can't be passed off as another round's. XChaCha20-Poly1305, with the header as
// associated data, refuses any changed byte.
//
// Layout: 0x01 version | team public key (32) | nonce (24) | ciphertext with its 16-byte tag.
// The nonce is passed in (the screens use the platform's random source), so tests are exact.
//
// The commitment stored beside the sheet is keccak256 of a fixed encoding of the quiz, the round,
// the team's account, a 32-byte salt and the encoded answers, so after the night a team can show
// that its sheet on chain is what it wrote.

import { x25519 } from "@noble/curves/ed25519.js";
import { xchacha20poly1305 } from "@noble/ciphers/chacha.js";
import { hkdf } from "@noble/hashes/hkdf.js";
import { sha256 } from "@noble/hashes/sha2.js";
import { keccak_256 } from "@noble/hashes/sha3.js";
import { MAX_ANSWER } from "./answers.ts";
import type { Hex } from "./quiz.ts";

export { MAX_ANSWER };

const VERSION = 1;
const HEADER = 1 + 32 + 24; // version, team key, nonce
const TAG = 16;
/** Bytes a sealed sheet adds to its encoded answers. */
export const SEAL_OVERHEAD = HEADER + TAG;
/** The contract's MAX_SHEET: a sealed sheet's largest size in bytes. */
export const MAX_SHEET = 1024;
/** The contract's MAX_QUESTIONS per round. */
export const MAX_QUESTIONS = 16;

const utf8 = (s: string) => new TextEncoder().encode(s);
const SALT = utf8("pens-down-dec19 sheet v1");
const COMMIT_TAG = utf8("pens-down-dec19 commit v1");

export interface KeyPair { secret: Uint8Array; public: Uint8Array }

/** An X25519 key pair from 32 secret bytes (random bytes kept on the device, or derived per site). */
export function keyPair(secret32: Uint8Array): KeyPair {
  if (secret32.length !== 32) throw new Error("secret must be 32 bytes");
  const secret = Uint8Array.from(secret32);
  return { secret, public: x25519.getPublicKey(secret) };
}

/** The key of one round's sheet between a team and the host (the same from either side). */
function sheetKey(mySecret: Uint8Array, theirPublic: Uint8Array, quiz: number, round: number): Uint8Array {
  const shared = x25519.getSharedSecret(mySecret, theirPublic);
  return hkdf(sha256, shared, SALT, utf8(`quiz:${quiz}:round:${round}`), 32);
}

// ------------------------------------------------------------------ the sheet's plain bytes

/**
 * A sheet's answers as bytes: each answer's UTF-8 length as a base-128 varint, then its UTF-8.
 * One byte of overhead per answer of up to 127 bytes.
 */
export function encodeSheet(answers: readonly string[]): Uint8Array {
  const parts: number[] = [];
  for (const a of answers) {
    const b = utf8(a);
    let n = b.length;
    while (n >= 0x80) {
      parts.push((n & 0x7f) | 0x80);
      n >>>= 7;
    }
    parts.push(n);
    for (const x of b) parts.push(x);
  }
  return Uint8Array.from(parts);
}

/** The answers back from `encodeSheet`'s bytes, or null when they aren't a sheet. */
export function decodeSheet(bytes: Uint8Array): string[] | null {
  const dec = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });
  const out: string[] = [];
  let i = 0;
  try {
    while (i < bytes.length) {
      let n = 0;
      let shift = 0;
      for (;;) {
        if (i >= bytes.length || shift > 21) return null;
        const x = bytes[i++];
        n += (x & 0x7f) * 2 ** shift;
        shift += 7;
        if ((x & 0x80) === 0) {
          if (x === 0 && shift > 7) return null; // a longer form than needed: not ours
          break;
        }
      }
      if (i + n > bytes.length) return null;
      out.push(dec.decode(bytes.subarray(i, i + n)));
      i += n;
    }
  } catch {
    return null;
  }
  return out;
}

/** The bytes a sheet takes on chain once sealed. */
export const sealedSize = (answers: readonly string[]) => SEAL_OVERHEAD + encodeSheet(answers).length;

/**
 * Whether a sheet can be handed in: at most 16 answers of at most 48 characters, sealed within the
 * contract's 1024 bytes. Sixteen answers of 48 plain (ASCII) characters always fit; answers in
 * scripts that take more bytes per letter can run out of room sooner, which this says.
 */
export function fitsSheet(answers: readonly string[]): boolean {
  if (answers.length > MAX_QUESTIONS) return false;
  if (answers.some((a) => Array.from(a).length > MAX_ANSWER)) return false;
  return sealedSize(answers) <= MAX_SHEET;
}

// ------------------------------------------------------------------ sealing and opening

export interface SheetToSeal { quiz: number; round: number; answers: string[] }

/** The team seals its sheet to the host's key. `nonce` is 24 random bytes. */
export function sealSheet(s: SheetToSeal, teamSecret: Uint8Array, hostPublic: Uint8Array, nonce: Uint8Array): Uint8Array {
  if (nonce.length !== 24) throw new Error("nonce must be 24 bytes");
  const teamPublic = x25519.getPublicKey(teamSecret);
  const key = sheetKey(teamSecret, hostPublic, s.quiz, s.round);
  const header = new Uint8Array(HEADER);
  header[0] = VERSION;
  header.set(teamPublic, 1);
  header.set(nonce, 33);
  const ct = xchacha20poly1305(key, nonce, header.subarray(0, 33)).encrypt(encodeSheet(s.answers));
  const out = new Uint8Array(HEADER + ct.length);
  out.set(header, 0);
  out.set(ct, HEADER);
  return out;
}

/** The team key at the head of a sealed sheet, or null when the bytes aren't a sheet. */
export function teamKeyOf(bytes: Uint8Array): Uint8Array | null {
  if (bytes.length < SEAL_OVERHEAD || bytes[0] !== VERSION) return null;
  return bytes.slice(1, 33);
}

function openWith(bytes: Uint8Array, key: Uint8Array): string[] | null {
  try {
    const plain = xchacha20poly1305(key, bytes.subarray(33, HEADER), bytes.subarray(0, 33)).decrypt(bytes.subarray(HEADER));
    return decodeSheet(plain);
  } catch {
    return null;
  }
}

/** The host opens any team's sheet for a round. Null when it isn't that round's sheet, or was changed. */
export function openAsHost(bytes: Uint8Array, quiz: number, round: number, hostSecret: Uint8Array): string[] | null {
  try {
    const teamPublic = teamKeyOf(bytes);
    if (!teamPublic) return null;
    return openWith(bytes, sheetKey(hostSecret, teamPublic, quiz, round));
  } catch {
    return null;
  }
}

/** The team opens its own sheet. Null when it isn't this team's sheet for that round, or was changed. */
export function openAsTeam(bytes: Uint8Array, quiz: number, round: number, teamSecret: Uint8Array, hostPublic: Uint8Array): string[] | null {
  try {
    const teamPublic = teamKeyOf(bytes);
    if (!teamPublic || !equalBytes(teamPublic, x25519.getPublicKey(teamSecret))) return null;
    return openWith(bytes, sheetKey(teamSecret, hostPublic, quiz, round));
  } catch {
    return null;
  }
}

function equalBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a[i] ^ b[i];
  return d === 0;
}

// ------------------------------------------------------------------ commitment

/** A team's salt for a round's commitment, derived from its secret so any of its devices can check. */
export function commitSalt(teamSecret: Uint8Array, quiz: number, round: number): Uint8Array {
  return hkdf(sha256, teamSecret, SALT, utf8(`commit:quiz:${quiz}:round:${round}`), 32);
}

/**
 * keccak256 of: "pens-down-dec19 commit v1" (UTF-8) | quiz (uint64, big-endian) | round (uint8) |
 * team (20 bytes) | salt (32 bytes) | encodeSheet(answers).
 */
export function commitment(quiz: number, round: number, team: string, answers: readonly string[], salt: Uint8Array): Hex {
  if (!Number.isSafeInteger(quiz) || quiz < 0) throw new Error("bad quiz id");
  if (!Number.isInteger(round) || round < 0 || round > 255) throw new Error("bad round");
  if (!/^0x[0-9a-fA-F]{40}$/.test(team)) throw new Error("team must be an H160 address");
  if (salt.length !== 32) throw new Error("salt must be 32 bytes");
  const sheet = encodeSheet(answers);
  const buf = new Uint8Array(COMMIT_TAG.length + 8 + 1 + 20 + 32 + sheet.length);
  let o = 0;
  buf.set(COMMIT_TAG, o);
  o += COMMIT_TAG.length;
  new DataView(buf.buffer).setBigUint64(o, BigInt(quiz));
  o += 8;
  buf[o++] = round;
  buf.set(fromHex(team), o);
  o += 20;
  buf.set(salt, o);
  o += 32;
  buf.set(sheet, o);
  return toHex(keccak_256(buf));
}

/** Whether `expected` is the commitment of these answers. Never throws. */
export function checkCommitment(quiz: number, round: number, team: string, answers: readonly string[], salt: Uint8Array, expected: string): boolean {
  try {
    return commitment(quiz, round, team, answers, salt) === expected.toLowerCase();
  } catch {
    return false;
  }
}

// ------------------------------------------------------------------ hex

export const toHex = (b: Uint8Array): Hex => `0x${Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("")}`;

/** Bytes from hex (with or without 0x); empty for anything that isn't hex. */
export function fromHex(h: string): Uint8Array {
  const s = h.startsWith("0x") || h.startsWith("0X") ? h.slice(2) : h;
  if (s.length % 2 !== 0 || /[^0-9a-f]/i.test(s)) return new Uint8Array();
  const out = new Uint8Array(s.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(s.slice(i * 2, i * 2 + 2), 16);
  return out;
}
