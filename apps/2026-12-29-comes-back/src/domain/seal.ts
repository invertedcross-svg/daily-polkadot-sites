// Words and photos that only the people of one loan can open: AES-GCM with the loan's key, and a
// parcel that holds everything a claim says. The photo of the first day travels again in the parcel,
// because the one stored that day may be gone by then: its fingerprint is in the link.

import { hexToBytes, sha256 } from "viem";
import type { Hex } from "../chain/ports.ts";

const IV = 12;
const keyOf = (key: Hex) => crypto.subtle.importKey("raw", hexToBytes(key) as Uint8Array<ArrayBuffer>, "AES-GCM", false, ["encrypt", "decrypt"]);

export async function seal(bytes: Uint8Array, key: Hex): Promise<Uint8Array> {
  const iv = crypto.getRandomValues(new Uint8Array(IV));
  const body = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await keyOf(key), bytes as Uint8Array<ArrayBuffer>));
  const out = new Uint8Array(IV + body.length);
  out.set(iv);
  out.set(body, IV);
  return out;
}
/** Null when the key is not the one it was sealed with, or a byte was changed. */
export async function unseal(sealed: Uint8Array, key: Hex): Promise<Uint8Array | null> {
  try {
    return new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: sealed.slice(0, IV) }, await keyOf(key), sealed.slice(IV) as Uint8Array<ArrayBuffer>));
  } catch { return null; }
}

/** What a lender says with a claim. */
export interface Told {
  thing: string;
  from: string;
  to: string;
  words: string;
  before: Uint8Array | null;
  after: Uint8Array | null;
}
export function packTold(t: Told): Uint8Array {
  const [before, after] = [t.before ?? new Uint8Array(), t.after ?? new Uint8Array()];
  const head = new TextEncoder().encode(JSON.stringify([1, t.thing, t.from, t.to, t.words, before.length]));
  const out = new Uint8Array(4 + head.length + before.length + after.length);
  new DataView(out.buffer).setUint32(0, head.length);
  out.set(head, 4);
  out.set(before, 4 + head.length);
  out.set(after, 4 + head.length + before.length);
  return out;
}
export function unpackTold(bytes: Uint8Array): Told | null {
  try {
    const n = new DataView(bytes.buffer, bytes.byteOffset).getUint32(0);
    const r = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes.subarray(4, 4 + n))) as unknown[];
    const cut = r[5];
    if (r[0] !== 1 || !r.slice(1, 5).every((x) => typeof x === "string") || typeof cut !== "number" || !Number.isInteger(cut) || cut < 0 || 4 + n + cut > bytes.length) return null;
    const [thing, from, to, words] = r.slice(1, 5) as [string, string, string, string];
    const [before, after] = [bytes.slice(4 + n, 4 + n + cut), bytes.slice(4 + n + cut)];
    return { thing, from, to, words, before: before.length ? before : null, after: after.length ? after : null };
  } catch { return null; }
}
/** Whether a photo is the one the link was made with. */
export const isPhoto = (bytes: Uint8Array, print: Hex): boolean => sha256(bytes) === print;
