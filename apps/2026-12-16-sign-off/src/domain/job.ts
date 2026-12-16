// The job's rules, written once and shared by the page, the chat worker, the demo and the tests.
// They mirror contracts/SignOff.sol step for step: the in-memory backend runs on them, and the
// property tests check the promises (the money always adds up, nobody can be stuck) on them.
//
// The exchange at the end is hash-locked: the first delivery commits keccak(key) for the sealed full
// files, and the rest is paid only by collect(), which must publish the key with that hash. Payment
// and the key change hands in one step, so neither side can take one without giving the other.
// This is a contingent payment (Maxwell 2011, "zero-knowledge contingent payments") in its optimistic
// form (Asokan, Schunter, Waidner 1997): the client checks the previews, and the contract only
// arbitrates time. Property 3 in job.test.ts checks it over random histories.

import { MAX_AMOUNT, split } from "./money.ts";

export type Phase = "open" | "locked" | "delivered" | "changes" | "flagged" | "released" | "paid" | "refunded" | "cancelled";
export const PHASES: readonly Phase[] = ["open", "locked", "delivered", "changes", "flagged", "released", "paid", "refunded", "cancelled"];

export const DAY = 86_400;
export const FILES_KEPT = 12 * DAY;

/** 0 none, 1 lite, 2 full, 255 not checked (the precompile didn't answer). */
export type Person = 0 | 1 | 2 | 255;

/** What create() takes, as the contract does. The words of the job are sealed (see words.ts). */
export interface Terms {
  sealedTerms: string; // hex
  items: number; // checklist lines, 1 to 8
  amount: bigint; // CASH base units (6 decimals)
  kickoffBps: number; // 0 to 5000
  deliverBy: number; // unix seconds
  rounds: number; // 0 to 5
  reviewDays: number; // 3 to 7
  turnaroundDays: number; // 1 to 7
  peopleOnly: boolean;
  inviteHash: string;
}

export interface Job extends Terms {
  id: number;
  freelancer: string; // lower-case H160
  client: string | null;
  kickoff: bigint; // CASH base units
  createdAt: number;
  deliveredAt: number;
  reviewEnds: number;
  roundsUsed: number;
  flaggedItem: number; // 1-based, 0 when none
  freelancerPerson: Person;
  clientPerson: Person;
  isFix: boolean;
  kickoffPaid: boolean;
  refundTaken: boolean;
  phase: Phase;
  clientNote: string; // hex, sealed
  keyHash: string;
  key: string | null; // published at collect
  previewCid: string;
  filesCid: string;
}

export type Action =
  | { kind: "cancel" }
  | { kind: "lock"; inviteHash: string; value: bigint; person: Person; note: string }
  | { kind: "deliver"; previewCid: string; filesCid: string; keyHash: string }
  | { kind: "askChanges" }
  | { kind: "flag"; item: number }
  | { kind: "giveBack" }
  | { kind: "signOff" }
  | { kind: "collect"; keyHashOfSecret: string; secret: string }
  | { kind: "reclaim" }
  | { kind: "reshare"; filesCid: string };

export type ErrorName =
  | "NotFreelancer" | "NotClient" | "SelfDeal" | "WrongPhase" | "NoCash" | "BadTerms" | "BadInvite"
  | "BadKey" | "TooEarly" | "TooLate" | "NoRoundsLeft" | "ChangesLeft" | "NotAPerson" | "NothingToTake";

export class RuleError extends Error {
  constructor(readonly code: ErrorName) { super(code); }
}

/** A payout made by a step: always to the caller, as the contract does. */
export interface Payout { to: string; amount: bigint; why: "kickoff" | "rest" | "refund" }

/** One line of the on-chain history (the contract's Step). */
export interface Step { kind: StepKind; detail: number; at: number; block: number }
export type StepKind = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11;
export const STEP = { written: 1, locked: 2, delivered: 3, changes: 4, flagged: 5, signedOff: 6, collected: 7, refunded: 8, refundTaken: 9, reshared: 10, cancelled: 11 } as const;

/** What a step did: the new job, a payout to the caller, and the history lines it adds. */
export interface Outcome { job: Job; payout: Payout | null; log: [StepKind, number][] }

export const ZERO = "0x" + "0".repeat(64);

const bytesOfHex = (h: string) => Math.max(0, (h.length - 2) / 2);

