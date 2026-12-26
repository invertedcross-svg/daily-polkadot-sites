// The one typed file between the product and its contract: the calls and the CASH each takes, the
// views decoded into domain types, and the same rules for the fake.

import { back, isFree, MAX_ASK, MAX_FIRST, MIN_ASK, next, type Person, type Post, type Standing } from "../domain/split.ts";
import { ChainError } from "./errors.ts";
import type { Ctx, Rules } from "./fake.ts";
import type { Call, Contract, Hex } from "./ports.ts";
import type { SignalCodec } from "./statements.ts";

// ---------------------------------------------------------------- calls

export interface Draft { title: string; by: string; what: string; bill: string; ask: bigint; first: number; file: Hex; key: Hex }
export const postCall = (d: Draft): Call => ({ fn: "post", args: [d] });
/** `most` is the share the person saw. The approval covers that much, and only the share is taken. */
export const joinCall = (p: Post, name: string): Call => ({ fn: "join", args: [p.id, name, next(p)], takes: next(p) });
export const collectCall = (ids: readonly number[]): Call => ({ fn: "collect", args: [ids] });
export const doubtCall = (id: number, doubts: boolean): Call => ({ fn: "doubt", args: [id, doubts] });
export const closeCall = (id: number): Call => ({ fn: "close", args: [id] });

// ---------------------------------------------------------------- views

type Raw = Record<string, unknown>;
const low = (x: unknown): string => String(x).toLowerCase();
const post = (id: number, r: Raw): Post => ({
  id, maker: low(r.maker), at: Number(r.at), first: Number(r.first), count: Number(r.count), doubts: Number(r.doubts), closed: Boolean(r.closed),
  ask: r.ask as bigint, file: low(r.file) as Hex, title: String(r.title), by: String(r.by), what: String(r.what), bill: String(r.bill),
});
const person = (r: Raw): Person => ({ who: low(r.who), name: String(r.name), at: Number(r.at), paid: r.paid as bigint });

export const readPost = async (c: Contract, id: number): Promise<Post> => post(id, (await c.read<[Raw, bigint, boolean]>("get", [id]))[0]);
/** Newest first. */
export async function readShelf(c: Contract, max = 30): Promise<Post[]> {
  const [ids, list] = await c.read<[number[], Raw[]]>("shelf", [0n, BigInt(max)]);
  return list.map((r, i) => post(Number(ids[i]), r));
}
/** Newest first. */
export const readPeople = async (c: Contract, id: number, max = 100): Promise<Person[]> => (await c.read<Raw[]>("people", [id, 0n, BigInt(max)])).map(person);
export async function readStanding(c: Contract, id: number, who: string): Promise<Standing> {
  const [s, some] = await c.read<[Raw, bigint]>("standing", [id, who]);
  return { joined: Boolean(s.joined), doubts: Boolean(s.doubts), paid: s.paid as bigint, taken: s.taken as bigint, back: some };
}
const ids = (fn: string) => async (c: Contract, who: string): Promise<number[]> => (await c.read<number[]>(fn, [who])).map(Number).reverse();
/** Newest first. */
export const joinedBy = ids("joinedBy");
export const madeBy = ids("madeBy");
/** The key to a post's file, or null for someone who may not have it. */
export async function readKey(c: Contract, id: number, who: string): Promise<Hex | null> {
  try { return low(await c.read<Hex>("keyOf", [id, who])) as Hex; } catch (e) {
    if (e instanceof ChainError && e.failure.code === "reverted" && e.failure.name === "NotIn") return null;
    throw e;
  }
}

// ---------------------------------------------------------------- the same rules for the fake

interface Kept extends Post { key: Hex; people: Person[]; stand: Record<string, Omit<Standing, "back">> }
export interface Room { posts: Kept[] }
const NONE = { joined: false, doubts: false, paid: 0n, taken: 0n };
const standing = (p: Kept, who: string) => p.stand[low(who)] ?? NONE;
const gone = (name: string): never => { throw new ChainError({ code: "reverted", name, args: [] }); };
const find = (s: Room, id: unknown, fail: (n: string) => never): Kept => s.posts[Number(id) - 1] ?? fail("NoSuchPost");
const text = (s: unknown, max: number, ctx: Ctx): string => { const n = new TextEncoder().encode(String(s)).length; return n === 0 || n > max ? ctx.fail("BadText") : String(s); };
/** Holds the money that is on its way back, as the contract does. */
export const CONTRACT = "0x00000000000000000000000000000000000d07c4";

