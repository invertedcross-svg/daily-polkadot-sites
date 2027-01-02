// One thing as the chat knows it now: what the contract says, what the clock has opened, and what
// this person has to do with it. Reads only. The words are in script.ts.

import { readFull, readSelling, readWanting, type Full } from "../chain/bestoffer.ts";
import type { Clock } from "../chain/clock.ts";
import { ChainError } from "../chain/errors.ts";
import { timeout } from "../chain/host.ts";
import type { Call, Contract } from "../chain/ports.ts";
import { ANSWER, WAIT, asking, bestOf, fits, moves, nextBest, tenth, type Move, type Seen } from "../domain/lot.ts";
import { THING_MAX, tidy, type Poster } from "../domain/poster.ts";
import { NAME_MAX } from "../domain/seal.ts";
import { World } from "../state/world.ts";

/** A clock that remembers which numbers it has heard, so the chat never calls a half-opened list complete. */
export interface Ear extends Clock { heard(opensAt: number): boolean }
export function listen(clock: Clock): Ear {
  const have = new Set<number>();
  return {
    key: clock.key,
    round: (t) => clock.round(t),
    number: async (t) => { const n = await clock.number(t); if (n) have.add(t); return n; },
    heard: (t) => have.has(t),
  };
}

/** What a button does: the contract's moves, and "payBack", which sends on what was too much for one call. */
export type Act = Move | "payBack";
export interface Thing {
  full: Full;
  id: number;
  name: string;
  now: number;
  /** "in": has an offer on it. "out": neither sells it nor has an offer. */
  role: "seller" | "in" | "out";
  /** True for whoever it was sold to. */
  won: boolean;
  /** True for whoever is asked to take it after the best offer backed out. */
  asked: boolean;
  /** Who stands next after the best one, when there is someone. */
  next: { name: string; amount: bigint } | null;
  /** Where this person's offer stands, counted from 1. 0 for none. */
  place: number;
  /** What they offered. Null when this phone doesn't know. */
  mine: bigint | null;
  /** The offers, once the clock's number is known. Null before, and when the clock can't be reached. */
  seen: Seen[] | null;
  /** The best of them, or null when none would open. */
  best: Seen | null;
  /** Offers that would not open, by the phone before the payout and by the contract after it. */
  spoiled: Set<number>;
  poster: Poster | null;
  acts: Act[];
  /** Writes the open amounts down. */
  open: Call | null;
}
export type Look = { selling: Thing[]; wanting: Thing[] };

/** When the last answer is due: after it, anyone can finish. */
export const dueAt = (t: Thing): number => (t.full.lot.state === "asked" ? t.full.lot.askedAt : t.full.lot.state === "missed" ? t.full.lot.missedAt : t.full.lot.collectBy) + ANSWER;
export const isOver = (t: Thing): boolean => ["done", "unsold", "calledoff"].includes(t.full.lot.state);
/** What comes back to this person once it is settled. */
export function back(t: Thing): bigint {
  const l = t.full.lot;
  return l.hold - (t.won ? l.price : l.best > 0 && t.spoiled.has(t.place) ? tenth(l) : 0n);
}

const OLD = 7 * 86400;
const AGAIN = 300;
const SLOW = 12_000;

