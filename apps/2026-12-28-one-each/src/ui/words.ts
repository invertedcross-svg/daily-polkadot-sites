// Every failure in the product's own words: what happened, then what to do.

import type { Failure, Sent } from "../chain/errors.ts";

const refused: Record<string, string> = {
  AlreadyIn: "You’re in this one already.",
  NotAPerson: "The Polkadot app hasn’t checked that you’re a real person. Its settings have the check.",
  NoProof: "The app didn’t answer. Try again.",
  NotOpen: "This one just closed.",
  NoneLeft: "Someone just took the last one.",
  DidNotGet: "This one went to someone else.",
  AlreadyDone: "That’s done already.",
  TooEarly: "Not yet. Try again in a moment.",
  BadTime: "That time has passed. Pick a later one.",
  BadWords: "That’s too long. Use fewer words.",
};
const said: Partial<Record<Failure["code"], string>> = {
  "no-host": "This needs the Polkadot app.",
  "no-account": "Sign in to the Polkadot app first.",
  "not-allowed": "The app isn’t allowed to send. Try again and say yes.",
  declined: "You said no in the Polkadot app. Nothing happened.",
  timeout: "The network is slow. Nothing happened.",
  "fees-short": "There isn’t enough for the network’s fee.",
  unconfirmed: "It may still go through. Look again in a minute.",
};
export function trouble(f: Failure, sent: Sent = "no"): string {
  if (f.code === "reverted") return refused[f.name] ?? "That moved on. Look again.";
  return said[f.code] ?? (sent === "unknown" ? said.unconfirmed! : "The network turned it down. Try again.");
}
