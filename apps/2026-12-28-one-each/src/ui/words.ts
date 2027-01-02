// Every failure in the product's own words: what happened, then what to do.

import type { Failure, Sent } from "../chain/errors.ts";
import { creditAnswer } from "../chain/host.ts";

const refused: Record<string, string> = {
  AlreadyIn: "You’re in this one already.",
  NotAPerson: "The Polkadot app hasn’t checked that you’re a real person. Its settings have the check.",
  NoProof: "The app didn’t answer.",
  NotOpen: "This one just closed.",
  NoneLeft: "Someone just took the last one.",
  DidNotGet: "This one went to someone else.",
  AlreadyDone: "That’s done already.",
  TooEarly: "Not yet.",
  BadTime: "That time has passed.",
  BadWords: "That’s too long.",
};
const said: Partial<Record<Failure["code"], string>> = {
  "no-host": "This needs the Polkadot app.",
  "no-account": "Sign in to the Polkadot app, and say yes when it asks for your account.",
  "not-allowed": "Try again and say yes in the app.",
  declined: "You said no in the Polkadot app. Nothing happened.",
  timeout: "The network is slow. Nothing happened.",
  "fees-short": "Your free credit for the network’s fee hasn’t arrived. Try again in a minute.",
  unconfirmed: "It may still go through. Look again soon.",
};
export function trouble(f: Failure, sent: Sent = "no"): string {
  if (f.code === "reverted") return refused[f.name] ?? "That moved on. Look again.";
  // The builder can’t sign in, so the page passes on what the app answered.
  if (f.code === "photo") return `The codes didn’t save. Try again. The app said: ${f.detail}.`;
  if (f.code === "fees-short") return `${said[f.code]} The app said: ${creditAnswer}.${f.detail ? ` ${f.detail}` : ""}`;
  return said[f.code] ?? (sent === "unknown" ? said.unconfirmed! : "The network turned it down. Try again.");
}
