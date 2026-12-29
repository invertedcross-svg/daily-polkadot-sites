// Every failure in the product's own words: what happened, then what to do.

import type { Failure, Sent } from "../chain/errors.ts";
import { formatCash } from "../domain/cash.ts";
import { money } from "../domain/say.ts";

const refused: Record<string, string> = {
  LinkUsed: "Someone already used this link. Ask for a new one.",
  BadDay: "That day has passed. Ask for a new link.",
  SamePerson: "You can’t lend to yourself. Send the link instead.",
  AlreadyOver: "This one is over already.",
  AlreadyClaimed: "You’ve asked already.",
  TooLate: "The day has come, so the money is theirs again.",
  TooEarly: "Not yet. Look again on the day.",
  OfferChanged: "The offer just changed. Look again.",
  NoCash: "The money didn’t arrive, so nothing started.",
};
const said: Partial<Record<Failure["code"], string>> = {
  "no-host": "This needs the Polkadot app.",
  "no-account": "Sign in first, at the top right of the page.",
  "not-allowed": "The app isn’t allowed to send. Try again and say yes.",
  declined: "You said no in the Polkadot app. Nothing moved.",
  timeout: "The network is slow. Nothing moved.",
  "fees-short": "There isn’t enough for the network’s fee.",
  unconfirmed: "It may still go through. Look again in a minute.",
  "already-sent": "That’s on its way already.",
};
export function trouble(f: Failure, sent: Sent = "no"): string {
  if (f.code === "cash-short") return `You have ${money(f.have)} in the Polkadot app. Add ${money(f.need - f.have)} there, then try again.`;
  if (f.code === "reverted") return refused[f.name] ?? "That moved on. Look again.";
  return said[f.code] ?? (sent === "unknown" ? said.unconfirmed! : "The network turned it down. Try again.");
}
/** The exact figure for the review. */
export const cash = (units: bigint): string => `${formatCash(units)} test CASH`;