export function checkTerms(t: Terms, now: number): ErrorName | null {
  if (t.amount <= 0n || t.amount > MAX_AMOUNT || t.kickoffBps < 0 || t.kickoffBps > 5000 || t.rounds < 0 || t.rounds > 5) return "BadTerms";
  if (t.reviewDays < 3 || t.reviewDays > 7 || t.turnaroundDays < 1 || t.turnaroundDays > 7) return "BadTerms";
  if (t.items < 1 || t.items > 8) return "BadTerms";
  const n = bytesOfHex(t.sealedTerms);
  if (n < 31 || n > 1024 || t.inviteHash === ZERO) return "BadTerms";
  if (t.deliverBy < now + 3600 || t.deliverBy > now + 90 * DAY) return "BadTerms";
  return null;
}

export function create(id: number, t: Terms, freelancer: string, now: number, person: Person): Job {
  const bad = checkTerms(t, now);
  if (bad) throw new RuleError(bad);
  return {
    ...t, id, freelancer: freelancer.toLowerCase(), client: null, clientNote: "0x",
    kickoff: split(t.amount, t.kickoffBps).kickoff, createdAt: now, deliveredAt: 0, reviewEnds: 0, roundsUsed: 0,
    flaggedItem: 0, freelancerPerson: person, clientPerson: 255, isFix: false, kickoffPaid: false, refundTaken: false,
    phase: "open", keyHash: ZERO, key: null, previewCid: "", filesCid: "",
  };
}

/** What the client gets back when the job ends early: everything not already paid to the freelancer. */
export const refundOf = (j: Job): bigint => j.amount - (j.kickoffPaid ? j.kickoff : 0n);
export const restOf = (j: Job): bigint => j.amount - j.kickoff;

