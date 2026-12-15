// keccak256 without pulling viem into the first screen's bundle.
import { keccak_256 } from "@noble/hashes/sha3.js";
import type { Hex } from "./types.ts";

export function keccak256(data: Uint8Array): Hex {
  const h = keccak_256(data);
  return ("0x" + Array.from(h, (b) => b.toString(16).padStart(2, "0")).join("")) as Hex;
}
