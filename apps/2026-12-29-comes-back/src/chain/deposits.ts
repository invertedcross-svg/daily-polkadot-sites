// The one typed file between the product and its contract: the calls, the views read into domain
// types, the same rules for the fake, and the one live signal, a decider's yes.

import * as d from "../domain/deposit.ts";
import type { Loan, Step } from "../domain/deposit.ts";
import { readYes, yesHash, type Yes } from "../domain/link.ts";
import { ChainError } from "./errors.ts";
import type { Ctx, Rules } from "./fake.ts";
import type { Call, Contract } from "./ports.ts";
import type { SignalCodec } from "./statements.ts";

export const lockCall = (t: d.Terms): Call => ({ fn: "lock", args: [t.lender, t.decider, t.amount, BigInt(t.backAt), t.terms], takes: t.amount });
export const fineCall = (id: number): Call => ({ fn: "fine", args: [BigInt(id)] });
export const claimCall = (id: number, sum: bigint, note: string): Call => ({ fn: "claim", args: [BigInt(id), sum, note] });
export const answerCall = (id: number, sum: bigint): Call => ({ fn: "answer", args: [BigInt(id), sum] });
export const acceptCall = (id: number, offer: bigint): Call => ({ fn: "accept", args: [BigInt(id), offer] });
export const decideCall = (id: number, sum: bigint): Call => ({ fn: "decide", args: [BigInt(id), sum] });
export const backCall = (id: number): Call => ({ fn: "back", args: [BigInt(id)] });

/** A loan as the contract's view gives it. */
type Raw = Record<string, unknown>;
const STATES = ["none", "held", "claimed", "done"] as const;
const toLoan = (r: Raw): Loan => ({
  borrower: String(r.borrower).toLowerCase(), lender: String(r.lender).toLowerCase(), decider: String(r.decider).toLowerCase(),
  amount: BigInt(r.amount as bigint), backAt: Number(r.backAt), lockedAt: Number(r.lockedAt), state: STATES[Number(r.state)] as Loan["state"],
  answered: r.answered === true, claimedAt: Number(r.claimedAt), claim: BigInt(r.claim as bigint), offer: BigInt(r.offer as bigint), paid: BigInt(r.paid as bigint),
  terms: String(r.terms).toLowerCase(), note: String(r.note).toLowerCase(),
});
const toRaw = (l: Loan): Raw => ({ ...l, state: STATES.indexOf(l.state) });

export interface Mine { id: number; loan: Loan }
const PAGE = 24;
/** A person's loans in any role, newest first. */
export async function readMine(c: Contract, skip = 0): Promise<Mine[]> {
  const me = c.me();
  if (!me) return [];
  const [ids, list] = await c.read<[readonly bigint[], readonly Raw[]]>("loansOf", [me, BigInt(skip), BigInt(PAGE)]);
  return ids.map((id, i) => ({ id: Number(id), loan: toLoan(list[i]!) }));
}
export const readLoan = async (c: Contract, id: number): Promise<Loan> => toLoan(await c.read<Raw>("loan", [BigInt(id)]));
/** The loan a link was used for, or 0. */
export const readUsed = async (c: Contract, lender: string, terms: string): Promise<number> => Number(await c.read<bigint>("used", [lender, terms]));

// ---------------------------------------------------------------- the fake

export interface World { loans: Map<number, Loan>; used: Map<string, number> }
const usedKey = (lender: unknown, terms: unknown) => `${String(lender).toLowerCase()} ${String(terms).toLowerCase()}`;
const has = (l: Loan, who: string) => who !== d.NOBODY && [l.borrower, l.lender, l.decider].includes(who);

/** Puts a step's loan in place and moves its money, or reverts with the contract's error. */
function take(s: World, ctx: Ctx, id: number, step: Step): Loan {
  if (!("loan" in step)) return ctx.fail(step.error, ...(step.arg === undefined ? [] : [step.arg]));
  s.loans.set(id, step.loan);
  if (step.toLender > 0n) ctx.pay(step.loan.lender, step.toLender);
  if (step.toBorrower > 0n) ctx.pay(step.loan.borrower, step.toBorrower);
  if (step.loan.state === "done") ctx.emit("Settled", { id: BigInt(id), paid: step.toLender, returned: step.toBorrower, by: ctx.me });
  return step.loan;
}
const on = (rule: (l: Loan, args: readonly unknown[], ctx: Ctx) => Step) => (s: World, args: readonly unknown[], ctx: Ctx) => {
  const id = Number(args[0]);
  take(s, ctx, id, rule(s.loans.get(id) ?? ctx.fail("NoLoan"), args, ctx));
};

export const rules: Rules<World> = {
  initial: () => ({ loans: new Map(), used: new Map() }),
  views: {
    count: (s) => BigInt(s.loans.size),
    loan: (s, [id]) => {
      const l = s.loans.get(Number(id));
      if (!l) throw new ChainError({ code: "reverted", name: "NoLoan", args: [] });
      return toRaw(l);
    },
    loansOf: (s, [who, skip, most]) => {
      const mine = [...s.loans].filter(([, l]) => has(l, String(who).toLowerCase())).reverse().slice(Number(skip), Number(skip) + Number(most));
      return [mine.map(([id]) => BigInt(id)), mine.map(([, l]) => toRaw(l))];
    },
    used: (s, [lender, terms]) => BigInt(s.used.get(usedKey(lender, terms)) ?? 0),
  },
  calls: {
    lock: (s, [lender, decider, amount, backAt, terms], ctx) => {
      const t = { lender: String(lender).toLowerCase(), decider: String(decider).toLowerCase(), amount: amount as bigint, backAt: Number(backAt), terms: String(terms).toLowerCase() };
      const step = d.lock(t, ctx.me, ctx.now);
      const before = s.used.get(usedKey(lender, terms));
      if ("loan" in step && before) ctx.fail("LinkUsed", BigInt(before));
      const id = s.loans.size + 1;
      take(s, ctx, id, step);
      ctx.pull(t.amount, "NoCash");
      s.used.set(usedKey(lender, terms), id);
      ctx.emit("Locked", { id: BigInt(id), lender: t.lender, borrower: ctx.me, amount });
    },
    fine: on((l, _a, ctx) => d.fine(l, ctx.me)),
    claim: on((l, [, sum, note], ctx) => d.claim(l, sum as bigint, String(note), ctx.me, ctx.now)),
    answer: on((l, [, sum], ctx) => d.answer(l, sum as bigint, ctx.me)),
    accept: on((l, [, offer], ctx) => d.accept(l, offer as bigint, ctx.me)),
    decide: on((l, [, sum], ctx) => d.decide(l, sum as bigint, ctx.me, ctx.now)),
    back: on((l, _a, ctx) => d.back(l, ctx.now)),
  },
};

// ---------------------------------------------------------------- the live signal

/** The yes to an invitation, in the same form as its link. */
export interface Signal { kind: "yes"; yes: string }
export const yesSignal = (y: Yes): Signal => ({ kind: "yes", yes: yesHash(y) });
export const signals: SignalCodec<Signal> = {
  kind: (s) => s.kind,
  parse: (x) => {
    const { kind, yes } = (typeof x === "object" && x !== null ? x : {}) as Record<string, unknown>;
    if (kind !== "yes" || typeof yes !== "string" || yes.length > 400) return null;
    const y = readYes(yes);
    return y === null || y === "bad" ? null : { kind, yes };
  },
};