export const rules: Rules<Room> = {
  initial: () => ({ posts: [] }),
  views: {
    postCount: (s) => BigInt(s.posts.length),
    get: (s, [id]) => { const p = find(s, id, gone); return [p, next(p), isFree(p)]; },
    shelf: (s, [skip, max]) => { const l = [...s.posts].reverse().slice(Number(skip), Number(skip) + Number(max)); return [l.map((p) => p.id), l]; },
    people: (s, [id, skip, max]) => [...find(s, id, gone).people].reverse().slice(Number(skip), Number(skip) + Number(max)),
    standing: (s, [id, who]) => { const p = find(s, id, gone), x = standing(p, String(who)); return [x, back(p, x)]; },
    joinedBy: (s, [who]) => s.posts.filter((p) => standing(p, String(who)).joined).sort((a, b) => a.people.find((x) => x.who === low(who))!.at - b.people.find((x) => x.who === low(who))!.at).map((p) => p.id),
    madeBy: (s, [who]) => s.posts.filter((p) => p.maker === low(who)).map((p) => p.id),
    keyOf: (s, [id, who]) => { const p = find(s, id, gone); return p.maker === low(who) || standing(p, String(who)).joined || isFree(p) ? p.key : gone("NotIn"); },
  },
  calls: {
    post: (s, [draft], ctx) => {
      const d = draft as Draft;
      const words = { title: text(d.title, 48, ctx), by: text(d.by, 24, ctx), what: text(d.what, 90, ctx), bill: text(d.bill, 200, ctx) };
      if (d.ask < MIN_ASK || d.ask > MAX_ASK || d.first < 1 || d.first > MAX_FIRST) ctx.fail("BadShare");
      if (BigInt(d.file) === 0n || BigInt(d.key) === 0n) ctx.fail("BadFile");
      const id = s.posts.length + 1;
      s.posts.push({ id, maker: ctx.me, at: ctx.now, first: d.first, count: 0, doubts: 0, closed: false, ask: d.ask, file: d.file, key: d.key, people: [], stand: {}, ...words });
      ctx.emit("Posted", { id, maker: ctx.me, cost: d.ask * BigInt(d.first) });
    },
    join: (s, [id, name, most], ctx) => {
      const p = find(s, id, ctx.fail);
      if (p.closed) ctx.fail("IsClosed");
      if (isFree(p)) ctx.fail("IsFree");
      if (p.maker === ctx.me) ctx.fail("YoursAlready");
      if (standing(p, ctx.me).joined) ctx.fail("AlreadyIn");
      const who = text(name, 24, ctx), paid = next(p);
      if (paid > (most as bigint)) ctx.fail("ShareMoved");
      ctx.pull(paid, "NoCash");
      p.count += 1;
      p.stand[ctx.me] = { joined: true, doubts: false, paid, taken: 0n };
      p.people.push({ who: ctx.me, name: who, at: ctx.now, paid });
      ctx.pay(p.count <= p.first ? p.maker : CONTRACT, paid);
      ctx.emit("Joined", { id: p.id, who: ctx.me, paid, count: p.count });
      if (isFree(p)) ctx.emit("Freed", { id: p.id });
    },
    collect: (s, [list], ctx) => {
      let total = 0n;
      if ((list as number[]).length > 40) ctx.fail("TooMany");
      for (const id of list as number[]) {
        const p = find(s, id, ctx.fail), x = p.stand[ctx.me];
        if (!x) continue;
        const some = back(p, x);
        x.taken += some;
        total += some;
      }
      if (total === 0n) ctx.fail("NothingBack");
      ctx.pay(CONTRACT, -total);
      ctx.pay(ctx.me, total);
      ctx.emit("Collected", { who: ctx.me, amount: total });
    },
    doubt: (s, [id, doubts], ctx) => {
      const p = find(s, id, ctx.fail), x = p.stand[ctx.me] ?? ctx.fail("NotIn");
      if (x.doubts === doubts) return;
      x.doubts = Boolean(doubts);
      p.doubts += doubts ? 1 : -1;
      ctx.emit("Doubted", { id: p.id, who: ctx.me, doubts });
    },
    close: (s, [id], ctx) => {
      const p = find(s, id, ctx.fail);
      if (p.maker !== ctx.me) ctx.fail("NotYours");
      if (p.closed) ctx.fail("IsClosed");
      p.closed = true;
      ctx.emit("Closed", { id: p.id });
    },
  },
};

// ---------------------------------------------------------------- live signals

/** "Something about this set changed: read it again." It says no more, so nobody can lie with it. */
export type Signal = { kind: "moved" };
export const roomOf = (id: number): string => `set-${id}`;
export const signals: SignalCodec<Signal> = {
  kind: (s) => s.kind,
  parse: (x) => (typeof x === "object" && x !== null && (x as Raw).kind === "moved" ? { kind: "moved" } : null),
};