/** Apply one step by `who` at `now`. Throws RuleError exactly where the contract reverts. */
export function apply(j0: Job, who: string, a: Action, now: number): Outcome {
  const by = who.toLowerCase();
  const j: Job = { ...j0 };
  const isF = by === j.freelancer;
  const isC = j.client !== null && by === j.client;
  const fail = (e: ErrorName): never => { throw new RuleError(e); };
  switch (a.kind) {
    case "cancel":
      if (!isF) fail("NotFreelancer");
      if (j.phase !== "open") fail("WrongPhase");
      j.phase = "cancelled";
      return { job: j, payout: null, log: [[11, 0]] };
    case "lock":
      if (j.phase !== "open") fail("WrongPhase");
      if (isF) fail("SelfDeal");
      if (a.inviteHash !== j.inviteHash) fail("BadInvite");
      if (now >= j.deliverBy) fail("TooLate");
      if (bytesOfHex(a.note) > 256) fail("BadTerms");
      if (j.peopleOnly && (a.person === 0 || a.person === 255)) fail("NotAPerson");
      if (a.value !== j.amount) fail("NoCash"); // the contract pulls exactly the job's amount of CASH
      j.client = by;
      j.clientPerson = a.person;
      j.clientNote = a.note;
      j.phase = "locked";
      return { job: j, payout: null, log: [[2, a.person]] };
    case "deliver": {
      if (!isF) fail("NotFreelancer");
      const ph = j.phase;
      if (ph !== "locked" && ph !== "changes" && ph !== "flagged") fail("WrongPhase");
      if (now > j.deliverBy) fail("TooLate");
      if (!a.previewCid || a.previewCid.length > 128 || !a.filesCid || a.filesCid.length > 128 || a.keyHash === ZERO) fail("BadTerms");
      if (j.keyHash !== ZERO && a.keyHash !== j.keyHash) fail("BadKey");
      j.previewCid = a.previewCid;
      j.filesCid = a.filesCid;
      j.keyHash = a.keyHash;
      j.isFix = ph === "flagged";
      j.deliveredAt = now;
      j.reviewEnds = now + j.reviewDays * DAY;
      j.phase = "delivered";
      let payout: Payout | null = null;
      if (!j.kickoffPaid) {
        j.kickoffPaid = true;
        if (j.kickoff > 0n) payout = { to: by, amount: j.kickoff, why: "kickoff" };
      }
      return { job: j, payout, log: [[3, j.isFix ? 1 : 0]] };
    }
    case "askChanges":
      if (!isC) fail("NotClient");
      if (j.phase !== "delivered") fail("WrongPhase");
      if (now >= j.reviewEnds) fail("TooLate");
      if (j.isFix || j.roundsUsed >= j.rounds) fail("NoRoundsLeft");
      j.roundsUsed += 1;
      j.deliverBy = now + j.turnaroundDays * DAY;
      j.phase = "changes";
      return { job: j, payout: null, log: [[4, j.roundsUsed]] };
    case "flag":
      if (!isC) fail("NotClient");
      if (j.phase !== "delivered") fail("WrongPhase");
      if (now >= j.reviewEnds) fail("TooLate");
      if (j.roundsUsed < j.rounds) fail("ChangesLeft");
      if (a.item < 1 || a.item > j.items) fail("BadTerms");
      j.flaggedItem = a.item;
      if (j.isFix) {
        j.phase = "refunded";
        j.refundTaken = true;
        const back = restOf(j);
        return { job: j, payout: back > 0n ? { to: by, amount: back, why: "refund" } : null, log: [[5, a.item], [8, 1], [9, 0]] };
      }
      j.deliverBy = now + j.turnaroundDays * DAY;
      j.phase = "flagged";
      return { job: j, payout: null, log: [[5, a.item]] };
    case "giveBack":
      if (!isF) fail("NotFreelancer");
      if (!["locked", "delivered", "changes", "flagged"].includes(j.phase)) fail("WrongPhase");
      j.phase = "refunded";
      return { job: j, payout: null, log: [[8, 2]] };
    case "signOff":
      if (!isC) fail("NotClient");
      if (j.phase !== "delivered") fail("WrongPhase");
      j.phase = "released";
      return { job: j, payout: null, log: [[6, 0]] };
    case "collect": {
      if (!isF) fail("NotFreelancer");
      if (j.phase === "delivered") { if (now < j.reviewEnds) fail("TooEarly"); }
      else if (j.phase !== "released") fail("WrongPhase");
      if (now > j.deliveredAt + FILES_KEPT) fail("TooLate");
      if (a.keyHashOfSecret !== j.keyHash) fail("BadKey");
      j.key = a.secret;
      j.phase = "paid";
      const rest = restOf(j);
      return { job: j, payout: rest > 0n ? { to: by, amount: rest, why: "rest" } : null, log: [[7, 0]] };
    }
    case "reclaim": {
      if (!isC) fail("NotClient");
      const ph = j.phase;
      const log: [StepKind, number][] = [];
      if (ph === "locked" || ph === "changes" || ph === "flagged") {
        if (now <= j.deliverBy) fail("TooEarly");
        j.phase = "refunded";
        log.push([8, 3]);
      } else if (ph === "delivered" || ph === "released") {
        if (now <= j.deliveredAt + FILES_KEPT) fail("TooEarly");
        j.phase = "refunded";
        log.push([8, 4]);
      } else if (ph !== "refunded") fail("WrongPhase");
      if (j.refundTaken) fail("NothingToTake");
      j.refundTaken = true;
      log.push([9, 0]);
      const back = refundOf(j);
      return { job: j, payout: back > 0n ? { to: by, amount: back, why: "refund" } : null, log };
    }
    case "reshare":
      if (!isF) fail("NotFreelancer");
      if (j.phase !== "paid") fail("WrongPhase");
      if (!a.filesCid || a.filesCid.length > 128) fail("BadTerms");
      j.filesCid = a.filesCid;
      return { job: j, payout: null, log: [[10, 0]] };
  }
}

/** Has every penny of this job reached its final owner? */
export function settled(j: Job): boolean {
  return j.phase === "paid" || j.phase === "cancelled" || (j.phase === "refunded" && j.refundTaken);
}

/** The earliest time at which someone (and who) can end the job alone, from any unfinished phase. */
export function exitFor(j: Job, now: number): { who: "freelancer" | "client"; at: number } | null {
  const filesGone = j.deliveredAt + FILES_KEPT;
  switch (j.phase) {
    case "open": return { who: "freelancer", at: j.createdAt }; // cancel any time
    case "locked": case "changes": case "flagged": return { who: "client", at: j.deliverBy + 1 };
    case "delivered": return now > filesGone ? { who: "client", at: filesGone + 1 } : { who: "freelancer", at: j.reviewEnds };
    case "released": return now > filesGone ? { who: "client", at: filesGone + 1 } : { who: "freelancer", at: j.deliveredAt };
    case "refunded": return j.refundTaken ? null : { who: "client", at: 0 };
    default: return null;
  }
}
