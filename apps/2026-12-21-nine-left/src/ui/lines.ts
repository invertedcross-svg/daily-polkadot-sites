// Lines more than one screen needs: money, and what to say when something did not work.

import { formatCash, UNIT } from "../domain/cash.ts";
import type { Terms } from "../domain/pack.ts";
import { word } from "../domain/words.ts";
import type { Failure, Sent } from "../chain/errors.ts";

export const usd = (units: bigint): string => `$${formatCash(units)}`;
export const many = (n: number, one: string, more = `${one}s`): string => `${n} ${n === 1 ? one : more}`;

/** The largest words on the page. The two longest numbers are written as figures, so they fit. */
export const leftWords = (n: number): string => `${n > 10 ? n : word(n)} left`;
export const each = (t: Terms): string => { const one = usd(t.price / BigInt(t.count)); return one.length > 4 ? one : `${one} each`; };

/** The contract's refusals. */
const NO: Record<string, string> = {
  AlreadyTeaching: "You already have a page.",
  NotTeaching: "Only the teacher can do that.",
  BadTerms: "One class costs at least its share of the pack, and no more than all of it.",
  BadText: "One of the names is empty or too long.",
  BadTime: "That time has passed, or it’s too far ahead.",
  TooSoon: "Time away starts 60 days or more after the last one.",
  HasStopped: "This teacher has stopped.",
  NoSuchTeacher: "Nobody teaches at this link.",
  NoSuchClass: "That class isn’t there.",
  TermsChanged: "The price just changed. Look again.",
  AlreadyOpen: "You still have classes left here.",
  NoPack: "You have no classes left here.",
  PackEnded: "These classes have run out. Take back what’s left.",
  ClassOff: "This class was called off.",
  DoorShut: "The door isn’t open now.",
  AlreadyIn: "You’re already in.",
  Full: "The room is full.",
  Closed: "That’s already done.",
  NoCash: "There isn’t enough money in your account.",
};

/** What happened and what to do, in one or two short sentences. */
export function trouble(f: Failure, sent: Sent = "no"): string {
  if (sent === "unknown") return "No answer yet. It may still go through, so look again first.";
  switch (f.code) {
    case "no-host": return "This works inside the Polkadot app.";
    case "no-account": return "Sign in to the Polkadot app first.";
    case "not-allowed": return "The app isn’t allowed to send this. Allow it and try again.";
    case "declined": return "You said no in the app, so nothing was sent.";
    case "timeout": return "No answer. Check your connection and try again.";
    case "reverted": return NO[f.name] ?? "That can’t be done now. Look again.";
    case "cash-short": return `You have ${usd(f.have)}, and this takes ${usd(f.need)}. Add money, then try again.`;
    case "fees-short": return "Your account can’t cover the fee yet. Try again in a minute.";
    case "not-deployed": case "no-contract": return "This isn’t running yet. Come back later.";
    case "dispatch": return "It was turned back, and nothing changed.";
    case "unconfirmed": case "already-sent": return "It’s already on its way. Look again in a minute.";
    case "dry-run": case "submit": case "unexpected": return "That didn’t go through. Nothing changed. Try again.";
  }
}
