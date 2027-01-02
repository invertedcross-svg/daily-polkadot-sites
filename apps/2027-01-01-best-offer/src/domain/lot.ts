// One thing for sale and the offers for it, and what the contract lets happen to them. Every rule
// here has the same name and the same outcome as in BestOffer.sol. Pure: no network, no clock.

import { commitOf, type Inside } from "./seal.ts";

export const WAIT = 12 * 3600;
export const ANSWER = 2 * 86400;
export const LONGEST = 7 * 86400;
export const SOONEST = 86400;
export const COLLECT = 5 * 86400;
export const STEPPED = 3 * 86400;
export const MOST_OFFERS = 40;
export const AT_ONCE = 10;

export const STATES = ["none", "selling", "sold", "missed", "done", "unsold", "calledoff", "asked"] as const;
export type LotState = (typeof STATES)[number];
export interface Lot {
  seller: string; name: string; poster: string; state: LotState;
  floor: bigint; hold: bigint; price: bigint; /** What the seller got in the end. */ paid: bigint; buyer: string;
  listedAt: number; opensAt: number; collectBy: number; missedAt: number;
  /** When the next best was asked, 0 once they said no. */ askedAt: number; /** When the buyer says they will come. */ comesAt: number;
  shown: number; paidTo: number; best: number;
}
export interface Offer { who: string; at: number; open: boolean; amount: bigint; commit: string; shut: string }

export const tenth = (l: Pick<Lot, "hold">): bigint => l.hold / 10n;
/** What backing out costs the buyer: a tenth of the sum, never more than the price. */
export const missCost = (l: Pick<Lot, "hold" | "price">): bigint => (tenth(l) < l.price ? tenth(l) : l.price);

/** Which open offer wins: the most money, then whoever came first. Counted from 1, 0 for none. */
export function bestOf(offers: readonly { open: boolean; amount: bigint; at: number }[]): number {
  let best = 0;
  offers.forEach((o, i) => {
    const b = offers[best - 1];
    if (o.open && (!b || o.amount > b.amount || (o.amount === b.amount && o.at < b.at))) best = i + 1;
  });
  return best;
}
/** The best open offer that stands below the one at `than`, counted from 1. 0 when nobody is left. */
export function nextBest(offers: readonly { open: boolean; amount: bigint; at: number }[], than: number): number {
  const b = offers[than - 1];
  if (!b) return 0;
  const under = (i: number, x: { amount: bigint; at: number }, j: number, y: { amount: bigint; at: number }) => (x.amount !== y.amount ? x.amount < y.amount : x.at !== y.at ? x.at > y.at : i > j);
  let next = 0;
  offers.forEach((o, i) => { if (o.open && under(i + 1, o, than, b) && (!next || under(next, offers[next - 1]!, i + 1, o))) next = i + 1; });
  return next;
}
/** Whether a sale that was won ended with nobody having the thing. */
export const fell = (l: Lot): boolean => l.state === "asked" || (l.state === "done" && l.paid < l.price);
/** Whether the one who was asked can still say yes. */
export const asking = (l: Lot, now: number): boolean => l.state === "asked" && l.askedAt > 0 && now < l.askedAt + ANSWER;
/** Whether what came out of a sealed offer is the offer that was made. */
export const fits = (id: number, l: Pick<Lot, "floor" | "hold">, o: Pick<Offer, "who" | "commit">, i: Inside | null): i is Inside =>
  i !== null && i.amount >= l.floor && i.amount <= l.hold && commitOf(id, o.who, i) === o.commit;

/** What a phone shows once the clock's number is out, before or after the chain has the amounts. */
export interface Seen { who: string; at: number; place: number; amount: bigint | null; name: string; salt: string | null }
/** Lowest to best, the ones that won't open first. */
export const inOrder = (seen: readonly Seen[]): Seen[] =>
  [...seen].sort((a, b) => (a.amount === null ? -1n : a.amount) < (b.amount === null ? -1n : b.amount) ? -1 : (a.amount ?? -1n) > (b.amount ?? -1n) ? 1 : b.at - a.at);

/** How far one tap of + or − moves an offer: a round step for the size of the sum. */
export function stepFor(hold: bigint, unit = 1_000_000n): bigint {
  for (const s of [1n, 5n, 10n, 50n, 100n, 500n, 1000n]) if (hold / (s * unit) <= 80n) return s * unit;
  return 5000n * unit;
}
export function nudge(amount: bigint, by: 1n | -1n, l: Pick<Lot, "floor" | "hold">): bigint {
  const s = stepFor(l.hold), on = amount % s === 0n;
  const to = by > 0n ? (on ? amount + s : amount - (amount % s) + s) : on ? amount - s : amount - (amount % s);
  return to < l.floor ? l.floor : to > l.hold ? l.hold : to;
}
/** Where an offer starts: about halfway, on a step. */
export const opener = (l: Pick<Lot, "floor" | "hold">): bigint => nudge(l.floor + (l.hold - l.floor) * 2n / 5n, 1n, l);

/** What each side can do now. */
export type Move = "offer" | "takeBack" | "callOff" | "open" | "settle" | "gotIt" | "noShow" | "object" | "finish" | "payBack" | "drop" | "coming" | "askNext" | "stepIn";
/** `next` is where the next best stands, from nextBest. */
export function moves(l: Lot, offers: number, me: string | null, mine: boolean, now: number, next = 0): Move[] {
  const seller = me === l.seller, buyer = me === l.buyer, out: Move[] = [];
  if (l.state === "selling" && now < l.opensAt) {
    if (seller) out.push("callOff");
    else { out.push("offer"); if (mine) out.push("takeBack"); }
  }
  if (l.state === "selling" && now >= l.opensAt) { if (offers > 0) out.push("open"); if (offers === 0 || now >= l.opensAt + WAIT) out.push("settle"); }
  // More sums than fit in one call are still on their way back.
  if (l.state !== "selling" && l.state !== "none" && l.paidTo < offers) out.push("payBack");
  if (l.state === "sold" || l.state === "missed") {
    if (buyer) out.push("gotIt");
    if (buyer && l.state === "missed" && now < l.missedAt + ANSWER) out.push("object");
    if (buyer && l.state === "sold" && now < l.collectBy) out.push("coming");
    if (buyer) out.push("drop");
    if (seller && l.state === "sold" && now >= l.collectBy && now < l.collectBy + ANSWER) out.push("noShow");
    if (now >= (l.state === "missed" ? l.missedAt : l.collectBy) + ANSWER) out.push("finish");
  }
  if (buyer && asking(l, now)) out.push("stepIn", "drop");
  if (seller && fell(l) && !asking(l, now) && l.paidTo === offers && next) out.push("askNext");
  return out;
}
