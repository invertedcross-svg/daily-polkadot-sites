// The ring-VRF proof context Fair Shake proves personhood in, derived the way Parity's hosts and
// chain derive product contexts (product-sdk individuality/src/contexts.ts, Apache-2.0):
//   context = blake2b-256("product/" ++ productId ++ "/" ++ suffix)
//   suffix for Index(n) = n as u32 little-endian ++ blake2b-256("product-account-index")[..28]
// The contract was deployed with this value and checks every proof against it.

import { blake2b } from "@noble/hashes/blake2.js";
import { bytesToHex, concat, type Hex } from "../chain/hash.ts";

const utf8 = (s: string) => new TextEncoder().encode(s);
const b2 = (b: Uint8Array) => blake2b(b, { dkLen: 32 });

export function indexSuffix(n: number): Uint8Array {
  const out = new Uint8Array(32);
  new DataView(out.buffer).setUint32(0, n, true);
  out.set(b2(utf8("product-account-index")).subarray(0, 28), 4);
  return out;
}

export function productContext(productId: string, index = 0): Hex {
  return bytesToHex(b2(concat(utf8(`product/${productId}/`), indexSuffix(index))));
}

export const PRODUCT_ID = "fair-shake-dec16.paseo";
export const PERSON_CONTEXT: Hex = "0x2825ca58d0c33bfbc5659e3a2224165ccfc563e87423d5708ae30a7e4195eec2";
