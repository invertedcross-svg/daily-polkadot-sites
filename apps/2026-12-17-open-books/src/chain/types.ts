// What the screens and the chat need from "the chain", so the real Paseo backend and the in-memory
// demo are interchangeable and nothing above here knows which it has.

import type { Fund, Person } from "../domain/fund.ts";
export type { Fund, Person };
export type Hex = `0x${string}`;

export type Call =
  | { fn: "ask"; line: number; amount: bigint; purpose: string; link: string }
  | { fn: "sign"; id: number }
  | { fn: "refuse"; id: number }
  | { fn: "withdraw"; id: number }
  | { fn: "expire"; id: number }
  | { fn: "topUp"; amount: bigint }
  | { fn: "noteReferendum"; index: number };

/** A checked call, ready to sign. */
export interface Prepared {
  call: Call;
  value: bigint; // CASH base units the call takes from the signer (topUp)
  deposit: bigint; // PAS planck held as a storage deposit, at most
  token: unknown;
}

export type SendStatus = "permission" | "approving" | "approved" | "signing" | "broadcasting" | "in-block" | "done";

/** What Asset Hub's OpenGov says about money for this fund. */
export interface Governance {
  /** Referenda looked at (the newest ones, up to a limit) and how many exist. */
  looked: number;
  total: number;
  /** Referenda whose proposal names this fund's account. */
  proposals: RefProposal[];
  /** Treasury spends whose beneficiary is this fund's account. */
  spends: TreasurySpend[];
  /** The referendum a curator noted on the fund, checked. */
  noted: RefProposal | null;
  notedIndex: number | null;
  error?: string;
}

export interface RefProposal {
  index: number;
  status: "ongoing" | "approved" | "rejected" | "cancelled" | "timedout" | "killed" | "unknown";
  track: number | null;
  submitted: number | null; // block
  ended: number | null; // block
  ayes: bigint | null;
  nays: bigint | null;
  namesFund: boolean;
  /** The proposal was submitted after the fund (and its lines) existed. */
  afterFund: boolean | null;
  amount: bigint | null; // from a decoded Treasury.spend, when it could be decoded
  call: string | null; // "Treasury.spend", "Utility.batch_all", ...
  /** An ongoing referendum has had its decision deposit placed and is in its voting period; null when not ongoing. */
  deciding?: boolean | null;
}

export interface TreasurySpend { index: number; amount: bigint | null; status: string }

export interface Backend {
  readonly kind: "paseo" | "demo";
  /** The connected person's contract address (lower-case H160), or null. */
  me(): string | null;
  now(): number;
  fundAddress(): string;
  load(): Promise<Fund>;
  /** The personhood precompile's answer for an account in this fund's context. */
  personOf(who: string): Promise<Person>;
  governance(f: Fund): Promise<Governance>;
  prepare(call: Call): Promise<Prepared>;
  send(p: Prepared, onStatus?: (s: SendStatus) => void): Promise<{ block: number }>;
  /** CASH held by the connected account, when known. */
  balance(): Promise<bigint | null>;
}

export class ChainError extends Error {
  constructor(message: string, readonly code: string = "unknown", readonly nothingSent = true) { super(message); }
}

export const NOT_SIGNED_IN = "The Polkadot app hasn't handed over the account it keeps for Open Books yet. If it showed an approval prompt, approve it and try again. If not, sign out of the app and back in, then reopen this page.";

/** Contract errors in plain words. Every error in OpenBooks.sol has a line here. */
export const ERROR_WORDS: Record<string, string> = {
  BadFund: "This fund's setup isn't allowed.",
  BadRequest: "Something in the request isn't allowed. Check the line, the amount and the purpose (160 characters at most).",
  NotFound: "There's no request with that number in this fund.",
  NotCurator: "Only this fund's curators can do that.",
  NotPayee: "Only the person who asked can withdraw this request.",
  OverLine: "That's more than is left on this budget line. Ask for less, or from another line.",
  CuratorPayWrongLine: "Curators, and anyone who is the same person as a curator, are paid only from the curators' line.",
  NotOpen: "This request has already been settled. The page has been refreshed.",
  TooLate: "This request's 30 days ran out, so it can't be signed. Ask again.",
  NotYet: "This request still has time left, so it can't be closed yet.",
  AlreadyVoted: "You've already signed or said no to this request.",
  SelfSign: "You can't sign a payout to yourself, or to another account of yours.",
  SameHuman: "Another curator seat that already signed belongs to the same person as you, so your signature can't count twice.",
  NotAPerson: "This fund only takes signatures from verified people, and the Polkadot app didn't confirm you as one.",
  NotFunded: "The fund doesn't hold enough CASH yet to pay this, so the last signature has to wait for the money.",
  NoCash: "Your account doesn't hold that much CASH, or didn't approve it. Add test CASH and try again.",
  TransferFailed: "Paseo couldn't pay that out just now, so nothing changed. Try again in a minute.",
  AlreadyNoted: "A curator has already noted this fund's referendum.",
};
