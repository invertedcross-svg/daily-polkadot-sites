// What the screens and the chat need from "the chain", so the real Paseo backend and the in-memory
// demo are interchangeable and nothing above here knows which it has.

import type { Bakery, Hex, Result, Usual, WeekView } from "../domain/club.ts";
export type { Bakery, Hex, Result, Usual, WeekView };

export interface NewItem { name: string; price: bigint; spares: number }

export type Call =
  | { fn: "openBakery"; name: string; items: NewItem[]; firstPickup: number; pickupLength: number; cutoffBefore: number }
  | { fn: "setItem"; bakery: number; item: number; name: string; price: bigint; spares: number }
  /** Starts a standing order and allows the contract `allowance` of CASH in the same signature. */
  | { fn: "join"; bakery: number; qty: number[]; every: 1 | 2; weeklyCap: bigint; allowance: bigint }
  /** Changes a standing order; `allowance` (optional) is added to what the contract may take. */
  | { fn: "change"; usual: number; qty: number[]; every: 1 | 2; weeklyCap: bigint; allowance: bigint }
  /** Only allows the contract more CASH (an Assets approval, no contract call). */
  | { fn: "topUp"; allowance: bigint }
  | { fn: "leave"; usual: number }
  | { fn: "skip"; usual: number; week: number; on: boolean }
  | { fn: "buyUsuals"; bakery: number; week: number; ids: number[] }
  | { fn: "buySpares"; bakery: number; week: number; qty: number[] }
  | { fn: "markBaked" | "cancelWeek" | "collect" | "refund"; bakery: number; week: number }
  | { fn: "handOver"; bakery: number; week: number; who: string[] };

/** A checked call (dry-run passed, or checked by hand when an approval goes first), ready to sign. */
export interface Prepared {
  call: Call;
  /** CASH the call takes from the signer now (spares), in base units. */
  value: bigint;
  /** CASH the signer allows the contract to take later (a standing order's allowance). */
  allows: bigint;
  deposit: bigint; // PAS planck held as a storage deposit, at most
  token: unknown; // backend-private
}

export type SendStatus = "permission" | "approving" | "signing" | "broadcasting" | "in-block" | "done";

/** A live signal at the porch (statement store), never authoritative: the contract is. */
export type Signal =
  | { kind: "here"; bakery: number; week: number; who: string; name: string } // a regular is at the porch
  | { kind: "out"; bakery: number; week: number }; // the baker: out of the oven

export interface Backend {
  readonly kind: "paseo" | "demo";
  /** The connected person's contract address (lower-case H160), or null. */
  me(): string | null;
  /** Unix seconds, in the chain's clock. */
  now(): number;
  bakeryCount(): Promise<number>;
  bakery(id: number): Promise<Bakery>;
  /** One bakery's week: every standing order with its skip and result, the spares, who collected. */
  week(bakery: number, week: number): Promise<WeekView>;
  /** Standing orders this account holds (active or not), oldest first. */
  usualsOf(who: string): Promise<Usual[]>;
  /** One standing order's skip and result in each of the given weeks. */
  history(usual: number, weeks: number[]): Promise<Map<number, { skipped: boolean; result: Result; paid: bigint }>>;
  /** Bakeries this account bakes for, among the newest `scan`. */
  bakeriesOf(who: string, scan?: number): Promise<Bakery[]>;
  /** CASH the contract may still take from this account (its allowance). */
  allowance(who: string): Promise<bigint>;
  /** CASH held by the connected account, when known. */
  balance(): Promise<bigint | null>;
  prepare(call: Call): Promise<Prepared>;
  send(p: Prepared, onStatus?: (s: SendStatus) => void): Promise<{ block: number; id?: number }>;
  /** Live porch signals for a bakery's week; returns an unsubscribe. */
  listen(bakery: number, week: number, on: (s: Signal, at: number) => void): () => void;
  /** Publish a live signal; resolves false when the statement store isn't available. */
  signal(s: Signal): Promise<boolean>;
  live(): boolean;
}

export class ChainError extends Error {
  constructor(message: string, readonly code: string = "unknown", readonly nothingSent = true) { super(message); }
}

export const NOT_SIGNED_IN = "The Polkadot app hasn't handed over your The Usual account yet. If it showed an approval prompt, approve it and try again. If not, sign out of the app and back in, then reopen this page.";

/** Contract errors in plain words. Every error in TheUsual.sol has a line here. */
export const ERROR_WORDS: Record<string, string> = {
  NoBakery: "There's no bakery with that number. Check the link with your baker.",
  NotBaker: "Only the bakery's baker can do that.",
  BadMenu: "The menu needs one to six things, each with a name and a price, and fewer than 1,000 spares of each.",
  BadTimes: "Orders have to close between 5 minutes and 6 days before pickup, pickup can last up to 12 hours, and the first pickup has to be within five weeks.",
  BadOrder: "Pick at least one thing from the menu, at most 12 of each, every week or every other week.",
  OverCap: "That costs more than the weekly limit. Raise the limit or pick less.",
  NoUsual: "There's no standing order with that number.",
  NotYours: "Only the person who holds this standing order can change it.",
  Ended: "This standing order has ended.",
  NotDue: "This standing order doesn't buy that week (it's every other week).",
  TooLate: "That week's orders have closed.",
  TooEarly: "That week's orders haven't closed yet.",
  NotYet: "The pickup window hasn't ended yet.",
  PastWeek: "That week is over.",
  SoldOut: "There aren't that many spares left this week.",
  WeekOff: "The baker called that week off.",
  AlreadyBaked: "That week is already marked out of the oven.",
  NotBaked: "That week wasn't marked out of the oven.",
  NothingToRefund: "Nothing of yours is held for that week, or it has already come back to you.",
  AlreadyPaidOut: "That week's money has already been collected.",
  NoCash: "The payment didn't arrive: your account doesn't hold enough CASH, or hasn't allowed it. Add test CASH and try again.",
  TransferFailed: "Paseo couldn't pay that out just now, so nothing changed. Try again in a minute.",
};
