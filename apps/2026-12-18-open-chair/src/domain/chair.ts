// What a chair, a booking and the waitlist look like, and what each person may do with them now.
// The same rules as contracts/OpenChair.sol, in words the page and the chat use. The contract is
// the authority: these functions only decide which buttons to offer and what to say about time.

export const WINDOW = 15 * 60; // each waiter's turn on a freed slot
export const CHECK_IN_EARLY = 15 * 60;
export const DISPUTE_FOR = 2 * 86400;
export const MAX_HELD = 4;
export const MAX_WAITING = 24;
export const MAX_OFFER = 8;

export const STATES = ["booked", "checked-in", "cancelled", "late-cancel", "barber-cancelled", "no-show", "moved"] as const;
export type State = (typeof STATES)[number];

export interface Terms {
  week: bigint;
  deposit: bigint; // CASH base units
  price: bigint;
  slotMins: number;
  cutoffMins: number;
  peopleOnly: boolean;
  paused: boolean;
}

export interface Record_ {
  bookings: number; kept: number; onTime: number; late: number; noShows: number;
  barberCancels: number; disputes: number; fromWaitlist: number; cashReturned: bigint; cashKept: bigint;
}

export interface Chair {
  id: number;
  barber: string; // lower-case H160
  barberAccount: string; // 0x AccountId32
  name: string;
  place: string;
  timeZone: string;
  terms: Terms;
  createdAt: number;
  record: Record_;
}

export interface Booking {
  id: number;
  chair: number;
  client: string;
  start: number;
  deposit: bigint;
  slotMins: number;
  cutoffMins: number;
  state: State;
  viaWaitlist: boolean;
  disputed: boolean;
  bookedAt: number;
  settledAt: number;
}

export interface Waiter { who: string; from: number; until: number; moveFrom: number; joinedAt: number }

/** A freed slot's queue: who gets it first, in turn order, counted from freedAt. */
export interface Offer { start: number; freedAt: number; who: string[] }

export interface ClientRecord { kept: number; late: number; noShows: number; disputes: number }

export const emptyRecord = (): Record_ => ({ bookings: 0, kept: 0, onTime: 0, late: 0, noShows: 0, barberCancels: 0, disputes: 0, fromWaitlist: 0, cashReturned: 0n, cashKept: 0n });

export const slotEnd = (b: Pick<Booking, "start" | "slotMins">) => b.start + b.slotMins * 60;
export const cutoffAt = (b: Pick<Booking, "start" | "cutoffMins">) => b.start - b.cutoffMins * 60;
export const isLive = (b: Booking) => b.state === "booked";

/** Where a live booking stands for its client right now. */
export type Phase =
  | "free-cancel" // cancelling gives the deposit back
  | "late" // after the cut-off, before check-in opens: cancelling gives it to the barber
  | "check-in" // check-in is open: checking in gives it back
  | "ended"; // the slot is over with no check-in: it goes to the barber when anyone settles

export function phase(b: Booking, now: number): Phase {
  if (now >= slotEnd(b)) return "ended";
  if (now + CHECK_IN_EARLY >= b.start) return "check-in";
  if (now <= cutoffAt(b)) return "free-cancel";
  return "late";
}

/** What the client of a booking may do now. */
export function clientActions(b: Booking, now: number): ("cancel" | "check-in")[] {
  if (!isLive(b)) return [];
  const p = phase(b, now);
  const out: ("cancel" | "check-in")[] = [];
  if (p === "check-in") out.push("check-in");
  if (now < b.start) out.push("cancel");
  return out;
}

/** What the barber may do with a booking now. */
export function barberActions(b: Booking, now: number): ("cancel" | "settle" | "wasnt-here")[] {
  if (isLive(b)) return now < slotEnd(b) ? ["cancel"] : ["settle"];
  if (b.state === "checked-in" && !b.disputed && now <= slotEnd(b) + DISPUTE_FOR) return ["wasnt-here"];
  return [];
}

/** Whose turn a freed slot is in, and until when. */
export type Turn =
  | { kind: "none" } // never freed, or no one was waiting for it
  | { kind: "turn"; index: number; who: string; opens: number; closes: number }
  | { kind: "open"; since: number }; // every window has passed: anyone may book

export function turnAt(o: Offer | null, now: number): Turn {
  if (!o || !o.freedAt) return { kind: "none" };
  if (o.who.length === 0) return { kind: "open", since: o.freedAt };
  const k = Math.floor((now - o.freedAt) / WINDOW);
  if (k < 0) return { kind: "turn", index: 0, who: o.who[0], opens: o.freedAt, closes: o.freedAt + WINDOW };
  if (k >= o.who.length) return { kind: "open", since: o.freedAt + WINDOW * o.who.length };
  return { kind: "turn", index: k, who: o.who[k], opens: o.freedAt + WINDOW * k, closes: o.freedAt + WINDOW * (k + 1) };
}

/** For one person: their place in a freed slot's queue. */
export function myTurn(o: Offer | null, me: string, now: number): { opens: number; closes: number; place: number } | null {
  if (!o || !o.freedAt) return null;
  const k = o.who.findIndex((w) => w.toLowerCase() === me.toLowerCase());
  if (k < 0) return null;
  const opens = o.freedAt + WINDOW * k;
  const closes = opens + WINDOW;
  if (now >= closes) return null;
  return { opens, closes, place: k };
}

/** Is a waiter eligible for a slot freed by `freedBy`, as the contract's snapshot decides? */
export function eligible(w: Waiter, start: number, freedBy: string, bookingOf: (id: number) => Booking | undefined): boolean {
  if (w.who === freedBy || start < w.from || start > w.until) return false;
  if (w.moveFrom) {
    const k = bookingOf(w.moveFrom);
    if (!k || k.state !== "booked" || k.start <= start) return false;
  }
  return true;
}

/** Who gets a freed slot first: the eligible waiters in join order, at most MAX_OFFER. */
export function queueFor(waiting: Waiter[], start: number, freedBy: string, bookingOf: (id: number) => Booking | undefined, blocked: (who: string) => boolean = () => false): string[] {
  return waiting.filter((w) => !blocked(w.who) && eligible(w, start, freedBy, bookingOf)).slice(0, MAX_OFFER).map((w) => w.who);
}

/** The chair's record in one line: "312 bookings · 4 cancelled by the barber · 296 deposits back". */
export function recordLine(r: Record_): string {
  if (r.bookings === 0) return "New chair: no bookings yet";
  const parts = [`${r.bookings} booking${r.bookings === 1 ? "" : "s"}`];
  parts.push(`${r.kept} kept`);
  if (r.barberCancels) parts.push(`${r.barberCancels} cancelled by the barber`);
  if (r.noShows) parts.push(`${r.noShows} no-show${r.noShows === 1 ? "" : "s"}`);
  return parts.join(" · ");
}

export const STATE_WORDS: Record<State, string> = {
  booked: "Booked",
  "checked-in": "Checked in",
  cancelled: "Cancelled in time",
  "late-cancel": "Cancelled late",
  "barber-cancelled": "Cancelled by the barber",
  "no-show": "No-show",
  moved: "Moved earlier",
};

export const shortAddr = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`;
