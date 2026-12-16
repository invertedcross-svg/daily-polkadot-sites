// keccak256 without pulling viem into the first screen's bundle.
import { keccak_256 } from "@noble/hashes/sha3.js";
export type Hex = `0x${string}`;

export function keccak256(data: Uint8Array): Hex {
  const h = keccak_256(data);
  return ("0x" + Array.from(h, (b) => b.toString(16).padStart(2, "0")).join("")) as Hex;
}

export function hexToBytes(hex: string): Uint8Array {
  const h = hex.startsWith("0x") ? hex.slice(2) : hex;
  if (h.length % 2) throw new Error("odd hex");
  const out = new Uint8Array(h.length / 2);
  for (let i = 0; i < out.length; i++) {
    const b = parseInt(h.slice(2 * i, 2 * i + 2), 16);
    if (Number.isNaN(b)) throw new Error("bad hex");
    out[i] = b;
  }
  return out;
}

export function bytesToHex(b: Uint8Array): Hex {
  return ("0x" + Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("")) as Hex;
}

export function concat(...parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}

/** A number as a 32-byte big-endian word, as abi.encodePacked writes a uint256. */
export function word(n: number | bigint): Uint8Array {
  let v = BigInt(n);
  const out = new Uint8Array(32);
  for (let i = 31; i >= 0 && v > 0n; i--) { out[i] = Number(v & 0xffn); v >>= 8n; }
  return out;
}
