// The one typed file between the page, the chat and contracts/AnyRequests.sol: the calls with the CASH
// each takes, the views as plain objects, the same rules for the sample, and the live signals.

import * as night from "../domain/night.ts";
import type { Stop } from "../domain/night.ts";
import { ChainError } from "./errors.ts";
import type { Ctx, Rules } from "./fake.ts";
import type { Call, Contract } from "./ports.ts";
import type { SignalCodec } from "./statements.ts";

const ZERO = "0x0000000000000000000000000000000000000000";
const ALL = BigInt(night.MOST_PILES);

export interface Tonight {
  id: number; player: string; name: string; place: string;
  openedAt: number; closesAt: number; book: number; undone: number;
  /** Titles by song number. */
  songs: string[];
  /** Every song that had money on it, by pile number. */
  stops: Stop[];
}
/** One account's money on one song. */
export interface Held { pile: number; amount: bigint; against: boolean; returned: boolean }
export interface Backer { who: string; name: string; amount: bigint; against: boolean }

// ---------------------------------------------------------------- calls

export const addSongCall = (title: string): Call => ({ fn: "addSong", args: [title] });
/** `songs` is empty when the player's last list still holds. */
export const openCall = (name: string, place: string, closesAt: number, songs: readonly string[]): Call => ({ fn: "open", args: [name, place, closesAt, songs.join("\n")] });
export const startCall = (id: number, pile: number): Call => ({ fn: "start", args: [BigInt(id), BigInt(pile)] });
export const closeCall = (id: number): Call => ({ fn: "close", args: [BigInt(id)] });
export const takeOffCall = (id: number, pile: number): Call => ({ fn: "takeOff", args: [BigInt(id), BigInt(pile)] });
export const notPlayedCall = (id: number, pile: number): Call => ({ fn: "notPlayed", args: [BigInt(id), BigInt(pile)] });
export const settleCall = (id: number, played: readonly number[], unplayed: readonly number[]): Call => ({ fn: "settle", args: [BigInt(id), [...played], [...unplayed]] });
export const withdrawCall = (): Call => ({ fn: "withdraw", args: [] });

export const backCall = (c: Contract, id: number, song: number, amount: bigint, name: string): Call => ({
  fn: "back", args: [BigInt(id), song, amount, name], takes: amount,
  // The approval goes first, so the dry run can't check these: ask the contract directly.
  precheck: async () => {
    const no = (why: string): never => { throw new ChainError({ code: "reverted", name: why, args: [] }); };
    const me = c.me() ?? ZERO;
    const [n, out] = await Promise.all([readTonight(c, id), c.read<boolean>("out", [BigInt(id), me])]);
    if (c.now() >= n.closesAt) no("NightOver");
    if (n.player === me) no("OwnNight");
    if (out) no("OutTonight");
    if (song >= n.songs.length) no("NoSong");
    const waiting = n.stops.find((s) => s.song === song && s.state === "waiting");
    if (waiting ? waiting.guests >= night.MOST_GUESTS && !(await readHeld(c, id, me)).some((h) => h.pile === waiting.pile) : n.stops.length >= night.MOST_PILES) no("Full");
  },
});

// ---------------------------------------------------------------- views

interface NightRaw { id: bigint; player: string; name: string; place: string; openedAt: number; closesAt: number; book: number; undone: number; piles: number }
interface PileRaw { song: number; state: number; guests: number; sent: number; at: number; startedAt: number; total: bigint; against: bigint }
interface PledgeRaw { who: string; amount: bigint; against: boolean; returned: boolean; name: string }

/** A list only grows, and a night keeps the list it opened with, so a song's title never changes. */
const lists = new WeakMap<Contract, Map<number, string[]>>();
async function titles(c: Contract, book: number, atLeast: number): Promise<string[]> {
  const known = lists.get(c) ?? new Map<number, string[]>();
  lists.set(c, known);
  const have = known.get(book);
  if (have && have.length > atLeast) return have;
  const fresh = (await c.read<string>("songs", [BigInt(book)])).split("\n");
  known.set(book, fresh);
  return fresh;
}
/** Forget the lists, after a song was added. */
export const forgetSongs = (c: Contract) => { lists.delete(c); };

