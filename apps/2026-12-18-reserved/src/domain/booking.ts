// What a restaurant and a booking are, the same shapes the Reserved contract keeps, and the small
// rules every screen and the chat agree on: when a table is free again, when a guest can still
// cancel for free, when a no-show can be marked, what deposit a party pays. Pure: no DOM, no clock.

import { slotsOn, type Week } from "./schedule.ts";

export type State = "booked" | "arrived" | "cancelled" | "late-cancel" | "restaurant-cancelled" | "no-show" | "claimed";
/** The contract's State enum, in order. */
export const STATES: State[] = ["booked", "arrived", "cancelled", "late-cancel", "restaurant-cancelled", "no-show", "claimed"];

export interface Rules {
  slotMins: number; // 15 or 30
  tableMins: number; // how long a table is kept
  cutoffMins: number; // free cancel until this long before
  maxParty: number; // largest party that can book online
  depositFrom: number; // a deposit from this party size up (0: never)
  depositPerGuest: bigint; // CASH base units
  peopleOnly: boolean;
  paused: boolean;
}

export interface Restaurant {
  id: number;
  owner: string; // lower-case H160
  sealKey: string; // 0x X25519 public key, zero when none
  name: string;
  place: string;
  timeZone: string;
  week: Week;
  rules: Rules;
  tables: number[]; // seats per table; table n is index n - 1
  createdAt: number;
}

export interface Booking {
  id: number;
  restaurant: number;
  guest: string; // lower-case H160, or "" for the restaurant's own entries
  start: number;
  party: number;
  table: number; // index
  state: State;
  late: number; // minutes
  coming: boolean;
  tableMins: number;
  cutoffMins: number;
  deposit: bigint;
  bookedAt: number;
  settledAt: number;
  alias: string;
  guestKey: string;
  details: string; // 0x sealed bytes
}

export interface Note { fromRestaurant: boolean; at: number; body: string }

/** One of the restaurant's own bookings, before it is saved. */
export interface Entry { start: number; party: number; table: number; name: string; phone: string; note: string }

export const GRACE = 15 * 60;
export const ARRIVE_EARLY = 3600;
export const CLAIM_AFTER = 86_400;
export const MAX_LATE = 45;
export const BOOK_AHEAD = 90 * 86_400;
export const MAX_HELD = 4;
export const MAX_HELD_PEOPLE = 2;
export const MAX_ENTRIES = 12;
export const MAX_DETAILS = 300;
export const MAX_NOTE = 600;
export const MAX_NOTES = 40;
export const ZERO32 = "0x" + "00".repeat(32);

export const isLive = (b: Booking) => b.state === "booked";
/** Still holding its table: booked, or arrived and seated. */
export const holdsTable = (b: Booking) => b.state === "booked" || b.state === "arrived";
export const endOf = (b: Pick<Booking, "start" | "tableMins">) => b.start + b.tableMins * 60;
export const isEntry = (b: Booking) => b.guest === "";
/** The first moment the restaurant may mark a no-show: 15 minutes, plus any "late" the guest sent. */
export const noShowFrom = (b: Booking) => b.start + GRACE + b.late * 60;
/** A guest cancelling now gets the deposit back. */
export const freeCancel = (b: Booking, now: number) => now + b.cutoffMins * 60 <= b.start;
export const canArrive = (b: Booking, now: number) => isLive(b) && now + ARRIVE_EARLY >= b.start && now < endOf(b) + CLAIM_AFTER;
export const canNoShow = (b: Booking, now: number) => isLive(b) && now >= noShowFrom(b) && now < endOf(b) + CLAIM_AFTER;
export const canClaim = (b: Booking, now: number) => isLive(b) && !isEntry(b) && now >= endOf(b) + CLAIM_AFTER;
/** "Running late" opens three hours before and closes when the hold runs out. */
export const canSayLate = (b: Booking, now: number) => isLive(b) && now + 3 * 3600 >= b.start && now <= noShowFrom(b);

export function depositFor(rules: Pick<Rules, "depositFrom" | "depositPerGuest">, party: number): bigint {
  if (!rules.depositFrom || party < rules.depositFrom) return 0n;
  return BigInt(party) * rules.depositPerGuest;
}

/** A table's name for people: "table 7" (tables are numbered from 1). */
export const tableName = (index: number) => `table ${index + 1}`;

export const STATE_WORDS: Record<State, string> = {
  booked: "Booked",
  arrived: "Seated",
  cancelled: "Cancelled",
  "late-cancel": "Cancelled late",
  "restaurant-cancelled": "Cancelled by the restaurant",
  "no-show": "No-show",
  claimed: "Deposit returned",
};

export const shortAddr = (a: string) => (a ? `${a.slice(0, 6)}…${a.slice(-4)}` : "");

/** Guests counted for an evening's bookings that still hold a table. */
export const covers = (list: Booking[]) => list.filter(holdsTable).reduce((n, b) => n + b.party, 0);

export function emptyRules(): Rules {
  return { slotMins: 30, tableMins: 120, cutoffMins: 180, maxParty: 8, depositFrom: 0, depositPerGuest: 0n, peopleOnly: false, paused: false };
}

/**
 * The arrival times of one local day (UTC seconds): every slot from opening until an hour before
 * closing, so the last table still gets an hour before the kitchen shuts.
 */
export function seatingsOn(r: Pick<Restaurant, "week" | "timeZone" | "rules">, key: string): number[] {
  const slot = r.rules.slotMins;
  const week = r.week.map(([open, close]): [number, number] => (close > open ? [open, Math.max(open + slot, close - 60 + slot)] : [0, 0]));
  return slotsOn(key, week, r.timeZone, slot);
}

/** The stays that hold tables, as the table fitter wants them. */
export const staysOf = (list: Booking[], except = 0) =>
  list.filter((b) => holdsTable(b) && b.id !== except).map((b) => ({ table: b.table, start: b.start, end: endOf(b) }));
