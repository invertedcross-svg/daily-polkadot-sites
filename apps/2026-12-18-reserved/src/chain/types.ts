// What the screens and the chat need from "the chain", so the real Paseo backend and the in-memory
// demo are interchangeable and nothing above here knows which it has.

import type { Booking, Note, Restaurant, Rules, State } from "../domain/booking.ts";
export type { Booking, Note, Restaurant, Rules, State };
export type Hex = `0x${string}`;

export interface EntryCall { start: number; party: number; table: number; details: Hex }

export type Call =
  | { fn: "openRestaurant"; name: string; place: string; timeZone: string; week: bigint; rules: Rules; tables: number[]; sealKey: Hex }
  | { fn: "setRules"; restaurant: number; rules: Rules }
  | { fn: "setDetails"; restaurant: number; name: string; place: string; week: bigint; sealKey: Hex }
  | { fn: "addTables"; restaurant: number; tables: number[] }
  | { fn: "book"; restaurant: number; start: number; party: number; table: number; guestKey: Hex; details: Hex; deposit: bigint }
  | { fn: "addBookings"; restaurant: number; entries: EntryCall[] }
  | { fn: "change"; id: number; start: number; party: number; table: number; extra: bigint } // extra: more deposit to pull
  | { fn: "late"; id: number; mins: number }
  | { fn: "coming"; id: number }
  | { fn: "note"; id: number; fromRestaurant: boolean; body: Hex } // which side writes: an owner may also be the guest
  | { fn: "cancel" | "restaurantCancel" | "arrived" | "noShow" | "claim"; id: number }
  | { fn: "setBlocked"; id: number; on: boolean }
  | { fn: "withdraw" };

/** A checked call, ready to sign. */
export interface Prepared {
  call: Call;
  value: bigint; // CASH base units the call takes from the signer
  deposit: bigint; // PAS planck held as a storage deposit, at most
  token: unknown;
}

export type SendStatus = "permission" | "approving" | "approved" | "signing" | "broadcasting" | "in-block" | "done";

export interface Backend {
  readonly kind: "paseo" | "demo";
  /** The connected person's contract address (lower-case H160), or null. */
  me(): string | null;
  now(): number;
  contract(): string;
  restaurantCount(): Promise<number>;
  restaurant(id: number): Promise<Restaurant>;
  /** The newest restaurants, newest first (at most `n`). */
  restaurants(n: number): Promise<Restaurant[]>;
  /** Bookings holding a table that start in [from, from + span): tonight's plan. */
  plan(restaurant: number, from: number, span: number): Promise<Booking[]>;
  /** A restaurant's newest bookings, any state, newest last. */
  restaurantBookings(restaurant: number, n: number): Promise<Booking[]>;
  /** One person's newest bookings anywhere, newest last. */
  myBookings(who: string): Promise<Booking[]>;
  booking(id: number): Promise<Booking>;
  notes(id: number): Promise<Note[]>;
  /** Restaurants this person owns. */
  myRestaurants(who: string): Promise<Restaurant[]>;
  /** The personhood precompile's answer for an account: 0 none, 1 lite, 2 full, 255 unknown. */
  personOf(who: string): Promise<number>;
  owed(who: string): Promise<bigint>;
  prepare(call: Call): Promise<Prepared>;
  send(p: Prepared, onStatus?: (s: SendStatus) => void): Promise<{ block: number; id?: number }>;
  /** CASH held by the connected account, when known. */
  balance(): Promise<bigint | null>;
}

export class ChainError extends Error {
  constructor(message: string, readonly code: string = "unknown", readonly nothingSent = true) { super(message); }
}

export const NOT_SIGNED_IN = "The Polkadot app hasn't handed over your Reserved account yet. If it showed an approval prompt, approve it and try again. If not, sign out of the app and back in, then reopen this page.";

/** Contract errors in plain words. Every error in Reserved.sol has a line here. */
export const ERROR_WORDS: Record<string, string> = {
  BadRestaurant: "Something in the restaurant's details isn't allowed. Check the name (48 characters at most), the hours and the deposit (up to $100 a guest).",
  NotFound: "That restaurant or booking doesn't exist.",
  NotOwner: "Only the restaurant can do that.",
  NotGuest: "Only the person who made the booking can do that.",
  Paused: "This restaurant isn't taking online bookings right now. You can still call them.",
  BadTime: "That time can't be booked: it's past, more than 90 days ahead, or not on the restaurant's times.",
  BadParty: "That party size can't book online here. For larger groups, message the restaurant.",
  BadTable: "That table doesn't seat the party.",
  TableTaken: "Someone took that table a moment ago. The page has picked another time or table for you to check.",
  TableFull: "That table has too many bookings that day. Pick another table.",
  TooMany: "You already have the most upcoming bookings this restaurant allows.",
  IsBlocked: "This restaurant isn't taking online bookings from this account. You can still call them.",
  NotAPerson: "This restaurant only takes bookings from verified people, and the Polkadot app didn't confirm you as one.",
  NotBooked: "This booking is already closed. The page has been refreshed.",
  TooEarly: "Too early for that. A party can be seated from an hour before, a no-show marked 15 minutes after the time (plus any late notice), and \"running late\" sent from three hours before.",
  TooLate: "Too late for that: the time has passed.",
  TooLong: "That's too long. Keep messages under about 500 characters and late notices to 45 minutes.",
  NoCash: "Your account doesn't hold enough CASH for the deposit, or didn't allow it. Add test CASH and try again.",
  TransferFailed: "Paseo couldn't pay that out just now, so nothing changed. Try again in a minute.",
  NothingOwed: "There's nothing waiting for you to withdraw.",
};
