// The one typed file between the product and its contract: the calls, the views read into domain
// types, and the same rules for the fake.

import {
  LONGEST, MOST, NONE, PHASES, STATES, WHO, cut, left, rankOf,
  type Entry, type Giveaway, type Mine, type Offer, type Round,
} from "../domain/give.ts";
import { sha256, stringToHex } from "viem";
import { ChainError } from "./errors.ts";
import type { Ctx, Rules } from "./fake.ts";
import type { Call, Contract, Hex } from "./ports.ts";

/** What the Polkadot app hands over to show that this is a real person. The contract checks it. */
export interface Proof { expectedStatus: number; proof: Hex; expectedAlias: Hex; ringIndex: number; context: Hex; revision: number; message: Hex }
export const NO_PROOF: Proof = { expectedStatus: 0, proof: "0x", expectedAlias: NONE, ringIndex: 0, context: NONE, revision: 0, message: "0x" };

const n = BigInt;
export const giveCall = (o: Offer): Call => ({ fn: "give", args: [{ ...o, who: WHO.indexOf(o.who), closesAt: n(o.closesAt) }] });
export const joinCall = (id: number, round: number, box: Hex, proof: Proof = NO_PROOF): Call => ({ fn: "join", args: [n(id), n(round), box, proof] });
export const sealCall = (id: number, round: number): Call => ({ fn: "seal", args: [n(id), n(round)] });
export const drawCall = (id: number, round: number): Call => ({ fn: "draw", args: [n(id), n(round)] });
export const collectCall = (id: number, round: number): Call => ({ fn: "collect", args: [n(id), n(round)] });
export const passCall = (id: number, round: number): Call => ({ fn: "pass", args: [n(id), n(round)] });
export const moreCall = (id: number, round: number, extra: number): Call => ({ fn: "more", args: [n(id), n(round), extra] });
export const againCall = (id: number, count: number, closesAt: number): Call => ({ fn: "again", args: [n(id), count, n(closesAt)] });
export const stopCall = (id: number): Call => ({ fn: "stop", args: [n(id)] });
export const postCall = (id: number, round: number, codes: Hex): Call => ({ fn: "post", args: [n(id), n(round), codes] });

type Raw = Record<string, unknown>;
const low = (x: unknown) => String(x).toLowerCase();
const toGive = (r: Raw): Giveaway => ({ giver: low(r.giver), who: WHO[Number(r.who)]!, shape: Number(r.shape), color: Number(r.color), every: Number(r.every), count: Number(r.count), rounds: Number(r.rounds), from: String(r.from), what: String(r.what), place: String(r.place) });
const toRound = (r: Raw): Round => ({
  phase: PHASES[Number(r.phase)]!, count: Number(r.count), size: (r.size as unknown[]).map(Number) as Round["size"], passed: Number(r.passed), collected: Number(r.collected),
  closesAt: Number(r.closesAt), drawBlock: Number(r.drawBlock), drawnAt: Number(r.drawnAt), seed: low(r.seed) as Hex, codes: low(r.codes) as Hex,
});
const toMine = (r: Raw): Mine => ({ state: STATES[Number(r.state)]!, part: Number(r.part), index: Number(r.index), rank: Number(r.rank), got: r.got === true, first: r.first === true });
const toEntry = (r: Raw): Entry => ({ account: low(r.account), state: STATES[Number(r.state)]!, box: low(r.box) as Hex, key: low(r.key) as Hex });

/** A giveaway as one person sees it: its newest round, and the one before while that is being collected. */
export interface Seen { id: number; g: Giveaway; round: number; r: Round; m: Mine; before: { round: number; r: Round; m: Mine } | null }
const NOBODY = "0x0000000000000000000000000000000000000000";

export async function readSeen(c: Contract, id: number): Promise<Seen> {
  const me = c.me() ?? NOBODY;
  const g = toGive(await c.read<Raw>("giveaway", [n(id)]));
  const at = async (round: number) => {
    const [r, m] = await Promise.all([c.read<Raw>("roundOf", [n(id), n(round)]), c.read<Raw>("mineIn", [n(id), n(round), me])]);
    return { round, r: toRound(r), m: toMine(m) };
  };
  const [now, before] = await Promise.all([at(g.rounds), g.rounds > 1 ? at(g.rounds - 1) : null]);
  return { id, g, ...now, before };
}
const PAGE = 12;
/** The giveaways someone runs or has joined, newest first. */
export async function readAll(c: Contract): Promise<Seen[]> {
  const me = c.me();
  if (!me) return [];
  const ids = await c.read<readonly bigint[]>("giveawaysOf", [me, 0n, n(PAGE)]);
  return Promise.all(ids.map((id) => readSeen(c, Number(id))));
}
/** Everyone in a round, each with a place once it is drawn. */
export async function readLine(c: Contract, id: number, round: number, r: Round): Promise<(Entry & { rank: number })[]> {
  const out: (Entry & { rank: number })[] = [];
  for (const part of [0, 1, 2]) {
    for (let from = 0; from < r.size[part]!; from += 50) {
      const [list, ranks] = await c.read<[readonly Raw[], readonly number[]]>("people", [n(id), n(round), n(part), n(from), 50n]);
      out.push(...list.map((e, i) => ({ ...toEntry(e), rank: Number(ranks[i]) })));
    }
  }
  return out;
}

