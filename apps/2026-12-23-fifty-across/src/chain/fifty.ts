// The contract's calls and views in the product's own types, and its rules again for the fake.

import { ADDRESS } from "./contract.ts";
import { ChainError } from "./errors.ts";
import type { Rules } from "./fake.ts";
import type { Call, Contract, Hex } from "./ports.ts";
import { clean } from "../domain/clean.ts";
import { signerOf, toSign, type Signature } from "../domain/lock.ts";

export const MIN_PRICE = 10_000n;
export const MAX_PRICE = 20_000_000n;
export const MAX_TITLE = 48;
export const MAX_NAME = 32;
const ZERO: Hex = `0x${"0".repeat(40)}`;

/** A puzzle as the contract keeps it. */
export interface Listing {
  id: number;
  maker: Hex;
  title: string;
  by: string;
  price: bigint;
  helper: Hex | null;
  share: bigint;
  shelved: boolean;
  sold: number;
  finished: number;
  published: number;
  file: Hex;
  grid: Hex;
}
export interface Finisher { who: Hex; name: string; opened: number; finished: number; shown: number }
export interface Draft { title: string; by: string; file: Hex; lockKey: Hex; grid: Hex; price: bigint; helper: Hex | null; share: bigint }

// ---------------------------------------------------------------- calls

export const publishCall = (d: Draft): Call => ({ fn: "publish", args: [{ ...d, helper: d.helper ?? ZERO }] });
export const buyCall = (contract: () => Promise<Contract>, l: Pick<Listing, "id" | "price">): Call => ({
  fn: "buy", args: [BigInt(l.id)], takes: l.price,
  // An approval goes first, so the call itself cannot be tried. These are the contract's own checks.
  precheck: async () => {
    const c = await contract(), now = await readListing(c, l.id), me = c.me();
    if (now.shelved) throw reverted("OffTheShelf");
    if (me && (me === now.maker || me === now.helper || (await openedAt(c, l.id, me)) > 0)) throw reverted("YoursAlready");
  },
});
export const signCall = (id: number, name: string, shown: number, s: Signature): Call => ({ fn: "sign", args: [BigInt(id), name, Math.min(65_535, shown), s.v, s.r, s.s] });
export const shelveCall = (id: number, shelved: boolean): Call => ({ fn: "shelve", args: [BigInt(id), shelved] });
const reverted = (name: string) => new ChainError({ code: "reverted", name, args: [] });

// ---------------------------------------------------------------- views

interface Raw { maker: Hex; price: bigint; shelved: boolean; helper: Hex; share: bigint; grid: Hex; sold: number; finished: number; published: bigint; file: Hex; title: string; by: string }
const low = (h: Hex): Hex => h.toLowerCase() as Hex;
const listing = (id: number, r: Raw): Listing => ({
  id, maker: low(r.maker), title: clean(r.title), by: clean(r.by), price: BigInt(r.price), helper: low(r.helper) === ZERO ? null : low(r.helper), share: BigInt(r.share),
  shelved: r.shelved, sold: Number(r.sold), finished: Number(r.finished), published: Number(r.published), file: low(r.file), grid: low(r.grid),
});

/** The newest puzzles, off the shelf or not, newest first. */
export async function readNewest(c: Contract, skip = 0, max = 30): Promise<Listing[]> {
  const [ids, found] = await c.read<readonly [readonly bigint[], readonly Raw[]]>("newest", [BigInt(skip), BigInt(max)]);
  return found.map((r, i) => listing(Number(ids[i]), r));
}
export const readListing = async (c: Contract, id: number): Promise<Listing> => listing(id, await c.read<Raw>("puzzle", [BigInt(id)]));
export async function readShelf(c: Contract, who: string): Promise<{ opened: number[]; made: number[] }> {
  const [opened, made] = await c.read<readonly [readonly bigint[], readonly bigint[]]>("shelfOf", [who]);
  return { opened: opened.map(Number), made: made.map(Number) };
}
export const openedAt = async (c: Contract, id: number, who: string): Promise<number> => Number(await c.read<bigint>("openedAt", [BigInt(id), who]));
export const readSigned = (c: Contract, id: number, who: string): Promise<boolean> => c.read<boolean>("signed", [BigInt(id), who]);
export const readKey = (c: Contract, id: number, who: string): Promise<Hex> => c.read<Hex>("keyOf", [BigInt(id), who]);
export async function readFinishers(c: Contract, id: number, from = 0, max = 60): Promise<Finisher[]> {
  const list = await c.read<readonly { who: Hex; name: string; opened: bigint; finished: bigint; shown: number }[]>("finishers", [BigInt(id), BigInt(from), BigInt(max)]);
  return list.map((f) => ({ who: low(f.who), name: clean(f.name), opened: Number(f.opened), finished: Number(f.finished), shown: Number(f.shown) }));
}

// ---------------------------------------------------------------- the same rules, in memory

