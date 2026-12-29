// Names, sums and days inside sentences, the same on the page and in the chat.

import { formatCash } from "./cash.ts";
import type { Loan, Role } from "./deposit.ts";
import type { Book } from "../state/book.ts";
import { known, nameOf } from "../state/book.ts";

export const money = (units: bigint): string => `$${formatCash(units)}`;
/** "Leo’s", "James’". */
export const whose = (name: string): string => `${name}\u2019${/s$/i.test(name) ? "" : "s"}`;
export const capital = (s: string): string => s.slice(0, 1).toUpperCase() + s.slice(1);

export interface Names { thing: string; lender: string; borrower: string; decider: string; /** Whether this phone has the link. */ sure: boolean }
/** Who and what a loan is about, as this phone knows it. Without the link: the sums, and plain words. */
export function namesOf(b: Book, l: Loan): Names {
  const o = known(b, l.terms)?.offer;
  if (o) return { thing: o.thing, lender: o.from, borrower: o.to, decider: o.judge, sure: true };
  return { thing: "the loan", lender: nameOf(b, l.lender) ?? "the lender", borrower: "the borrower", decider: nameOf(b, l.decider) ?? "the person you picked", sure: false };
}
/** Whether the money went down on the terms of the link. Anyone can name a link and lock something else. */
export function asAgreed(b: Book, l: Loan): boolean {
  const o = known(b, l.terms)?.offer;
  return !o || (o.amount === l.amount && o.backAt === l.backAt && o.lender === l.lender && o.decider === l.decider);
}
/** The other person, from where someone stands. */
export const other = (n: Names, role: Role): string => (role === "lender" ? n.borrower : n.lender);
