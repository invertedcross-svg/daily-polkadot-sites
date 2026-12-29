// What travels in the three links, and the keys that come out of it. Nothing here touches a network.
//
// #lend=   the lender's sentence, for the borrower: every term, and the key to the photos.
// #decide= an invitation to settle arguments, with a secret only the two of them have.
// #yes=    the answer to it, for when the live signal didn't get through.
//
// The contract keeps the fingerprint of the sentence (termsOf), so a changed link can't pass for the
// one that was agreed. The key of a loan comes from the secret and that fingerprint, so the decider
// can work it out from the chain, and a borrower's key opens their own loan and no other.

import { bytesToHex, concat, hexToBytes, keccak256, sha256, stringToHex } from "viem";
import type { Hex } from "../chain/ports.ts";
import { NOBODY } from "./deposit.ts";

export const NAME_MAX = 24;
export const THING_MAX = 40;

export interface Photo {
  /** Where the sealed photo is kept: its fingerprint on Bulletin. */
  blob: Hex;
  /** The fingerprint of the photo itself, so a later copy can be checked. */
  print: Hex;
}
export interface Offer {
  thing: string;
  /** The lender's name, the borrower's, and the decider's ("" for nobody). */
  from: string;
  to: string;
  judge: string;
  amount: bigint;
  backAt: number;
  lender: string;
  decider: string;
  photo: Photo | null;
  /** Makes two links with the same words two links. */
  salt: string;
}
export interface Invite { from: string; name: string; lender: string; secret: Hex }
export interface Yes { name: string; address: string; proof: Hex }

const HEX = (n: number) => new RegExp(`^0x[0-9a-f]{${n}}$`);
const isAddress = (x: unknown): x is string => typeof x === "string" && HEX(40).test(x);
const isHash = (x: unknown): x is Hex => typeof x === "string" && HEX(64).test(x);
const isName = (x: unknown, max: number, empty = false): x is string => typeof x === "string" && x.length <= max && (empty || x.trim() !== "") && !/[\u0000-\u001f\u007f\u200e\u200f\u202a-\u202e\u2066-\u2069]/.test(x);
/** A name as it may travel: one line, no control characters, not too long. */
export const tidy = (text: string, max: number): string => whole(text.replace(/[\u0000-\u001f\u007f\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, " ").replace(/\s+/g, " ").trim().slice(0, max)).trim();
/** Without half a character at the end, or anywhere: it would not survive the trip. */
const whole = (s: string): string => s.replace(/[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/g, "");

const b64 = (bytes: Uint8Array): string => btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join("")).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unb64 = (s: string): Uint8Array => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
const pack = (x: unknown): string => b64(new TextEncoder().encode(JSON.stringify(x)));
const unpack = (s: string): unknown => JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(unb64(s)));

const row = (o: Offer) => [1, o.thing, o.from, o.to, o.judge, o.amount.toString(), o.backAt, o.lender, o.decider === NOBODY ? "" : o.decider, o.photo ? [o.photo.blob, o.photo.print] : 0, o.salt];
/** The fingerprint both sides stand behind. */
export const termsOf = (o: Offer): Hex => keccak256(stringToHex(JSON.stringify(row(o))));
/** The key to one loan's words and photos. */
export const keyFor = (secret: Hex, terms: Hex): Hex => sha256(concat([secret, terms]));

export const lendHash = (o: Offer, key: Hex): string => `#lend=${pack(row(o))}.${b64(hexToBytes(key))}`;
export const inviteHash = (i: Invite): string => `#decide=${pack([1, i.from, i.name, i.lender, i.secret])}`;
export const yesHash = (y: Yes): string => `#yes=${pack([1, y.name, y.address, y.proof])}`;

function reading<T>(hash: string, key: string, read: (body: string) => T | null): T | "bad" | null {
  if (!hash.startsWith(`#${key}=`)) return null;
  try { return read(hash.slice(key.length + 2)) ?? "bad"; } catch { return "bad"; }
}

