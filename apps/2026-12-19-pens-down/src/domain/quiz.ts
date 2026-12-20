// The quiz night as the screens and the chat see it, decoded from the PensDown contract (or the
// demo's fake). Pure data: no DOM, no SDK, no clock.

export type Hex = `0x${string}`;

export type QuizState = "open" | "finished" | "cancelled";

export interface Team {
  index: number; // join order, 0-based: the contract's masks and payouts use this order
  who: string; // lower-case H160; for a paper team, the host's
  name: string;
  players: number;
  score: number;
  paper: boolean; // playing on paper: the host paid its entry in and marks it by hand
}

export interface Quiz {
  id: number;
  host: string; // lower-case H160
  name: string;
  entryPerHead: bigint; // CASH base units (6 decimals)
  rounds: number;
  questions: number; // per round
  splitBps: [number, number, number];
  hostKey: Hex; // the host's X25519 public key, 32 bytes
  finishBy: number; // unix seconds
  currentRound: number; // 0 before round 1 opens
  roundOpen: boolean;
  markedRounds: number;
  state: QuizState;
  pot: bigint;
  teams: Team[];
  /** Per round (index 0 = round 1), which teams handed in, in join order. Rounds not yet opened are absent. */
  handedIn: boolean[][];
  /** Per marked round (index 0 = round 1), the masks in join order. Bit q is question q + 1. */
  masks: number[][];
}

/** Where the night is, for the screens. */
export type Phase =
  | { kind: "joining" } // no round opened yet
  | { kind: "writing"; round: number } // a round is open
  | { kind: "marking"; round: number } // pens down, that round not yet marked (the next may not be open)
  | { kind: "between"; round: number } // round marked, next not opened
  | { kind: "ready-to-finish" } // every round marked
  | { kind: "finished" }
  | { kind: "cancelled" };

export function phaseOf(q: Quiz): Phase {
  if (q.state === "finished") return { kind: "finished" };
  if (q.state === "cancelled") return { kind: "cancelled" };
  if (q.currentRound === 0) return { kind: "joining" };
  if (q.roundOpen) return { kind: "writing", round: q.currentRound };
  if (q.markedRounds < q.currentRound) return { kind: "marking", round: q.markedRounds + 1 };
  if (q.markedRounds >= q.rounds) return { kind: "ready-to-finish" };
  return { kind: "between", round: q.currentRound };
}

/** The round the host should mark next, if any (marking may run while the next round is open). */
export function nextToMark(q: Quiz): number | null {
  const sealed = q.roundOpen ? q.currentRound - 1 : q.currentRound;
  return q.markedRounds < sealed ? q.markedRounds + 1 : null;
}

/** A team's answers for one round, as written. answers[i] is question i + 1 ("" = left blank). */
export interface Sheet {
  quiz: number;
  round: number;
  team: string; // H160 of the team's account
  answers: string[];
}
