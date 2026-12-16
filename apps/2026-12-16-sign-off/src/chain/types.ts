// What the screens and the chat need from "the chain" and "the file store", so the real Paseo
// backend and the in-memory demo are interchangeable and nothing above here knows which it has.

import type { Job, Person, Step, Terms } from "../domain/job.ts";
export type { Job, Person, Step, Terms };
export type Hex = `0x${string}`;

export interface Stats { paidJobs: number; refundedJobs: number; paidTotal: bigint }

export type Call =
  | { fn: "create"; terms: Terms }
  | { fn: "cancel"; id: number }
  | { fn: "lock"; id: number; invite: string; note: string; value: bigint }
  | { fn: "deliver"; id: number; previewCid: string; filesCid: string; keyHash: string }
  | { fn: "askChanges"; id: number }
  | { fn: "flag"; id: number; item: number }
  | { fn: "giveBack"; id: number }
  | { fn: "signOff"; id: number }
  | { fn: "collect"; id: number; secret: string }
  | { fn: "reclaim"; id: number }
  | { fn: "reshare"; id: number; filesCid: string };

/** A checked call, ready to sign. */
export interface Prepared {
  call: Call;
  value: bigint; // CASH base units the call moves from the signer (lock)
  deposit: bigint; // PAS planck held as a storage deposit, at most
  token: unknown;
}

export type SendStatus = "permission" | "approving" | "approved" | "signing" | "broadcasting" | "in-block" | "done";

export interface Backend {
  readonly kind: "paseo" | "demo";
  /** The connected person's contract address (lower-case H160), or null. */
  me(): string | null;
  /** Unix seconds, as the chain sees it. */
  now(): number;
  block(): Promise<number>;
  nextId(): Promise<number>;
  getJob(id: number): Promise<Job | null>;
  trail(id: number): Promise<Step[]>;
  jobsOf(who: string): Promise<number[]>;
  statsOf(who: string): Promise<Stats>;
  /** The personhood precompile's answer for an account: 0 none, 1 lite, 2 full, 255 unknown. */
  personOf(who: string): Promise<Person>;
  /** Dry-run the call. Throws a ChainError with plain words when it would fail. */
  prepare(call: Call): Promise<Prepared>;
  /** Sign and send. Resolves once the call is in a block. */
  send(p: Prepared, onStatus?: (s: SendStatus) => void): Promise<{ block: number }>;
  /** CASH held by the connected account, in base units, when known. */
  balance(): Promise<bigint | null>;
}

/** Where the encrypted previews and files live: Bulletin on Paseo, memory in the demo. */
export interface Files {
  readonly kind: "bulletin" | "memory";
  /** Stores bytes and returns their CID. */
  put(bytes: Uint8Array, onStatus?: (s: string) => void): Promise<string>;
  get(cid: string): Promise<Uint8Array>;
}

export class ChainError extends Error {
  constructor(message: string, readonly code: string = "unknown", readonly nothingSent = true) { super(message); }
}

/** Contract errors in plain words, for people. Every error in SignOff.sol has a line here. */
/** When the app hasn't handed over Sign Off's account (outside the app, or prompts still open). */
export const NOT_SIGNED_IN = "The Polkadot app hasn't handed over the account it keeps for Sign Off yet. If it showed an approval prompt, approve it and try again. If not, sign out of the app and back in, then reopen this page.";

export const ERROR_WORDS: Record<string, string> = {
  NotFound: "There's no job with that number on Paseo. Check the link.",
  NotFreelancer: "Only the person who wrote this job can do that.",
  NotClient: "Only the client who locked the money can do that.",
  SelfDeal: "You wrote this job, so you can't also be its client. Send the link to your client.",
  WrongPhase: "This job has moved on since the page loaded. It's been refreshed.",
  BadTerms: "Something in the job isn't allowed. Check the amount, the dates and the checklist.",
  BadInvite: "This link doesn't open this job. Ask for the link again.",
  BadKey: "That key doesn't match the one given at delivery, so nothing was paid.",
  TooEarly: "It's not time for that yet.",
  TooLate: "The deadline for that has passed.",
  NoRoundsLeft: "The rounds of changes agreed in the job are used up.",
  ChangesLeft: "There are still agreed rounds of changes. Ask for changes first.",
  NotAPerson: "This job is for verified people, and the Polkadot app didn't confirm you as one.",
  NothingToTake: "That money has already been sent back.",
  NoCash: "Your Sign Off account doesn't hold the CASH for this job yet, or didn't approve it. Add test CASH and try again.",
  TransferFailed: "Paseo couldn't pay that out just now, so nothing changed. Try again in a minute.",
};
