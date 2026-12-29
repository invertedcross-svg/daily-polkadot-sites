// The rules of one deposit, pure and the same as contracts/ComesBack.sol. The fake contract runs on
// these, so the sample, the chat's tests and the screens all follow them.

export const NOBODY = "0x0000000000000000000000000000000000000000";
/** Seconds the borrower has before the decider may go ahead without an answer. */
export const ANSWER = 2 * 86400;
/** Seconds a claim lives. Unsettled, its money is the borrower's again. */
export const SETTLE = 7 * 86400;
export const LONGEST = 400 * 86400;

export interface Loan {
  borrower: string;
  lender: string;
  /** NOBODY when only the borrower's yes can pay. */
  decider: string;
  amount: bigint;
  /** Unix seconds. */
  backAt: number;
  lockedAt: number;
  state: "held" | "claimed" | "done";
  answered: boolean;
  claimedAt: number;
  /** What the lender asks for, what the borrower offers, and what the lender got. */
  claim: bigint;
  offer: bigint;
  paid: bigint;
  terms: string;
  note: string;
}

/** The loan after a step, and what the step sends where. Or the contract's error, with its number. */
export type Step = { loan: Loan; toLender: bigint; toBorrower: bigint } | { error: string; arg?: bigint };
const no = (error: string, arg?: bigint): Step => ({ error, arg });

export interface Terms { lender: string; decider: string; amount: bigint; backAt: number; terms: string }

export function lock(t: Terms, me: string, now: number): Step {
  if (t.amount <= 0n) return no("NoAmount");
  if (t.backAt <= now || t.backAt > now + LONGEST) return no("BadDay");
  if (t.lender === NOBODY || t.lender === me || t.decider === me || t.decider === t.lender) return no("SamePerson");
  return {
    loan: { ...t, borrower: me, lockedAt: now, state: "held", answered: false, claimedAt: 0, claim: 0n, offer: 0n, paid: 0n, note: `0x${"00".repeat(32)}` },
    toLender: 0n, toBorrower: 0n,
  };
}

/** What is still in there. */
export const inside = (l: Loan): bigint => (l.state === "done" ? 0n : l.state === "claimed" ? l.claim : l.amount);

const end = (l: Loan, toLender: bigint): Step => ({ loan: { ...l, state: "done", paid: toLender }, toLender, toBorrower: inside(l) - toLender });
const asked = (l: Loan): Step | null => (l.state === "done" ? no("AlreadyOver") : l.state === "held" ? no("NoClaim") : null);

export function fine(l: Loan, me: string): Step {
  if (l.state === "done") return no("AlreadyOver");
  return me === l.lender ? end(l, 0n) : no("NotYours");
}

export function claim(l: Loan, sum: bigint, note: string, me: string, now: number): Step {
  if (l.state === "done") return no("AlreadyOver");
  if (me !== l.lender) return no("NotYours");
  if (l.state === "claimed") return no("AlreadyClaimed");
  if (sum <= 0n) return no("NoAmount");
  if (sum > l.amount) return no("TooMuch");
  if (now >= l.backAt) return no("TooLate");
  return { loan: { ...l, state: "claimed", claim: sum, note, claimedAt: now }, toLender: 0n, toBorrower: l.amount - sum };
}

export function answer(l: Loan, sum: bigint, me: string): Step {
  const bad = asked(l);
  if (bad) return bad;
  if (me !== l.borrower) return no("NotYours");
  if (sum > l.claim) return no("TooMuch");
  const next = { ...l, answered: true, offer: sum };
  return sum === l.claim ? end(next, sum) : { loan: next, toLender: 0n, toBorrower: 0n };
}

export function accept(l: Loan, offer: bigint, me: string): Step {
  const bad = asked(l);
  if (bad) return bad;
  if (me !== l.lender) return no("NotYours");
  return l.answered && offer === l.offer ? end(l, offer) : no("OfferChanged", l.offer);
}

export function decide(l: Loan, sum: bigint, me: string, now: number): Step {
  const bad = asked(l);
  if (bad) return bad;
  if (me !== l.decider) return no("NotYours");
  if (sum > l.claim) return no("TooMuch");
  if (!l.answered && now < l.claimedAt + ANSWER) return no("TooEarly", BigInt(l.claimedAt + ANSWER));
  if (now >= l.claimedAt + SETTLE) return no("TooLate");
  return end(l, sum);
}

/** When what is inside becomes the borrower's again. */
export const dueAt = (l: Loan): number => (l.state === "claimed" ? l.claimedAt + SETTLE : l.backAt);

export function back(l: Loan, now: number): Step {
  if (l.state === "done") return no("AlreadyOver");
  return now < dueAt(l) ? no("TooEarly", BigInt(dueAt(l))) : end(l, 0n);
}

// ---------------------------------------------------------------- what a person sees

export type Role = "lender" | "borrower" | "decider" | "other";
export const roleOf = (l: Loan, me: string | null): Role =>
  (me === l.lender ? "lender" : me === l.borrower ? "borrower" : me !== null && me !== NOBODY && me === l.decider ? "decider" : "other");

/**
 * Where a loan stands. "due": the money is the borrower's again and only has to be sent. "asked":
 * the lender wants some and the borrower has not answered. "open": answered with less, not settled.
 */
export type Stage = "held" | "due" | "asked" | "open" | "done";
export function stageOf(l: Loan, now: number): Stage {
  if (l.state === "done") return "done";
  if (now >= dueAt(l)) return "due";
  return l.state === "held" ? "held" : l.answered ? "open" : "asked";
}

/** Whether this person is the one the loan waits for. */
export function waitsFor(l: Loan, role: Role, now: number): boolean {
  switch (stageOf(l, now)) {
    case "due": return role === "borrower";
    case "asked": return role === "borrower" || (role === "decider" && now >= l.claimedAt + ANSWER);
    case "open": return role === "decider" || (role === "lender" && l.offer > 0n);
    default: return false;
  }
}

/** How far a loan is through its time, 0 to 1. */
export function gone(l: Loan, now: number): number {
  const from = l.state === "claimed" ? l.claimedAt : l.lockedAt;
  const all = dueAt(l) - from;
  return all <= 0 ? 1 : Math.min(1, Math.max(0, (now - from) / all));
}
