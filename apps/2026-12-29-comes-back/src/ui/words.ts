// Every failure in the product's own words: what happened, then what to do.

import type { Failure, Sent } from "../chain/errors.ts";
import { creditAnswer } from "../chain/host.ts";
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
  "no-account": "Sign in to the Polkadot app, and say yes when it asks for your account.",
  "not-allowed": "Try again and say yes in the app.",
  declined: "You said no in the Polkadot app. Nothing moved.",
  timeout: "The network is slow. Nothing moved.",
  "fees-short": "Your free credit for the network’s fee hasn’t arrived. Try again in a minute.",
  unconfirmed: "It may still go through. Look again soon.",
  "already-sent": "That’s on its way already.",
};
export function trouble(f: Failure, sent: Sent = "no"): string {
  if (f.code === "cash-short") return `You have ${money(f.have)} in the Polkadot app. Add ${money(f.need - f.have)} there, then try again.`;
  if (f.code === "reverted") return refused[f.name] ?? "That moved on. Look again.";
  // The builder can’t sign in, so the page passes on what the app answered.
  if (f.code === "photo") return `The photo didn’t save. Try again. The app said: ${f.detail}.`;
  if (f.code === "fees-short") return `${said[f.code]} The app said: ${creditAnswer}.${f.detail ? ` ${f.detail}` : ""}`;
  return said[f.code] ?? (sent === "unknown" ? said.unconfirmed! : "The network turned it down. Try again.");
}
/** The exact figure for the review. */
export const cash = (units: bigint): string => `${formatCash(units)} test CASH`;
