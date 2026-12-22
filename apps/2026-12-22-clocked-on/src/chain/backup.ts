// "Back me up" between two phones. She and one coworker share a secret that travels once, in a link.
// It names their room and seals what they say in it, so the store cannot tell who asks whom.
// The same words fit in a link, for a phone the store cannot reach.

import { aesGcmDecryptPacked, aesGcmEncryptPacked } from "@parity/product-sdk-crypto";
import { bytesToHex, bytesToString, concat, hexToBytes, keccak256, stringToBytes, type Hex } from "viem";
import { fitName } from "../domain/seal.ts";
import type { Yes } from "../domain/shifts.ts";
import type { SignalCodec } from "./statements.ts";

/** 16 secret bytes as hex, and the coworker's name once he has said yes. */
export interface Pair { secret: string; name: string | null }
/** What she asks: did I work through this lunch? */
export interface Ask { who: string; index: number; print: string; at: number; name: string }
/** What he answers. */
export interface Answer { index: number; yes: Yes }

/** What the store sees: one of two kinds, and sealed bytes. */
export interface Signal { kind: "ask" | "yes"; box: string }
export const signals: SignalCodec<Signal> = {
  kind: (s) => s.kind,
  parse: (x) => {
    const { kind, box } = (typeof x === "object" && x !== null ? x : {}) as Partial<Signal>;
    return (kind === "ask" || kind === "yes") && typeof box === "string" && /^[\w-]{38,440}$/.test(box) ? { kind, box } : null;
  },
};

const from = (what: string, secret: string) => keccak256(concat([stringToBytes(`clocked-on/${what}/1`), hexToBytes(`0x${secret}`)]));
export const roomOf = (p: Pair): string => from("room", p.secret).slice(2, 34);

export const toBase64 = (b: Uint8Array): string => btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
export const fromBase64 = (s: string): Uint8Array => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

const isHex = (x: unknown, bytes: number): x is Hex => typeof x === "string" && new RegExp(`^0x[0-9a-f]{${bytes * 2}}$`).test(x);
const isPlace = (x: unknown): x is number => typeof x === "number" && Number.isSafeInteger(x) && x >= 0 && x < 2 ** 32;
const isName = (x: unknown): x is string => typeof x === "string" && x !== "" && fitName(x) === x;

const packAsk = (a: Ask) => [a.who, a.index, a.print, a.at, a.name];
function readAsk(x: unknown): Ask | null {
  if (!Array.isArray(x)) return null;
  const [who, index, print, at, name] = x as unknown[];
  return isHex(who, 20) && isPlace(index) && isHex(print, 32) && isPlace(at) && isName(name) ? { who, index, print, at, name } : null;
}
const packAnswer = (a: Answer) => [a.index, a.yes.name, a.yes.key, a.yes.sig, ...(a.yes.account ? [1] : [])];
function readAnswer(x: unknown): Answer | null {
  if (!Array.isArray(x)) return null;
  const [index, name, key, sig, account] = x as unknown[];
  return isPlace(index) && isName(name) && isHex(key, 32) && isHex(sig, 64) ? { index, yes: { name, key, sig, ...(account === 1 ? { account: true as const } : {}) } } : null;
}

const json = (b: Uint8Array): unknown => { try { return JSON.parse(bytesToString(b)); } catch { return null; } };
const box = (p: Pair, words: unknown) => toBase64(aesGcmEncryptPacked(stringToBytes(JSON.stringify(words)), hexToBytes(from("box", p.secret))));
const unbox = (p: Pair, sealed: string): unknown => { try { return json(aesGcmDecryptPacked(fromBase64(sealed), hexToBytes(from("box", p.secret)))); } catch { return null; } };

export const askSignal = (p: Pair, a: Ask): Signal => ({ kind: "ask", box: box(p, packAsk(a)) });
export const answerSignal = (p: Pair, a: Answer): Signal => ({ kind: "yes", box: box(p, packAnswer(a)) });
export const askIn = (p: Pair, s: Signal): Ask | null => (s.kind === "ask" ? readAsk(unbox(p, s.box)) : null);
export const answerIn = (p: Pair, s: Signal): Answer | null => (s.kind === "yes" ? readAnswer(unbox(p, s.box)) : null);

/** "#ask=" carries the shared secret and the question, "#yes=" the answer. */
export const askHash = (p: Pair, a: Ask): string => `#ask=${toBase64(stringToBytes(JSON.stringify([p.secret, ...packAsk(a)])))}`;
export const yesHash = (a: Answer): string => `#yes=${toBase64(stringToBytes(JSON.stringify(packAnswer(a))))}`;

const inside = (hash: string, name: string): unknown => { try { return hash.startsWith(`#${name}=`) ? json(fromBase64(hash.slice(name.length + 2))) : null; } catch { return null; } };
export function readAskHash(hash: string): { pair: Pair; ask: Ask } | null {
  const x = inside(hash, "ask");
  const ask = Array.isArray(x) ? readAsk(x.slice(1)) : null;
  const secret = Array.isArray(x) ? (x[0] as unknown) : null;
  return ask && typeof secret === "string" && /^[0-9a-f]{32}$/.test(secret) ? { ask, pair: { secret, name: null } } : null;
}
export const readYesHash = (hash: string): Answer | null => readAnswer(inside(hash, "yes"));

export const newPair = (): Pair => ({ secret: bytesToHex(crypto.getRandomValues(new Uint8Array(16))).slice(2), name: null });
