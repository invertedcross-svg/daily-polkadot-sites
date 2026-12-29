// The draw, worked out the way the contract does it (OneEach.placeOf): a four-step Feistel network
// over the smallest square that holds the crowd, walked until it lands inside. Every place is taken
// exactly once, and each person's place is worked out alone, however many came.
//
// Black and Rogaway, "Ciphers with Arbitrary Finite Domains", CT-RSA 2002, method 2 (cycle walking).

import { encodeAbiParameters, keccak256 } from "viem";
import type { Hex } from "../chain/ports.ts";

const ROUND = [{ type: "bytes32" }, { type: "uint256" }, { type: "uint256" }] as const;

export function placeOf(seed: Hex, index: number, n: number): number {
  if (n < 2) return index;
  const side = Math.ceil(Math.sqrt(n));
  let at = index;
  do {
    let [a, b] = [Math.floor(at / side), at % side];
    for (let k = 0; k < 4; k++) [a, b] = [b, (a + Number(BigInt(keccak256(encodeAbiParameters(ROUND, [seed, BigInt(k), BigInt(b)]))) % BigInt(side))) % side];
    at = a * side + b;
  } while (at >= n);
  return at;
}
/** The seed of one part of the line: those who missed out last time are drawn among themselves. */
export const partSeed = (seed: Hex, part: number): Hex => keccak256(encodeAbiParameters([{ type: "bytes32" }, { type: "uint8" }], [seed, part]));