export async function readTonight(c: Contract, id: number): Promise<Tonight> {
  const [n, piles] = await Promise.all([c.read<NightRaw>("night", [BigInt(id)]), c.read<readonly PileRaw[]>("piles", [BigInt(id), 0n, ALL])]);
  const stops: Stop[] = piles.map((p, pile) => ({ ...p, pile, state: night.PILE_STATES[p.state] ?? "waiting" }));
  const songs = await titles(c, n.book, Math.max(-1, ...stops.map((s) => s.song)));
  return { id, player: n.player.toLowerCase(), name: n.name, place: n.place, openedAt: n.openedAt, closesAt: n.closesAt, book: n.book, undone: n.undone, songs, stops };
}

export async function readHeld(c: Contract, id: number, who: string): Promise<Held[]> {
  const list = await c.read<readonly PledgeRaw[]>("held", [BigInt(id), who, 0n, ALL]);
  return list.map(({ amount, against, returned }, pile) => ({ pile, amount, against, returned })).filter((h) => h.amount > 0n);
}

export async function readBackers(c: Contract, id: number, pile: number): Promise<Backer[]> {
  const list = await c.read<readonly PledgeRaw[]>("pledges", [BigInt(id), BigInt(pile), 0n, BigInt(night.MOST_GUESTS)]);
  return list.filter((g) => g.amount > 0n).map((g) => ({ who: g.who.toLowerCase(), name: g.name, amount: g.amount, against: g.against }));
}

const ids = async (c: Contract, fn: string, who: string, max: number) => (await c.read<readonly bigint[]>(fn, [who, 0n, BigInt(max)])).map(Number);
/** The nights this player opened, newest first. */
export const nightsOf = (c: Contract, player: string, max = 5) => ids(c, "nightsOf", player, max);
/** The nights this account put money down in, newest first. */
export const backedIn = (c: Contract, who: string, max = 5) => ids(c, "backedIn", who, max);

/** The player's saved list, or an empty one. */
export async function readBook(c: Contract, player: string): Promise<string[]> {
  const book = Number(await c.read<bigint>("bookOf", [player]));
  return book === 0 ? [] : (await c.read<string>("songs", [BigInt(book)])).split("\n");
}
export const readOwed = (c: Contract, who: string) => c.read<bigint>("owed", [who]);

// ---------------------------------------------------------------- the same contract for the sample

export type Bar = night.Bar;
const low = (x: unknown) => String(x).toLowerCase();
const num = (x: unknown) => Number(x);

/** Runs one rule: its refusal becomes the contract's error, and the money it lets go is paid. */
const rule = (ctx: Ctx, f: () => night.Paid[] | void) => {
  let paid: night.Paid[] | void;
  try { paid = f(); } catch (e) { if (e instanceof night.Refused) ctx.fail(e.why); throw e; }
  for (const p of paid ?? []) ctx.pay(p.to, p.amount);
};
const nightAt = (s: Bar, id: unknown) => {
  const n = s.nights[num(id) - 1];
  if (!n) throw new ChainError({ code: "reverted", name: "NoNight", args: [] });
  return n;
};
const raw = (g: night.Pledge | undefined): PledgeRaw => (g ? { ...g } : { who: ZERO, amount: 0n, against: false, returned: false, name: "" });
const newest = (all: number[], skip: unknown, max: unknown) => all.reverse().slice(num(skip), num(skip) + num(max)).map(BigInt);
const idsWhere = (s: Bar, f: (n: night.Night) => boolean) => s.nights.flatMap((n, i) => (f(n) ? [i + 1] : []));

