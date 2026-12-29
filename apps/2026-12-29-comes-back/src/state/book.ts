// What this phone remembers: the links it made and opened, who settles arguments, and for whom its
// owner does. The contract knows none of it. The page and the chat worker share one copy.

import type { Hex, KV } from "../chain/ports.ts";
import { NOBODY } from "../domain/deposit.ts";
import { isYesTo, keyFor, readLend, readYes, termsOf, type Invite, type Offer, type Yes } from "../domain/link.ts";

export interface Kept { hash: string; at: number }
export interface Judge { name: string; secret: Hex; /** Null until they say yes. */ address: string | null }
export interface Asker { from: string; name: string; secret: Hex }
export interface Book {
  /** What the owner is called in links. */
  me: string;
  /** By the fingerprint of the sentence. */
  links: Record<string, Kept>;
  judges: Judge[];
  /** Lenders this phone's owner settles for, by address. */
  askers: Record<string, Asker>;
}
export const emptyBook = (): Book => ({ me: "", links: {}, judges: [], askers: {} });
export const BOOK = "book";

const record = <T>(x: unknown, ok: (v: T) => boolean): Record<string, T> => Object.fromEntries(Object.entries((x ?? {}) as Record<string, T>).filter(([, v]) => ok(v)));
/** Read back with anything malformed left out. */
export function toBook(x: unknown): Book {
  const b = (typeof x === "object" && x !== null ? x : {}) as Partial<Book>;
  return {
    me: typeof b.me === "string" ? b.me : "",
    links: record<Kept>(b.links, (k) => typeof k?.hash === "string" && typeof k.at === "number"),
    judges: Array.isArray(b.judges) ? b.judges.filter((j) => typeof j?.name === "string" && /^0x[0-9a-f]{64}$/.test(j.secret) && (j.address === null || typeof j.address === "string")) : [],
    askers: record<Asker>(b.askers, (a) => typeof a?.from === "string" && /^0x[0-9a-f]{64}$/.test(a.secret)),
  };
}

export interface Known { offer: Offer; key: Hex; hash: string; at: number }
/** The sentence behind a loan, when this phone has its link. */
export function known(b: Book, terms: string): Known | null {
  const k = b.links[terms];
  const r = k ? readLend(k.hash) : null;
  return k && r && r !== "bad" ? { ...r, ...k } : null;
}
export const keep = (b: Book, hash: string, at: number): Book => {
  const r = readLend(hash);
  if (!r || r === "bad") return b;
  const terms = termsOf(r.offer);
  return b.links[terms] ? b : { ...b, links: { ...b.links, [terms]: { hash, at } } };
};
export const forget = (b: Book, terms: string): Book => ({ ...b, links: Object.fromEntries(Object.entries(b.links).filter(([t]) => t !== terms)) });
/** The key to a loan's claim: from its link, or worked out by the person who settles it. */
export const keyOf = (b: Book, loan: { terms: string; lender: string }): Hex | null => {
  const asker = b.askers[loan.lender];
  return known(b, loan.terms)?.key ?? (asker ? keyFor(asker.secret, loan.terms as Hex) : null);
};

export const addJudge = (b: Book, name: string, secret: Hex): Book => ({ ...b, judges: [...b.judges.filter((j) => j.name !== name), { name, secret, address: null }] });
/** The yes of someone who was asked, from a signal or a link. The same book when it answers nothing here. */
export function hearYes(b: Book, y: Yes): Book {
  const i = b.judges.findIndex((j) => isYesTo(j.secret, y));
  return i < 0 || b.judges[i]!.address === y.address ? b : { ...b, judges: b.judges.map((j, n) => (n === i ? { ...j, address: y.address } : j)) };
}
export const addAsker = (b: Book, i: Invite): Book => ({ ...b, askers: { ...b.askers, [i.lender]: { from: i.from, name: i.name, secret: i.secret } } });
export const yesFrom = (hash: string): Yes | null => { const y = readYes(hash); return y === "bad" ? null : y; };

/** The name of the person behind an address, as far as this phone knows. */
export function nameOf(b: Book, address: string): string | null {
  if (address === NOBODY) return null;
  return b.judges.find((j) => j.address === address)?.name ?? b.askers[address]?.from ?? null;
}

/** Reads the book, changes it, and saves it. One at a time, so the page never writes over itself. */
export function openBook(kv: KV) {
  let line: Promise<unknown> = Promise.resolve();
  const read = async () => toBook(await kv.get(BOOK).catch(() => null));
  return {
    read,
    change(f: (b: Book) => Book): Promise<Book> {
      const next = line.then(async () => { const was = await read(); const now = f(was); if (now !== was) await kv.set(BOOK, now); return now; });
      line = next.catch(() => undefined);
      return next;
    },
    watch: (on: (b: Book) => void) => kv.watch(BOOK, (x) => on(toBook(x))),
  };
}
export type BookKeeper = ReturnType<typeof openBook>;
