// What the screens and the chat need from "the chain", so the real Paseo backend and the in-memory
// demo are interchangeable and nothing above here knows which it has.

import type { Booking, Chair, ClientRecord, Offer, Terms, Waiter } from "../domain/chair.ts";
export type { Booking, Chair, ClientRecord, Offer, Terms, Waiter };
export type Hex = `0x${string}`;

export type Call =
  | { fn: "openChair"; account: Hex; name: string; place: string; timeZone: string; terms: Terms }
  | { fn: "setTerms"; chair: number; terms: Terms }
  | { fn: "book"; chair: number; start: number; deposit: bigint }
  | { fn: "take"; chair: number; start: number; deposit: bigint } // deposit 0 when the booking moves
  | { fn: "cancel"; id: number }
  | { fn: "barberCancel"; id: number }
  | { fn: "checkIn"; id: number; pay: { to: string; amount: bigint } | null } // with "pay at the chair" in the same signature
  | { fn: "settleNoShow"; id: number }
  | { fn: "wasntHere"; id: number }
  | { fn: "setBlocked"; chair: number; who: string; on: boolean }
  | { fn: "joinWaitlist"; chair: number; from: number; until: number; moveFrom: number }
  | { fn: "leaveWaitlist"; chair: number }
  | { fn: "withdraw" };

/** A checked call, ready to sign. */
export interface Prepared {
  call: Call;
  value: bigint; // CASH base units the call takes from the signer
  deposit: bigint; // PAS planck held as a storage deposit, at most
  token: unknown;
}

export type SendStatus = "permission" | "approving" | "approved" | "signing" | "broadcasting" | "in-block" | "done";

export interface ChairView {
  chair: Chair;
  /** Booking ids per slot start for the days asked for (0 or missing: free). */
  taken: Map<number, number>;
  closed: Set<number>;
  bookings: Map<number, Booking>; // the chair's newest bookings, by id
  waitlist: Waiter[];
  offers: Map<number, Offer>; // freed slots still in their turns, by start
}

export interface Backend {
  readonly kind: "paseo" | "demo";
  /** The connected person's contract address (lower-case H160), or null. */
  me(): string | null;
  /** Their Asset Hub account as 0x AccountId32, or null. */
  account(): Hex | null;
  now(): number;
  contract(): string;
  chairCount(): Promise<number>;
  chair(id: number): Promise<Chair>;
  /** A chair with its bookings and waitlist, and the slots from `from` for `count` slots. */
  view(id: number, from: number, count: number): Promise<ChairView>;
  /** One person's newest bookings at any chair. */
  myBookings(who: string): Promise<Booking[]>;
  clientRecord(chair: number, who: string): Promise<ClientRecord>;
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

export const NOT_SIGNED_IN = "The Polkadot app hasn't handed over the account it keeps for Open Chair yet. If it showed an approval prompt, approve it and try again. If not, sign out of the app and back in, then reopen this page.";

/** Contract errors in plain words. Every error in OpenChair.sol has a line here. */
export const ERROR_WORDS: Record<string, string> = {
  BadChair: "Something in the chair's details isn't allowed. Check the name (40 characters at most), the hours and the deposit (up to $500).",
  BadAccount: "That account isn't yours, so the chair can't send payments to it.",
  NotFound: "There's no chair or booking with that number.",
  NotBarber: "Only this chair's barber can do that.",
  NotClient: "Only the person who booked can do that.",
  Paused: "The barber has paused new bookings at this chair.",
  BadSlot: "That time isn't bookable: it's past, too far ahead, not on the chair's grid, or the barber closed it.",
  SlotTaken: "Someone booked that time a moment ago. Pick another.",
  OffersOpen: "That time was just freed and the waitlist gets it first. It opens to everyone when their turns are over.",
  NotYourTurn: "It isn't your turn for this time, or your 15 minutes are over.",
  TooMany: "You already hold four bookings at this chair.",
  IsBlocked: "This barber isn't taking bookings from this account.",
  NotAPerson: "This chair only takes bookings from verified people, and the Polkadot app didn't confirm you as one.",
  NotBooked: "This booking has already been settled. The page has been refreshed.",
  TooEarly: "Too early: check-in opens 15 minutes before your time, and a no-show can only be settled after the slot ends.",
  TooLate: "Too late for that: the time has passed.",
  NotCheckedIn: "Only a checked-in booking can be marked, and only once.",
  AlreadyWaiting: "You're already on this chair's waitlist.",
  NotWaiting: "You're not on this chair's waitlist.",
  WaitlistFull: "This chair's waitlist is full (24 people). Try again later.",
  NoCash: "Your account doesn't hold enough CASH for the deposit, or didn't approve it. Add test CASH and try again.",
  TransferFailed: "Paseo couldn't pay that out just now, so nothing changed. Try again in a minute.",
  NothingOwed: "There's nothing waiting for you to withdraw.",
};