export const rules: Rules<Bar> = {
  initial: night.emptyBar,
  views: {
    nightCount: (s) => BigInt(s.nights.length),
    night: (s, [id]): NightRaw => {
      const n = nightAt(s, id);
      return { id: BigInt(num(id)), player: n.player, name: n.name, place: n.place, openedAt: n.openedAt, closesAt: n.closesAt, book: n.book, undone: n.undone, piles: n.piles.length };
    },
    piles: (s, [id, from, max]): PileRaw[] => nightAt(s, id).piles.slice(num(from), num(from) + num(max)).map((p) => ({
      song: p.song, state: night.PILE_STATES.indexOf(p.state), guests: p.pledges.length, sent: p.sent, at: p.at, startedAt: p.startedAt, total: p.total, against: p.against,
    })),
    pledges: (s, [id, pile, from, max]) => (nightAt(s, id).piles[num(pile)]?.pledges ?? []).slice(num(from), num(from) + num(max)).map(raw),
    held: (s, [id, who, from, max]) => nightAt(s, id).piles.slice(num(from), num(from) + num(max)).map((p) => raw(p.pledges.find((g) => g.who === low(who)))),
    songs: (s, [book]) => (s.books[num(book) - 1] ?? []).join("\n"),
    bookOf: (s, [who]) => BigInt(s.bookOf.get(low(who)) ?? 0),
    out: (s, [id, who]) => nightAt(s, id).out.includes(low(who)),
    owed: () => 0n,
    nightsOf: (s, [who, skip, max]) => newest(idsWhere(s, (n) => n.player === low(who)), skip, max),
    backedIn: (s, [who, skip, max]) => newest(idsWhere(s, (n) => n.piles.some((p) => p.pledges.some((g) => g.who === low(who)))), skip, max),
  },
  calls: {
    addSong: (s, [t], c) => rule(c, () => night.addSong(s, c.me, String(t))),
    open: (s, [name, place, closesAt, titles], c) => rule(c, () => { night.open(s, c.me, c.now, String(name), String(place), num(closesAt), String(titles)); }),
    back: (s, [id, song, amount, name], c) => {
      rule(c, () => night.back(s, c.me, c.now, num(id), num(song), amount as bigint, String(name)));
      c.pull(amount as bigint, "NoCash");
    },
    takeOff: (s, [id, pile], c) => rule(c, () => night.takeOff(s, c.me, c.now, num(id), num(pile))),
    start: (s, [id, pile], c) => rule(c, () => night.start(s, c.me, c.now, num(id), num(pile))),
    close: (s, [id], c) => rule(c, () => night.close(s, c.me, c.now, num(id))),
    notPlayed: (s, [id, pile], c) => rule(c, () => night.notPlayed(s, c.me, c.now, num(id), num(pile))),
    settle: (s, [id, a, b], c) => rule(c, () => night.settle(s, c.now, num(id), (a as unknown[]).map(num), (b as unknown[]).map(num))),
    withdraw: (_s, _a, c) => { c.fail("NothingOwed"); },
  },
};

// ---------------------------------------------------------------- live signals

/**
 * What phones in the bar tell each other. Anyone can send anything, so none of it moves money.
 * - now: what the player is playing, also when nobody paid for it. Believed only from the player's account.
 * - ask: a song asked for with no money on it. It shows on the player's phone and nowhere else.
 * - moved: something changed in the contract, read it again.
 */
export type Signal =
  | { kind: "now"; title: string }
  | { kind: "ask"; title: string; name: string }
  | { kind: "moved" };
export const roomOf = (id: number) => `night-${id}`;

const text = (x: unknown, max: number): x is string => typeof x === "string" && new TextEncoder().encode(x).length <= max && !/[\u0000-\u001f\u007f]/.test(x);
export const signals: SignalCodec<Signal> = {
  kind: (s) => s.kind,
  parse: (x) => {
    if (typeof x !== "object" || x === null) return null;
    const { kind, title, name } = x as Record<string, unknown>;
    if (kind === "moved") return { kind };
    if (kind === "now" && text(title, night.TITLE_BYTES)) return { kind, title };
    if (kind === "ask" && text(title, night.TITLE_BYTES) && title.trim() !== "" && text(name, 24)) return { kind, title, name };
    return null;
  },
};