export interface FiftyState {
  puzzles: Raw[];
  keys: Hex[];
  /** "<id> <who>" to when. */
  opened: Map<string, bigint>;
  signed: Set<string>;
  lists: { who: Hex; opened: bigint; finished: bigint; shown: number; name: string }[][];
  openedBy: Map<string, bigint[]>;
  madeBy: Map<string, bigint[]>;
}
const bytes = (s: string) => new TextEncoder().encode(s).length;
const fits = (s: string, max: number) => bytes(s) > 0 && bytes(s) <= max;
const at = (id: unknown, who: unknown) => `${String(id)} ${String(who).toLowerCase()}`;
const push = (m: Map<string, bigint[]>, k: string, id: bigint) => m.set(k, [...(m.get(k) ?? []), id]);
const get = (s: FiftyState, id: unknown): Raw => { const p = s.puzzles[Number(id) - 1]; if (!p) throw reverted("NoSuchPuzzle"); return p; };

export const rules: Rules<FiftyState> = {
  initial: () => ({ puzzles: [], keys: [], opened: new Map(), signed: new Set(), lists: [], openedBy: new Map(), madeBy: new Map() }),
  views: {
    puzzleCount: (s) => BigInt(s.puzzles.length),
    puzzle: (s, [id]) => get(s, id),
    newest: (s, [skip, max]) => {
      const left = Math.max(0, s.puzzles.length - Number(skip)), n = Math.min(left, Number(max));
      const ids = Array.from({ length: n }, (_, i) => BigInt(left - i));
      return [ids, ids.map((i) => s.puzzles[Number(i) - 1])];
    },
    openedAt: (s, [id, who]) => s.opened.get(at(id, who)) ?? 0n,
    signed: (s, [id, who]) => s.signed.has(at(id, who)),
    keyOf: (s, [id, who]) => {
      const p = get(s, id), w = String(who).toLowerCase();
      if (!s.opened.get(at(id, w)) && w !== low(p.maker) && w !== low(p.helper)) throw reverted("NotOpened");
      return s.keys[Number(id) - 1];
    },
    finishers: (s, [id, from, max]) => (s.lists[Number(id) - 1] ?? []).slice(Number(from), Number(from) + Number(max)),
    shelfOf: (s, [who]) => { const w = String(who).toLowerCase(); return [s.openedBy.get(w) ?? [], s.madeBy.get(w) ?? []]; },
  },
  calls: {
    publish: (s, [draft], ctx) => {
      const d = draft as Omit<Draft, "helper"> & { helper: Hex };
      if (!fits(d.title, MAX_TITLE) || !fits(d.by, MAX_NAME)) ctx.fail("BadTitle");
      if (d.price < MIN_PRICE || d.price > MAX_PRICE) ctx.fail("BadPrice");
      const none = low(d.helper) === ZERO;
      if (none ? d.share !== 0n : d.share === 0n || d.share >= d.price || low(d.helper) === ctx.me) ctx.fail("BadShare");
      s.puzzles.push({ maker: ctx.me as Hex, price: d.price, shelved: false, helper: d.helper, share: d.share, grid: d.grid, sold: 0, finished: 0, published: BigInt(ctx.now), file: d.file, title: d.title, by: d.by });
      s.keys.push(d.lockKey);
      s.lists.push([]);
      const id = BigInt(s.puzzles.length);
      push(s.madeBy, ctx.me, id);
      ctx.emit("Published", { id, maker: ctx.me, title: d.title, price: d.price });
    },
    buy: (s, [id], ctx) => {
      const p = get(s, id);
      if (p.shelved) ctx.fail("OffTheShelf");
      if (s.opened.has(at(id, ctx.me)) || ctx.me === low(p.maker) || ctx.me === low(p.helper)) ctx.fail("YoursAlready");
      ctx.pull(p.price, "NoCash");
      ctx.pay(p.maker, p.price - p.share);
      if (p.share > 0n) ctx.pay(p.helper, p.share);
      s.opened.set(at(id, ctx.me), BigInt(ctx.now));
      push(s.openedBy, ctx.me, id as bigint);
      p.sold++;
      ctx.emit("Opened", { id, who: ctx.me, price: p.price });
    },
    sign: (s, [id, name, shown, v, r, sig], ctx) => {
      const p = get(s, id), opened = s.opened.get(at(id, ctx.me));
      if (!opened) ctx.fail("NotOpened");
      if (s.signed.has(at(id, ctx.me))) ctx.fail("SignedAlready");
      if (!fits(String(name), MAX_NAME)) ctx.fail("BadName");
      if (signerOf(toSign(ADDRESS, id as bigint, ctx.me as Hex), { v: Number(v), r: r as Hex, s: sig as Hex }) !== low(p.grid)) ctx.fail("GridNotFinished");
      s.signed.add(at(id, ctx.me));
      p.finished++;
      s.lists[Number(id) - 1]!.push({ who: ctx.me as Hex, opened: opened!, finished: BigInt(ctx.now), shown: Number(shown), name: String(name) });
      ctx.emit("Signed", { id, who: ctx.me, name, place: BigInt(p.finished) });
    },
    shelve: (s, [id, shelved], ctx) => {
      const p = get(s, id);
      if (low(p.maker) !== ctx.me) ctx.fail("NotYours");
      p.shelved = shelved === true;
      ctx.emit("Shelved", { id, shelved });
    },
  },
};