export function makeThings(world: World, ear: Ear) {
  const kept = new Map<number, { as: string; full: Full; seen: Seen[] | null; till: number }>();
  const opened = new Map<number, { as: string; seen: Seen[] }>();
  const tried = new Set<string>();
  let line: Promise<unknown> = Promise.resolve();
  // World has one thing on screen at a time, so looks through it stand in line.
  const alone = <T>(f: () => Promise<T>): Promise<T> => { const p = line.then(f); line = p.catch(() => undefined); return p; };

  const open = (id: number, c: Contract) => alone(async (): Promise<{ full: Full; seen: Seen[] | null }> => {
    await timeout(world.show(id), SLOW, undefined);
    const { full, seen, trouble } = world.state.get();
    if (trouble) throw new ChainError(trouble);
    const f = full && full !== "gone" && full.id === id ? full : await readFull(c, id);
    // World shows a list with nobody else's amount in it only once, so keep what it showed.
    const as = f.offers.map((o) => o.commit).join("|");
    if (f === full && seen && ear.heard(f.lot.opensAt)) opened.set(id, { as, seen });
    return { full: f, seen: opened.get(id)?.as === as ? opened.get(id)!.seen : null };
  });

  const own = async (f: Full, me: string): Promise<bigint | null> => {
    const o = f.offers.find((x) => x.who === me);
    if (!o) return null;
    const fit = async () => { const m = await world.mine(f.id); return fits(f.id, f.lot, o, m) ? m.amount : null; };
    const have = await fit();
    if (have !== null) return have;
    // An offer that landed after its copy was made, here or on the page: take up that copy.
    if (!tried.has(o.commit)) await alone(() => timeout(world.sealed(f.id), SLOW, undefined));
    tried.add(o.commit);
    return (await fit()) ?? (o.open ? o.amount : null);
  };

  async function load(c: Contract, me: string, id: number, as?: string): Promise<Thing> {
    const have = kept.get(id), now = c.now();
    let full: Full, seen: Seen[] | null = null;
    if (as && have?.as === as && now < have.till) ({ full, seen } = have);
    else {
      full = await readFull(c, id);
      const { lot, offers } = full;
      if (lot.state !== "calledoff" && offers.length > 0 && now >= World.opensFor(lot.opensAt)) ({ full, seen } = await open(id, c));
      // What is sold changes only with the lot itself. Without the clock, try again in a while.
      if (full.lot.state !== "selling") kept.set(id, { as: Object.values(full.lot).join("|"), full, seen, till: seen || !offers.length || lot.state === "calledoff" ? Infinity : now + AGAIN });
    }
    const { lot: l, offers } = full, place = offers.findIndex((o) => o.who === me) + 1;
    const role = l.seller === me ? "seller" : place ? "in" : "out", first = l.best > 0 && l.best === place && l.buyer === me, won = first && l.state !== "asked", after = nextBest(offers, l.best);
    // Fetched early, so the place to collect is here when it is needed.
    const asked = world.poster(l.poster);
    const poster = role === "out" || first ? await timeout(asked, 6000, null) : null;
    const over = l.state !== "selling";
    const spoiled = new Set((over ? offers.map((o, i) => (o.open ? 0 : i + 1)) : (seen ?? []).map((s) => (s.amount === null ? s.place : 0))).filter((n) => n > 0));
    const best = seen?.[(over ? l.best : bestOf(seen.map((s) => ({ open: s.amount !== null, amount: s.amount ?? 0n, at: s.at })))) - 1] ?? null;
    const call = !over && seen ? world.settling(full, seen) : null, write = call && (call.args[1] as unknown[]).length > 0 ? call : null;
    const acts: Act[] = moves(l, offers.length, me, role === "in", now, after).filter((m) => {
      if (role === "out") return m === "offer";
      if (m === "open") return write !== null;
      if (m === "settle") return offers.length > 0 && seen !== null && write === null; // never before every offer that opens is written down
      return m !== "finish" || won || role === "seller";
    });
    if (role !== "out" && over && l.paidTo < offers.length) acts.push("payBack");
    return { full, id, name: tidy(l.name, THING_MAX) || `#${id}`, now, role, won, asked: first && asking(l, now), next: after ? { name: tidy(seen?.[after - 1]?.name ?? "", NAME_MAX), amount: offers[after - 1]!.amount } : null, place, mine: place ? await own(full, me) : null, seen, best: best && { ...best, name: tidy(best.name, NAME_MAX) }, spoiled, poster, acts, open: write };
  }

  return {
    load,
    /** Everything this person sells or has an offer on, newest first. What ended over a week ago is left out. */
    async look(c: Contract, me: string): Promise<Look & { fresh: boolean }> {
      const [selling, wanting] = await Promise.all([readSelling(c, me), readWanting(c, me)]);
      const some = (all: typeof selling) => Promise.all(all
        .filter(({ lot: l }) => l.state === "sold" || l.state === "missed" || l.state === "asked" || c.now() < l.collectBy + OLD)
        .map(({ id, lot }) => load(c, me, id, Object.values(lot).join("|"))));
      const [a, b] = [await some(selling), await some(wanting)];
      return { selling: a, wanting: b.filter((t) => t.role === "in"), fresh: selling.length + wanting.length === 0 };
    },
  };
}
/** When an opening with a spoiled offer in it can be paid out. */
export const paysAt = (t: Thing): number => t.full.lot.opensAt + WAIT;
