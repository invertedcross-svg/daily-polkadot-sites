// The puzzles on this phone: what is kept of each, and how one gets here. Used by the page and by the
// chat, so both fill the same grid. Every name in storage starts with the file's fingerprint, never
// the contract's number, because a new contract counts from 1 again.

import { readKey, type Listing } from "../chain/fifty.ts";
import type { Contract, Files, KV } from "../chain/ports.ts";
import { clean } from "../domain/clean.ts";
import { open, readFront } from "../domain/lock.ts";
import { boardOf, blank, loadMarks, type Board, type Marks } from "../domain/play.ts";
import { faultOf, matches, type Front, type Puzzle } from "../domain/puzzle.ts";

export interface Book {
  /** "here": it can be played. "gone": nobody keeps the file now. "odd": the file is not what its maker listed. */
  file: "looking" | "here" | "gone" | "unreachable" | "odd";
  front: Front | null;
  whole: Puzzle | null;
}
/** What is saved. `text` is the file itself, so anyone who has it can put it back. */
interface Kept { front: Front; whole: Puzzle | null; text: string }

const name = (l: Pick<Listing, "file">) => l.file.slice(2, 26);
export const bookKey = (l: Pick<Listing, "file">): string => `book:${name(l)}`;
export const marksKey = (l: Pick<Listing, "file">): string => `grid:${name(l)}`;
/** The listings last seen, so the shelf and opened puzzles are there before the network is. */
export const SEEN = "seen";

const LOOKING: Book = { file: "looking", front: null, whole: null };
export const looking = (): Book => LOOKING;

export async function keptText(kv: KV, l: Pick<Listing, "file">): Promise<string | null> {
  const k = await kv.get<Partial<Kept>>(bookKey(l));
  return typeof k?.text === "string" ? k.text : null;
}
/** Saves a puzzle its maker has just put up, whole, with its file. */
export const keepOwn = (kv: KV, file: Listing["file"], front: Front, whole: Puzzle, bytes: Uint8Array): Promise<void> =>
  kv.set(bookKey({ file }), { front, whole, text: new TextDecoder().decode(bytes) } satisfies Kept);

async function kept(kv: KV, l: Listing): Promise<Kept | null> {
  const k = await kv.get<Partial<Kept>>(bookKey(l));
  if (typeof k?.text !== "string") return null;
  const front = readFront(new TextEncoder().encode(k.text), l.maker);
  if (!front) return null;
  const whole = k.whole && faultOf(k.whole) === null && matches(front, { ...k.whole, title: clean(k.whole.title), by: clean(k.whole.by) }) ? k.whole : null;
  return { front, whole, text: k.text };
}

/**
 * Finds a puzzle: on this phone first, then by its fingerprint. `mine` says this account may have the
 * key, and then the rest is opened too. Never throws.
 */
export async function findBook(l: Listing, mine: boolean, d: { kv: KV; files: Files; contract: () => Promise<Contract> }): Promise<Book> {
  const have = await kept(d.kv, l);
  if (have?.whole || (have && !mine)) return { file: "here", front: have.front, whole: have.whole };
  let bytes: Uint8Array | null = have ? new TextEncoder().encode(have.text) : null;
  if (!bytes) {
    try { bytes = await d.files.get(l.file); } catch { return { file: "unreachable", front: null, whole: null }; }
    if (!bytes) return { file: "gone", front: null, whole: null };
  }
  const front = readFront(bytes, l.maker);
  if (!front || front.title !== l.title) return { file: "odd", front: null, whole: null };
  let whole: Puzzle | null = null;
  if (mine) {
    try {
      const contract = await d.contract(), me = contract.me();
      if (me) whole = await open(bytes, await readKey(contract, l.id, me), front);
      if (me && !whole) return { file: "odd", front, whole: null };
    } catch { /* the front is still good, and the next look tries again */ }
  }
  await d.kv.set(bookKey(l), { front, whole, text: new TextDecoder().decode(bytes) } satisfies Kept);
  return { file: "here", front, whole };
}

export const boardFor = (b: Book): Board | null => (b.front ? boardOf(b.front, b.whole) : null);
export async function readMarks(kv: KV, l: Listing, b: Board): Promise<Marks> {
  const x = await kv.get<unknown>(marksKey(l));
  return x === null ? blank(b) : loadMarks(b, x);
}
export const saveMarks = (kv: KV, l: Listing, m: Marks): Promise<void> => kv.set(marksKey(l), m);

export async function readSeen(kv: KV): Promise<Listing[]> {
  const x = await kv.get<unknown>(SEEN);
  if (!Array.isArray(x)) return [];
  return x.flatMap((l: Record<string, unknown>) => {
    try { return typeof l.id === "number" && typeof l.title === "string" && /^0x[0-9a-f]{64}$/.test(String(l.file)) ? [{ ...(l as unknown as Listing), price: BigInt(l.price as string), share: BigInt(l.share as string) }] : []; } catch { return []; }
  });
}
export const saveSeen = (kv: KV, list: readonly Listing[]): Promise<void> => kv.set(SEEN, list.slice(0, 60));

/** The makers this person asked to hear from. The chat reads it. */
export const FOLLOWING = "following";
export async function readFollowing(kv: KV): Promise<string[]> {
  const x = await kv.get<unknown>(FOLLOWING);
  return Array.isArray(x) ? x.filter((m): m is string => typeof m === "string" && /^0x[0-9a-f]{40}$/.test(m)) : [];
}
