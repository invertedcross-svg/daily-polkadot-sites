// The lock on a puzzle's paid rows, and the key that a finished grid is. No network here.
//
// The file on Bulletin holds the front in the clear and the whole puzzle sealed with AES-GCM. The
// contract holds the key and gives it to people who paid.
//
// A finished grid is a secret everybody who finished it shares: hashing its letters gives a signing
// key. Its address is published with the puzzle. A solver signs their own account with it, so the
// list can check that they hold the finished grid while nobody watching learns a letter.

import { secp256k1 } from "@noble/curves/secp256k1";
import { bytesToHex, encodeAbiParameters, hexToBytes, keccak256, stringToHex } from "viem";
import { clean } from "./clean.ts";
import { faultOf, frontOf, matches, type Front, type Puzzle } from "./puzzle.ts";

type Hex = `0x${string}`;

/** Hashing rounds between the letters and the key, so guessing a grid costs something each time. */
const ROUNDS = 4096;
const VERSION = 1;
/** Files bigger than this are not puzzles. */
export const MAX_FILE = 64 * 1024;

// ---------------------------------------------------------------- the finished grid's key

/** The signing key a full grid gives. `maker` keeps two makers' equal grids apart. */
export function gridKey(letters: string, maker: string): Uint8Array {
  let h = keccak256(stringToHex(`Fifty Across grid\n${maker.toLowerCase()}\n${letters}`));
  for (let i = 0; i < ROUNDS; i++) h = keccak256(h);
  let key = hexToBytes(h);
  while (!secp256k1.utils.isValidPrivateKey(key)) key = hexToBytes(keccak256(key)); // once in 2^128 grids
  return key;
}
const addressOf = (uncompressed: Uint8Array): Hex => `0x${keccak256(uncompressed.slice(1)).slice(-40)}`;
export const gridAddress = (key: Uint8Array): Hex => addressOf(secp256k1.getPublicKey(key, false));

/** What the contract's toSign() returns: the puzzle, the contract and the one account it is good for. */
export const toSign = (contract: Hex, id: bigint, who: Hex): Hex =>
  keccak256(encodeAbiParameters([{ type: "string" }, { type: "address" }, { type: "uint256" }, { type: "address" }], ["Fifty Across", contract, id, who]));

export interface Signature { v: number; r: Hex; s: Hex }
export function signWith(key: Uint8Array, hash: Hex): Signature {
  const sig = secp256k1.sign(hexToBytes(hash), key);
  const hex = (n: bigint): Hex => `0x${n.toString(16).padStart(64, "0")}`;
  return { v: 27 + sig.recovery, r: hex(sig.r), s: hex(sig.s) };
}
/** The address that made a signature, as Solidity's ecrecover finds it. Null for nonsense. */
export function signerOf(hash: Hex, { v, r, s }: Signature): Hex | null {
  try {
    const sig = new secp256k1.Signature(BigInt(r), BigInt(s)).addRecoveryBit(v - 27);
    return addressOf(sig.recoverPublicKey(hexToBytes(hash)).toRawBytes(false));
  } catch { return null; }
}

// ---------------------------------------------------------------- the file

const text = new TextEncoder();
const to64 = (b: Uint8Array): string => { let s = ""; for (const x of b) s += String.fromCharCode(x); return btoa(s); };
const from64 = (s: string): Uint8Array<ArrayBuffer> => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const aes = (key: Hex, use: "encrypt" | "decrypt") => crypto.subtle.importKey("raw", hexToBytes(key) as Uint8Array<ArrayBuffer>, "AES-GCM", false, [use]);

interface FileBody { v: number; maker: string; front: Front; box: string }

export interface Sealed { bytes: Uint8Array<ArrayBuffer>; key: Hex; grid: Hex }

/** Seals a puzzle for its maker. `random` gives fresh random bytes; the sample passes fixed ones. */
export async function seal(p: Puzzle, cut: number, maker: string, helper = "", random: (n: number) => Uint8Array = (n) => crypto.getRandomValues(new Uint8Array(n))): Promise<Sealed> {
  const key = bytesToHex(random(32)), iv = Uint8Array.from(random(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await aes(key, "encrypt"), text.encode(JSON.stringify({ title: p.title, by: p.by, rows: p.rows, clues: p.clues }))));
  const box = new Uint8Array(iv.length + ct.length);
  box.set(iv); box.set(ct, iv.length);
  const body: FileBody = { v: VERSION, maker: maker.toLowerCase(), front: { ...frontOf(p, cut), ...(helper ? { helper } : {}) }, box: to64(box) };
  return { bytes: text.encode(JSON.stringify(body)) as Uint8Array<ArrayBuffer>, key, grid: gridAddress(gridKey(p.rows.join(""), maker)) };
}

const isText = (x: unknown, max: number): x is string => typeof x === "string" && x.length > 0 && x.length <= max;
const isClues = (x: unknown): x is Record<string, string> => typeof x === "object" && x !== null && Object.entries(x).every(([k, v]) => /^\d{1,3}[AD]$/.test(k) && typeof v === "string" && v.length <= 300);

/** Reads a file somebody put up. Null for anything that is not a well-formed puzzle by `maker`. */
export function readFront(bytes: Uint8Array, maker: string): Front | null {
  try {
    if (bytes.length > MAX_FILE) return null;
    const b = JSON.parse(new TextDecoder().decode(bytes)) as Partial<FileBody>;
    const f = b.front as Partial<Front> | undefined;
    if (b.v !== VERSION || b.maker !== maker.toLowerCase() || typeof b.box !== "string" || !f) return null;
    if (!isText(f.title, 48) || !isText(f.by, 32) || !isClues(f.clues)) return null;
    if (!Array.isArray(f.shape) || !Array.isArray(f.free) || typeof f.cut !== "number" || !Number.isInteger(f.cut) || typeof f.width !== "number") return null;
    if (f.shape.length < 5 || f.shape.length > 15 || f.width < 5 || f.width > 15 || f.cut < 1 || f.cut >= f.shape.length || f.free.length !== f.cut) return null;
    if (!f.shape.every((r) => typeof r === "string" && r.length === f.width && /^[.#]+$/.test(r))) return null;
    if (!f.free.every((r, i) => typeof r === "string" && r.length === f.width && /^[A-Z#]+$/.test(r) && r.replace(/[A-Z]/g, ".") === f.shape![i])) return null;
    return { title: clean(f.title), by: clean(f.by), width: f.width, shape: f.shape, cut: f.cut, free: f.free, clues: f.clues, ...(isText(f.helper, 32) ? { helper: clean(f.helper) } : {}) };
  } catch { return null; }
}

/** Opens the whole puzzle with the key the contract gave. Null when the key or the file is wrong. */
export async function open(bytes: Uint8Array, key: Hex, front: Front): Promise<Puzzle | null> {
  try {
    const box = from64((JSON.parse(new TextDecoder().decode(bytes)) as FileBody).box);
    const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: box.slice(0, 12) }, await aes(key, "decrypt"), box.slice(12));
    const p = JSON.parse(new TextDecoder().decode(plain)) as Puzzle;
    return faultOf(p) === null && matches(front, { ...p, title: clean(p.title), by: clean(p.by) }) ? p : null;
  } catch { return null; }
}
