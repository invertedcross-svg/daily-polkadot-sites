// The rules of a pack, the same as in contracts/NineLeft.sol. Pure: time comes in as unix seconds,
// money as CASH base units.

export const DOOR = 30 * 60;
export const DAY = 86_400;
export const QUIET = 21 * DAY;
export const LASTS = 140 * DAY;
export const AWAY_MAX = 35 * DAY;
export const AWAY_GAP = 60 * DAY;
/** The most classes in one pack, which is also the most birds the page draws. */
export const MOST = 12;

export interface Terms { count: number; mats: number; price: bigint; single: bigint }

export interface Teacher {
  id: number;
  who: string;
  terms: Terms;
  name: string;
  what: string;
  place: string;
  zone: string;
  lastTaught: number;
  awayFrom: number;
  awayTo: number;
  awayAll: number;
  stoppedAt: number;
  open: number;
  aside: bigint;
  earned: bigint;
}

export interface Class {
  id: number;
  teacher: number;
  start: number;
  minutes: number;
  mats: number;
  came: number;
  off: boolean;
  paid: bigint;
}

export interface Pack {
  id: number;
  teacher: number;
  who: string;
  name: string;
  count: number;
  taken: number;
  state: "open" | "used" | "back";
  boughtAt: number;
  awayBefore: number;
  price: bigint;
  single: bigint;
  back: bigint;
}

export const until = (c: Pick<Class, "start" | "minutes">): number => c.start + c.minutes * 60;
export const left = (p: Pick<Pack, "count" | "taken">): number => p.count - p.taken;

/** What `n` classes of a pack cost in all. The parts add up to the price, to the unit. */
export const due = (p: Pick<Pack, "price" | "count">, n: number): bigint => (p.price * BigInt(n)) / BigInt(p.count);
/** What the next class pays. */
export const nextPart = (p: Pack): bigint => due(p, p.taken + 1) - due(p, p.taken);
export const paid = (p: Pack): bigint => due(p, p.taken);
export const still = (p: Pack): bigint => p.price - due(p, p.taken);

/** Time away that is already over. A pack bought now lasts longer by all the rest. */
export const awayOver = (t: Pick<Teacher, "awayAll" | "awayFrom" | "awayTo">, now: number): number => t.awayAll - (t.awayTo > now ? t.awayTo - Math.max(t.awayFrom, now) : 0);
export const ends = (p: Pack, t: Pick<Teacher, "awayAll">): number => p.boughtAt + LASTS + (t.awayAll - p.awayBefore);

/** When a pack can be taken back at its own price if nobody is taught before then. */
export function quietAt(p: Pick<Pack, "boughtAt">, t: Pick<Teacher, "lastTaught" | "awayFrom" | "awayTo">): number {
  const since = Math.max(t.lastTaught, p.boughtAt);
  const at = since + QUIET;
  return t.awayFrom < at && t.awayTo > since ? at + t.awayTo - Math.max(t.awayFrom, since) : at;
}

export type Why = "stopped" | "quiet" | "ended" | "leaving";
export interface Quote { back: bigint; toTeacher: bigint; full: boolean; why: Why }

/**
 * The closing rule, after the short-rate tables insurers use when a policy is given up early: whoever
 * breaks it off carries the difference. When the teacher stopped or taught nobody for three weeks,
 * the rest comes back at the pack's price. Otherwise the classes taken count at the one-class price,
 * never more than was paid.
 */
export function quote(p: Pack, t: Teacher, now: number): Quote {
  const had = paid(p);
  if (t.stoppedAt !== 0 || now >= quietAt(p, t)) return { back: p.price - had, toTeacher: 0n, full: true, why: t.stoppedAt !== 0 ? "stopped" : "quiet" };
  const single = p.single * BigInt(p.taken), kept = single > p.price ? p.price : single;
  return { back: p.price - kept, toTeacher: kept - had, full: false, why: now >= ends(p, t) ? "ended" : "leaving" };
}

export type Door = "open" | "soon" | "over" | "off" | "full" | "stopped";
/** Whether someone can say "I'm here" now. */
export function door(c: Class, t: Pick<Teacher, "stoppedAt">, now: number): Door {
  if (t.stoppedAt !== 0) return "stopped";
  if (c.off) return "off";
  if (now >= until(c)) return "over";
  if (now + DOOR < c.start) return "soon";
  return c.came >= c.mats ? "full" : "open";
}

/** The class to show: the one on now or next, leaving out the ones called off. */
export const nextClass = (list: readonly Class[], now: number): Class | null =>
  list.filter((c) => !c.off && until(c) > now).sort((a, b) => a.start - b.start)[0] ?? null;

/** A pack is never dearer per class than one class, and one class never costs more than a pack. */
export function badTerms(x: Terms): boolean {
  return x.count < 2 || x.count > MOST || x.mats < 1 || x.mats > 500 || x.price < BigInt(x.count) || x.price > 1_000_000_000_000n || x.single > x.price || x.single * BigInt(x.count) < x.price;
}

/** Starts for the classes on these weekdays (0 is Sunday) at one time, for `weeks` weeks, skipping time away. */
export function weekly(days: readonly number[], at: (dayFromToday: number) => { weekday: number; start: number }, weeks: number, now: number, away: Pick<Teacher, "awayFrom" | "awayTo">): number[] {
  const out: number[] = [];
  for (let d = 0; d < weeks * 7; d++) {
    const { weekday, start } = at(d);
    if (days.includes(weekday) && start > now && !(start >= away.awayFrom && start < away.awayTo)) out.push(start);
  }
  return out.slice(0, 30);
}