export const readLend = (hash: string) => reading<{ offer: Offer; key: Hex }>(hash, "lend", (body) => {
  const [a, b] = body.split(".");
  const r = unpack(a ?? "") as unknown[];
  const key = bytesToHex(unb64(b ?? ""));
  if (!Array.isArray(r) || r.length !== 11 || r[0] !== 1 || !isHash(key)) return null;
  const [, thing, from, to, judge, amount, backAt, lender, decider, photo, salt] = r;
  if (!isName(thing, THING_MAX) || !isName(from, NAME_MAX) || !isName(to, NAME_MAX) || !isName(judge, NAME_MAX, true)) return null;
  if (typeof amount !== "string" || !/^[1-9]\d{0,17}$/.test(amount) || !Number.isInteger(backAt) || (backAt as number) <= 0 || (backAt as number) > 2 ** 40) return null;
  if (!isAddress(lender) || !(decider === "" || isAddress(decider)) || (decider === "") !== (judge === "") || typeof salt !== "string" || salt.length > 24) return null;
  if (photo !== 0 && !(Array.isArray(photo) && photo.length === 2 && photo.every(isHash))) return null;
  return {
    offer: { thing, from, to, judge, amount: BigInt(amount), backAt: backAt as number, lender, decider: decider || NOBODY, photo: photo === 0 ? null : { blob: (photo as Hex[])[0]!, print: (photo as Hex[])[1]! }, salt },
    key,
  };
});
export const readInvite = (hash: string) => reading<Invite>(hash, "decide", (body) => {
  const r = unpack(body) as unknown[];
  return Array.isArray(r) && r[0] === 1 && isName(r[1], NAME_MAX) && isName(r[2], NAME_MAX) && isAddress(r[3]) && isHash(r[4]) ? { from: r[1], name: r[2], lender: r[3], secret: r[4] } : null;
});
export const readYes = (hash: string) => reading<Yes>(hash, "yes", (body) => {
  const r = unpack(body) as unknown[];
  return Array.isArray(r) && r[0] === 1 && isName(r[1], NAME_MAX) && isAddress(r[2]) && isHash(r[3]) ? { name: r[1], address: r[2], proof: r[3] } : null;
});

/** Only someone who has the secret can make this for an address. */
export const proofOf = (secret: Hex, address: string): Hex => sha256(concat([secret, address as Hex, stringToHex("yes")]));
export const isYesTo = (secret: Hex, y: Yes): boolean => y.proof === proofOf(secret, y.address);
/** The room where the yes to an invitation is said. The secret can't be read back from it. */
export const roomOf = (secret: Hex): string => sha256(concat([secret, stringToHex("room")])).slice(2, 34);

/** Eight digits both people can read to each other, "4821 7730", to know they mean the same account. */
export function numberOf(address: string): string {
  const n = (BigInt(keccak256(address.toLowerCase() as Hex)) % 100_000_000n).toString().padStart(8, "0");
  return `${n.slice(0, 4)}\u00a0${n.slice(4)}`;
}

// ---------------------------------------------------------------- a few words inside the claim

/** How many bytes of words fit in the claim's own fingerprint. */
export const SHORT = 30;
const padOf = (key: Hex) => hexToBytes(sha256(concat([key, stringToHex("words")])));
export const bytesIn = (words: string): number => new TextEncoder().encode(words).length;

/** Words sealed into 32 bytes, for a claim with no photo: nothing else has to be stored. Null when too long. */
export function sealShort(words: string, key: Hex): Hex | null {
  const text = new TextEncoder().encode(words);
  if (text.length > SHORT) return null;
  const plain = new Uint8Array(32);
  plain.set([0xcb, text.length]);
  plain.set(text, 2);
  const pad = padOf(key);
  return bytesToHex(plain.map((b, i) => b ^ pad[i]!));
}
/** The words, or null when the note is the fingerprint of something stored elsewhere. */
export function openShort(note: string, key: Hex): string | null {
  if (!isHash(note)) return null;
  const pad = padOf(key);
  const plain = hexToBytes(note).map((b, i) => b ^ pad[i]!);
  const n = plain[1]!;
  if (plain[0] !== 0xcb || n > SHORT || plain.slice(2 + n).some((b) => b !== 0)) return null;
  try { return new TextDecoder("utf-8", { fatal: true }).decode(plain.slice(2, 2 + n)); } catch { return null; }
}
