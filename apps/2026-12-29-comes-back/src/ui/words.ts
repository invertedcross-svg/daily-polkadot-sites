// Every failure in the product's own words: what happened, then what to do.

import type { Failure, Sent } from "../chain/errors.ts";
import { formatCash } from "../domain/cash.ts";
import { money } from "../domain/say.ts";

const refused: Record<string, string> = {
  LinkUsed: "Someone already used this link.",
  BadDay: "That day has passed.",
  SamePerson: "That’s your own link.",
  AlreadyOver: "This one is over already.",
  AlreadyClaimed: "You’ve asked already.",
  TooLate: "The day has come.",
  TooEarly: "Not yet.",
  OfferChanged: "The offer just changed.",
  NoCash: "The money didn’t arrive.",
};
const said: Partial<Record<Failure["code"], string>> = {
  "no-host": "This needs the Polkadot app.",
  "no-account": "Sign in first, at the top right.",
  "not-allowed": "Try again and say yes in the app.",
  declined: "You said no in the Polkadot app. Nothing moved.",
  timeout: "The network is slow. Nothing moved.",
  "fees-short": "There isn’t enough for the network’s fee.",
  unconfirmed: "It may still go through. Look again soon.",
  "already-sent": "That’s on its way already.",
};
export function trouble(f: Failure, sent: Sent = "no"): string {
  if (f.code === "cash-short") return `You have ${money(f.have)} in the Polkadot app. Add ${money(f.need - f.have)} there, then try again.`;
  if (f.code === "reverted") return refused[f.name] ?? "That moved on. Look again.";
  return said[f.code] ?? (sent === "unknown" ? said.unconfirmed! : "The network turned it down. Try again.");
}
/** The exact figure for the review. */
export const cash = (units: bigint): string => `${formatCash(units)} test CASH`;