// ---------------------------------------------------------------- the fake

interface Kept { g: Giveaway; rounds: Round[]; line: Entry[][][]; keyOf: Map<string, Hex>; last: Map<string, number> }
export interface World { gives: Kept[]; mine: Map<string, number[]> }

const BLOCK = 2;
const blockAt = (t: number) => Math.floor(t / BLOCK);
/** A block's hash in the fake: the same every run. */
const hashOf = (block: number): Hex => sha256(stringToHex(`one each, block ${block}`));
/** In the fake, a person is their account's own proof. */
export const fakeProof = (who: string): Proof => ({ ...NO_PROOF, proof: "0x01", expectedAlias: sha256(stringToHex(`person ${who.toLowerCase()}`)) });

const fail = (name: string, ...args: unknown[]): never => { throw new ChainError({ code: "reverted", name, args }); };
const kept = (s: World, id: unknown): Kept => s.gives[Number(id) - 1] ?? fail("NoGiveaway");
const roundIn = (k: Kept, round: unknown): Round => k.rounds[Number(round) - 1] ?? fail("NoGiveaway");
const spot = (k: Kept, round: number, key: Hex | undefined): { part: number; index: number; e: Entry } | null => {
  if (key === undefined) return null;
  for (const [part, list] of (k.line[round - 1] ?? []).entries()) { const index = list.findIndex((e) => e.key === key); if (index >= 0) return { part, index, e: list[index]! }; }
  return null;
};
function missed(k: Kept, key: Hex, round: number): boolean {
  const last = k.last.get(key) ?? 0;
  if (last === 0 || last >= round) return false;
  const at = spot(k, last, key)!, r = k.rounds[last - 1]!;
  if (r.phase === "off") return at.part === 0;
  return r.phase === "drawn" && at.e.state === "in" && rankOf(r, at.part, at.index) > cut(r);
}
function start(k: Kept, count: number, closesAt: number, now: number): void {
  if (count === 0 || count > MOST) fail("BadCount");
  if (closesAt <= now || closesAt > now + LONGEST) fail("BadTime");
  k.rounds.push({ phase: "open", count, size: [0, 0, 0], passed: 0, collected: 0, closesAt, drawBlock: 0, drawnAt: 0, seed: NONE, codes: NONE });
  k.line.push([[], [], []]);
  k.g.rounds = k.rounds.length;
}
function drawn(k: Kept, r: Round, seed: Hex, ctx: Ctx): void {
  [r.phase, r.seed, r.drawnAt] = ["drawn", seed, ctx.now];
  if (k.g.every > 0) start(k, k.g.count, r.closesAt + (Math.floor((ctx.now - r.closesAt) / k.g.every) + 1) * k.g.every, ctx.now);
}
const yours = (s: World, id: unknown, ctx: Ctx): Kept => { const k = kept(s, id); if (k.g.giver !== ctx.me) ctx.fail("NotYours"); return k; };
function got(s: World, id: unknown, round: unknown, ctx: Ctx): { r: Round; e: Entry; rank: number } {
  const k = kept(s, id), r = roundIn(k, round);
  if (r.phase !== "drawn") ctx.fail("NotDrawn");
  const at = spot(k, Number(round), k.keyOf.get(ctx.me)) ?? ctx.fail("NotIn");
  if (at.e.account !== ctx.me) ctx.fail("NotIn");
  if (at.e.state !== "in") ctx.fail("AlreadyDone");
  const rank = rankOf(r, at.part, at.index);
  if (rank > cut(r)) ctx.fail("DidNotGet");
  return { r, e: at.e, rank };
}
const note = (s: World, who: string, id: number) => { s.mine.set(who, [...(s.mine.get(who) ?? []), id]); };
const raw = (r: Round): Raw => ({ ...r, phase: PHASES.indexOf(r.phase) });

