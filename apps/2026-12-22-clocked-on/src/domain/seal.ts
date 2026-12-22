// What a line looks like on the network: always 192 bytes, sealed on her phone, linked to the line before.
//
//   body = commitment (32) + nonce (12) + AES-GCM of 132 bytes (132 + 16)
//
// - Every line has its own key, made from her secret, the account and the line's place. Handing over
//   some keys opens those lines and no others.
// - The commitment fixes the key, so a line cannot be opened two ways. AES-GCM alone does not promise that.
// - The print covers the print before it (linked timestamping, Haber and Stornetta, 1991), so one
//   changed, dropped or moved line breaks every print after it. ShiftLog.sol makes the same print.

import { aesGcmDecryptPacked, aesGcmEncryptPacked } from "@parity/product-sdk-crypto";
import { bytesToHex, concat, encodePacked, hexToBytes, keccak256, stringToBytes, toBytes, type Hex } from "viem";
import { isLunch, KINDS, type Entry, type Line, type Yes } from "./shifts.ts";

export const SIZE = 192;
export const START: Hex = `0x${"00".repeat(32)}`;
/** Bytes a coworker's name may take. */
export const NAME = 28;
const PLAIN = 132, VERSION = 1, NONE = 0xffffffff;

/** A line as the network holds it. */
export interface Sealed { at: number; print: Hex; body: Hex }

const dec = new TextDecoder("utf-8", { fatal: true });

/** A name cut to what fits, never in the middle of a letter. */
export function fitName(name: string): string {
  let s = "";
  for (const c of name.normalize("NFC").replace(/[\p{C}\s]+/gu, " ").trim()) {
    if (stringToBytes(s + c).length > NAME) break;
    s += c;
  }
  return s.trim();
}

/** Byte 7: nothing, a line held for a signal, or a line that puts another right. That one's place sits where `about` would. */
const HELD = 1, FIXES = 2;

export function pack({ kind, about, yes, held, fixes }: Entry): Uint8Array {
  const out = new Uint8Array(PLAIN);
  const view = new DataView(out.buffer);
  out[0] = VERSION;
  out[1] = KINDS.indexOf(kind);
  view.setUint32(2, fixes ?? (about === null ? NONE : Math.floor(about / 60)));
  if (fixes !== undefined) out[7] = FIXES;
  else if (held && about !== null) out[7] = HELD;
  if (yes) {
    out[6] = yes.account ? 2 : 1;
    out.set(hexToBytes(yes.sig as Hex), 8);
    out.set(hexToBytes(yes.key as Hex), 72);
    out.set(stringToBytes(yes.name), 104);
  }
  return out;
}

/** Null for anything pack() did not write. */
export function unpack(b: Uint8Array): Entry | null {
  if (b.length !== PLAIN || b[0] !== VERSION || b[7]! > FIXES || b[6]! > 2) return null;
  const kind = KINDS[b[1]!];
  const fixes = b[7] === FIXES;
  const minutes = new DataView(b.buffer, b.byteOffset).getUint32(2);
  if (!kind || (fixes ? kind === "out" : minutes !== NONE && !isLunch(kind) && b[7] !== HELD) || (b[7] !== 0 && minutes === NONE)) return null;
  let yes: Yes | null = null;
  if (b[6] !== 0) {
    try {
      const end = b.indexOf(0, 104);
      const name = dec.decode(b.slice(104, end < 0 ? PLAIN : end));
      if (name === "" || fitName(name) !== name) return null;
      yes = { sig: bytesToHex(b.slice(8, 72)), key: bytesToHex(b.slice(72, 104)), name, ...(b[6] === 2 ? { account: true as const } : {}) };
    } catch { return null; }
  }
  if (fixes) return { kind, about: null, yes, fixes: minutes };
  return { kind, about: minutes === NONE ? null : minutes * 60, yes, ...(b[7] === HELD ? { held: true as const } : {}) };
}

/** The key of one line. Without her secret it tells nothing about the other keys. */
export const keyOf = (secret: Uint8Array, who: string, index: number): Hex =>
  keccak256(concat([secret, stringToBytes("clocked-on/line/1"), hexToBytes(who as Hex), toBytes(index, { size: 4 })]));

const commitment = (key: Hex): Hex => keccak256(concat([stringToBytes("clocked-on/key/1"), hexToBytes(key)]));

export function seal(entry: Entry, key: Hex): Hex {
  return bytesToHex(concat([hexToBytes(commitment(key)), aesGcmEncryptPacked(pack(entry), hexToBytes(key))]));
}

/** The line's words, or null when this key is not the one it was sealed with. */
export function unseal(body: Hex, key: Hex): Entry | null {
  try {
    const b = hexToBytes(body);
    if (b.length !== SIZE || bytesToHex(b.slice(0, 32)) !== commitment(key)) return null;
    return unpack(aesGcmDecryptPacked(b.slice(32), hexToBytes(key)));
  } catch { return null; }
}

/** The print of a line, from the print before it. The contract computes the same one. */
export const printOf = (before: Hex, who: string, index: number, at: number, body: Hex): Hex =>
  keccak256(encodePacked(["bytes32", "address", "uint256", "uint64", "bytes"], [before, who as Hex, BigInt(index), BigInt(at), body]));

/** The first line whose print is wrong, or -1 when none is. `before` is the print ahead of line `from`. */
export function brokenAt(who: string, from: number, before: Hex, lines: readonly Sealed[]): number {
  let last = before;
  for (const [i, line] of lines.entries()) {
    if (printOf(last, who, from + i, line.at, line.body) !== line.print) return from + i;
    last = line.print;
  }
  return -1;
}

/** Her log, opened. `shut` counts lines her secret does not open: they came from another phone's secret. */
export function openLog(sealed: readonly Sealed[], who: string, secret: Uint8Array): { lines: Line[]; shut: number } {
  const lines = sealed.flatMap(({ at, body }, index): Line[] => {
    const entry = unseal(body, keyOf(secret, who, index));
    return entry ? [{ ...entry, at, index }] : [];
  });
  return { lines, shut: sealed.length - lines.length };
}
