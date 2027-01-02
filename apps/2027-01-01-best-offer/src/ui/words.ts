// Every failure in the product's own words: what happened, then what to do.

import type { Failure, Sent } from "../chain/errors.ts";
import { creditAnswer } from "../chain/host.ts";
import { money } from "../domain/say.ts";

const refused: Record<string, string> = {
  TooLate: "That time has passed.",
  TooEarly: "Not yet.",
  AlreadyOver: "This one is over already.",
  Full: "It has 40 offers. That’s all it takes.",
  OwnThing: "That’s your own thing.",
  NoCash: "The money didn’t arrive.",
  BadTime: "Pick a later time.",
};
const said: Partial<Record<Failure["code"], string>> = {
  "no-host": "This needs the Polkadot app.",
  "no-account": "Sign in to the Polkadot app, and say yes when it asks for your account.",
  "not-allowed": "Try again, and say yes when the Polkadot app asks.",
  declined: "You said no, so nothing happened.",
  timeout: "The network is slow. Nothing happened.",
  "fees-short": "Your free credit for the network’s fee hasn’t arrived. Try again in a minute.",
  unconfirmed: "It may still go through. Look again soon.",
  "already-sent": "That’s on its way already.",
};
export function trouble(f: Failure, sent: Sent = "no"): string {
  if (f.code === "cash-short") return `You have ${money(f.have)}. Add ${money(f.need - f.have)} in the Polkadot app first.`;
  if (f.code === "reverted") return refused[f.name] ?? "That moved on. Look again.";
  if (f.code === "photo") return `The photo didn’t save. Try again. The app said: ${f.detail}.`;
  // No check can see why the app gives no credit, so the page passes on what the app said.
  if (f.code === "fees-short") return `${said[f.code]} The app said: ${creditAnswer}.${f.detail ? ` ${f.detail}` : ""}`;
  return said[f.code] ?? (sent === "unknown" ? said.unconfirmed! : "The network turned it down. Try again.");
}
/** The figure for the review. It is CASH on a test network, and nobody should take it for dollars. */
export const cash = (units: bigint): string => `${money(units)} in test money`;