export const rules: Rules<World> = {
  initial: () => ({ gives: [], mine: new Map() }),
  views: {
    giveaway: (s, [id]) => { const { g } = kept(s, id); return { ...g, who: WHO.indexOf(g.who) }; },
    roundOf: (s, [id, round]) => raw(roundIn(kept(s, id), round)),
    mineIn: (s, [id, round, who]) => {
      const k = kept(s, id), key = k.keyOf.get(low(who)), at = spot(k, Number(round), key), r = roundIn(k, round);
      const none = { state: 0, part: 0, index: 0, rank: 0, got: false, first: false };
      if (!at) return { ...none, first: key !== undefined && missed(k, key, Number(round)) };
      if (at.e.account !== low(who)) return none;
      const rank = r.phase === "drawn" ? rankOf(r, at.part, at.index) : 0;
      return { state: STATES.indexOf(at.e.state), part: at.part, index: at.index, rank, got: rank > 0 && rank <= cut(r), first: at.part === 0 };
    },
    people: (s, [id, round, part, from, most]) => {
      const k = kept(s, id), r = roundIn(k, round), list = k.line[Number(round) - 1]![Number(part)]!.slice(Number(from), Number(from) + Number(most));
      return [list.map((e) => ({ ...e, state: STATES.indexOf(e.state) })), list.map((_, i) => (r.phase === "drawn" ? rankOf(r, Number(part), Number(from) + i) : 0))];
    },
    giveawaysOf: (s, [who, skip, most]) => [...(s.mine.get(low(who)) ?? [])].reverse().slice(Number(skip), Number(skip) + Number(most)).map(BigInt),
  },
  calls: {
    give: (s, [offer], ctx) => {
      const o = offer as Raw;
      if (String(o.what) === "" || String(o.what).length > 60 || String(o.place).length > 120 || String(o.from).length > 40) ctx.fail("BadWords");
      if (Number(o.every) !== 0 && Number(o.every) < 3600) ctx.fail("BadTime");
      const k: Kept = { g: toGive({ ...o, giver: ctx.me, rounds: 0 }), rounds: [], line: [], keyOf: new Map(), last: new Map() };
      s.gives.push(k);
      note(s, ctx.me, s.gives.length);
      start(k, Number(o.count), Number(o.closesAt), ctx.now);
      ctx.emit("Given", { id: n(s.gives.length), giver: ctx.me });
    },
    again: (s, [id, count, closesAt], ctx) => {
      const k = yours(s, id, ctx), p = k.rounds.at(-1)!.phase;
      if (p !== "drawn" && p !== "off") ctx.fail("NotDrawn");
      k.g.count = Number(count);
      start(k, Number(count), Number(closesAt), ctx.now);
    },
    more: (s, [id, round, extra], ctx) => {
      const r = roundIn(yours(s, id, ctx), round);
      if (r.phase === "off") ctx.fail("NotOpen");
      if (Number(extra) === 0 || r.count + Number(extra) > MOST) ctx.fail("BadCount");
      r.count += Number(extra);
    },
    stop: (s, [id], ctx) => { const k = yours(s, id, ctx), r = k.rounds.at(-1)!; k.g.every = 0; if (r.phase === "open") r.phase = "off"; },
    post: (s, [id, round, codes], ctx) => { const r = roundIn(yours(s, id, ctx), round); if (r.phase !== "drawn") ctx.fail("NotDrawn"); r.codes = low(codes) as Hex; },
    join: (s, [id, round, box, proof], ctx) => {
      const k = kept(s, id), r = roundIn(k, round), at = Number(round);
      const key = k.g.who === "account" ? (`0x${ctx.me.slice(2).padStart(64, "0")}` as Hex) : (low((proof as Proof).expectedAlias) as Hex);
      if (k.g.who !== "account" && key === NONE) ctx.fail("NotAPerson");
      if (spot(k, at, key) || spot(k, at, k.keyOf.get(ctx.me))) ctx.fail("AlreadyIn");
      let part = 1;
      if (r.phase === "open") { if (ctx.now >= r.closesAt) ctx.fail("NotOpen"); if (missed(k, key, at)) part = 0; }
      else if (r.phase === "drawn") { if (left(r) === 0) ctx.fail("NoneLeft"); part = 2; }
      else ctx.fail("NotOpen");
      if (!k.keyOf.has(ctx.me) && ctx.me !== k.g.giver) note(s, ctx.me, Number(id));
      k.keyOf.set(ctx.me, key);
      k.last.set(key, Math.max(at, k.last.get(key) ?? 0));
      k.line[at - 1]![part]!.push({ account: ctx.me, state: "in", box: low(box) as Hex, key });
      r.size[part]!++;
      ctx.emit("Joined", { id: n(Number(id)), round: n(at), account: ctx.me, first: part === 0 });
    },
    collect: (s, [id, round], ctx) => { const { r, e, rank } = got(s, id, round, ctx); e.state = "collected"; r.collected++; ctx.emit("Collected", { id, round, account: ctx.me, rank }); },
    pass: (s, [id, round], ctx) => { const { r, e } = got(s, id, round, ctx); e.state = "passed"; r.passed++; },
    seal: (s, [id, round], ctx) => {
      const k = kept(s, id), r = roundIn(k, round);
      if (r.phase !== "open") ctx.fail("NotOpen");
      if (ctx.now < r.closesAt) ctx.fail("TooEarly", n(r.closesAt));
      if (r.size[0] + r.size[1] <= r.count) drawn(k, r, NONE, ctx);
      else [r.phase, r.drawBlock] = ["sealed", blockAt(ctx.now) + 2];
    },
    draw: (s, [id, round], ctx) => {
      const k = kept(s, id), r = roundIn(k, round);
      if (r.phase !== "sealed") ctx.fail("NotOpen");
      if (blockAt(ctx.now) <= r.drawBlock) ctx.fail("TooEarly", n(r.drawBlock));
      if (blockAt(ctx.now) > r.drawBlock + 256) r.drawBlock = blockAt(ctx.now) + 2;
      else drawn(k, r, hashOf(r.drawBlock), ctx);
    },
  },
};
