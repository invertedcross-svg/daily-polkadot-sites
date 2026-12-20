// What the screens and the chat need from "the chain", so the real Paseo backend and the in-memory
// demo are interchangeable and nothing above here knows which it has.

import type { Hex, Quiz } from "../domain/quiz.ts";
export type { Hex, Quiz };

export type Call =
  | { fn: "create"; name: string; entryPerHead: bigint; rounds: number; questions: number; splitBps: [number, number, number]; hostKey: Hex; finishBy: number }
  | { fn: "join"; quiz: number; teamName: string; players: number } // takes entryPerHead * players CASH
  | { fn: "joinPaper"; quiz: number; teamName: string; players: number } // host only; the host pays the entry
  | { fn: "openRound" | "pensDown" | "finish" | "cancel"; quiz: number }
  | { fn: "handIn"; quiz: number; round: number; sheet: Hex; commitment: Hex }
  | { fn: "mark"; quiz: number; round: number; masks: number[] }
  | { fn: "withdraw" };

/** A checked call (dry-run passed), ready to sign. */
export interface Prepared {
  call: Call;
  value: bigint; // CASH base units the call takes from the signer
  deposit: bigint; // PAS planck held as a storage deposit, at most
  token: unknown; // backend-private
}

export type SendStatus = "permission" | "approving" | "signing" | "broadcasting" | "in-block" | "done";

/** A live signal between phones (statement store), never authoritative: the contract is. */
export type Signal =
  | { kind: "round"; quiz: number; round: number; closesAt: number | null } // host: round open, optional "pens down at"
  | { kind: "handed-in"; quiz: number; round: number; team: string }
  | { kind: "writing"; quiz: number; round: number; team: string; filled: number } // a team's progress, no answers
  | { kind: "away"; quiz: number; round: number; team: string; seconds: number }; // the sheet was left for another app

export interface Backend {
  readonly kind: "paseo" | "demo";
  /** The connected person's contract address (lower-case H160), or null. */
  me(): string | null;
  /** Unix seconds, in the chain's clock. */
  now(): number;
  quizCount(): Promise<number>;
  /** The whole night: quiz, teams, who handed in per opened round, masks per marked round. */
  quiz(id: number): Promise<Quiz>;
  /** One team's sealed sheet for a round (empty bytes if none). */
  sheet(quiz: number, round: number, team: string): Promise<{ sheet: Hex; commitment: Hex }>;
  /** Every team's sealed sheet for a round, in join order (empty bytes where none). The host opens them. */
  sheets(quiz: number, round: number): Promise<Hex[]>;
  /** Quizzes this account hosts or plays in, newest first (at most n), from the newest `scan` quizzes. */
  mine(who: string, n: number): Promise<Quiz[]>;
  owed(who: string): Promise<bigint>;
  /** CASH held by the connected account, when known. */
  balance(): Promise<bigint | null>;
  prepare(call: Call): Promise<Prepared>;
  send(p: Prepared, onStatus?: (s: SendStatus) => void): Promise<{ block: number; id?: number }>;
  /** Live signals for a quiz; returns an unsubscribe. A backend without the statement store polls nothing here. */
  listen(quiz: number, on: (s: Signal) => void): () => void;
  /** Publish a live signal; resolves false when the statement store isn't available. */
  signal(s: Signal): Promise<boolean>;
  /** Whether live signals work right now (statement store reached). */
  live(): boolean;
}

export class ChainError extends Error {
  constructor(message: string, readonly code: string = "unknown", readonly nothingSent = true) { super(message); }
}

export const NOT_SIGNED_IN = "The Polkadot app hasn't handed over your Pens Down account yet. If it showed an approval prompt, approve it and try again. If not, sign out of the app and back in, then reopen this page.";

/** Contract errors in plain words. Every error in PensDown.sol has a line here. */
export const ERROR_WORDS: Record<string, string> = {
  NoQuiz: "There's no quiz night with that number. Check the link with your host.",
  NotHost: "Only the night's host can do that.",
  BadSplit: "The prize split has to add up to 100%, with first place getting the most.",
  BadDeadline: "The finish-by time has to be between 1 hour and 7 days from now.",
  BadSize: "Something is out of range: 1 to 10 rounds, 1 to 16 questions, 1 to 10 players a team, and a sheet under about 900 characters.",
  Closed: "This quiz night is over: it was finished or cancelled.",
  TooLate: "Too late for that: the first round's pens are down (or the night's finish-by time has passed).",
  TooEarly: "Only the host can cancel before the finish-by time. After it, anyone can.",
  AlreadyJoined: "This account already has a team in tonight's quiz.",
  Full: "Tonight's quiz already has 24 teams, the most it takes.",
  NotTeam: "This account hasn't joined tonight's quiz.",
  NoTeams: "No team has joined yet. Open the first round once someone has.",
  WrongRound: "That isn't the round being played (or marked next). The page has been refreshed.",
  RoundNotOpen: "Pens are down for that round, so the sheet can't go in or change.",
  RoundStillOpen: "Say pens down on this round before opening the next.",
  NotSealed: "That round's pens aren't down yet.",
  AlreadyMarked: "That round is already marked.",
  BadMask: "A mark points at a question this round doesn't have.",
  NoSheet: "A team that handed in nothing can't score in that round.",
  NotAllMarked: "Mark every round before finishing the night.",
  NoCash: "The entry didn't arrive: your account doesn't hold enough CASH, or didn't allow it. Add test CASH and try again.",
  NothingOwed: "There's nothing waiting for you to collect.",
  TransferFailed: "Paseo couldn't pay that out just now, so nothing changed. Try again in a minute.",
};
