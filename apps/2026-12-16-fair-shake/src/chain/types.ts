// What the interface needs from "the chain", so the real Paseo backend and the in-memory demo
// backend are interchangeable and the screens never know which one they are talking to.

import type { Hex } from "./hash.ts";
export type { Hex };

export type Phase = "none" | "open" | "sealed" | "drawn" | "settled" | "cancelled";
export const PHASES: readonly Phase[] = ["none", "open", "sealed", "drawn", "settled", "cancelled"];
export type Status = "none" | "entered" | "in" | "waiting" | "left" | "forfeited";
export const STATUSES: readonly Status[] = ["none", "entered", "in", "waiting", "left", "forfeited"];

export interface GameView {
  id: number;
  organiser: string; // lower-case H160
  fee: bigint; // planck
  capacity: number;
  teams: number;
  personOnly: boolean;
  live: number; // the session not yet settled or cancelled, or 0
  title: string;
  place: string;
}

export interface SessionView {
  id: number;
  gameId: number;
  closesAt: number; // unix seconds
  cutoff: number;
  startsAt: number;
  drawBlock: number;
  phase: Phase;
  inCount: number;
  fromBlockhash: boolean;
  acc: Hex;
  seed: Hex;
}

export interface EntryView {
  index: number;
  account: string; // lower-case H160
  key: Hex;
  paid: bigint; // planck
  missesBefore: number;
  level: number;
  status: Status;
  rank: number;
  ticket: Hex;
  nick: string;
}

/** The personhood precompile's request, as the contract takes it. */
export interface ProofRequest {
  expectedStatus: number;
  proof: Hex;
  expectedAlias: Hex;
  ringIndex: number;
  context: Hex;
  revision: number;
  message: Hex;
}

export type Call =
  | { fn: "createGame"; title: string; place: string; capacity: number; teams: number; fee: bigint; personOnly: boolean }
  | { fn: "openSession"; gameId: number; closesAt: number; cutoff: number; startsAt: number }
  | { fn: "enter"; sid: number; nick: string; level: number; fee: bigint }
  | { fn: "enterAsPerson"; sid: number; nick: string; level: number; fee: bigint; proof: ProofRequest }
  | { fn: "leave"; sid: number }
  | { fn: "close"; sid: number }
  | { fn: "draw"; sid: number }
  | { fn: "settle"; sid: number }
  | { fn: "cancel"; sid: number }
  | { fn: "withdraw" };

/** A checked call, ready to sign: what it will cost and the backend's own handle on it. */
export interface Prepared {
  call: Call;
  value: bigint; // planck sent with the call
  deposit: bigint; // planck of PAS held as a storage deposit, at most
  token: unknown;
}

export type SendStatus = "permission" | "signing" | "broadcasting" | "in-block" | "done";

export interface Backend {
  readonly kind: "paseo" | "demo";
  /** The connected person's contract address (lower-case H160), or null. */
  me(): string | null;
  /** Current time as the chain sees it, in unix seconds. */
  now(): number;
  block(): Promise<number>;
  getGame(id: number): Promise<GameView | null>;
  getSession(id: number): Promise<SessionView | null>;
  getEntries(sid: number): Promise<EntryView[]>;
  sessionsOf(gameId: number): Promise<number[]>;
  gamesOf(who: string): Promise<number[]>;
  credit(who: string): Promise<bigint>; // planck
  /** Dry-run the call. Throws a ChainError with plain words when it would fail. */
  prepare(call: Call): Promise<Prepared>;
  /** Sign and send. Resolves once the call is in a block. */
  send(p: Prepared, onStatus?: (s: SendStatus) => void): Promise<{ block: number }>;
  /** Free PAS of the connected account, in planck, when known. */
  balance(): Promise<bigint | null>;
  /** The hash of a recent block, so anyone can check a draw's seed; null once it's too old to look up. */
  blockHash(n: number): Promise<Hex | null>;
}

export class ChainError extends Error {
  constructor(message: string, readonly code: string = "unknown", readonly nothingSent = true) { super(message); }
}

/** Contract errors in plain words, for people. */
export const ERROR_WORDS: Record<string, string> = {
  NoGame: "There's no game with that number on Paseo.",
  NoSession: "There's no week with that number on Paseo.",
  NotOrganiser: "Only the organiser can do that.",
  WrongState: "This week has moved on since the page loaded. It's been refreshed.",
  TooEarly: "It's not time for that yet.",
  TooLate: "It's too late for that now.",
  BadInput: "Something in the form isn't allowed. Check the names, numbers and times.",
  Full: "This week already has the most entries one draw takes (48).",
  AlreadyEntered: "You're already in this week's draw.",
  NotEntered: "You don't have an entry this week.",
  WrongFee: "The fee changed. Reload and try again.",
  NotAPerson: "The personhood check didn't pass, so you weren't entered.",
  WrongContext: "That personhood proof was made for another app, so it was refused.",
  NothingToWithdraw: "There's nothing waiting for you to collect.",
  TransferFailed: "Paseo couldn't pay that out just now. Your money is still waiting for you.",
};
