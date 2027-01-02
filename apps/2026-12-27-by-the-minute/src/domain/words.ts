// The words the page and the chat share: money, times, and what went wrong.

import { creditAnswer } from "../chain/host.ts";
import type { Failure, Sent } from "../chain/errors.ts";
import { formatCash } from "./cash.ts";

export const NB = "\u00a0";
/** "$15", "$0.40", "$4.80". */
export const money = (u: bigint): string => { const s = formatCash(u); return `$${/\.\d$/.test(s) ? `${s}0` : s}`; };
export const minutes = (n: number): string => `${n}${NB}${n === 1 ? "minute" : "minutes"}`;
/** "$1 a minute, first 2 free" */
export const price = (t: { rate: bigint; free: number }): string => `${money(t.rate)} a minute${t.free ? `, first ${t.free} free` : ""}`;

let zone: string | undefined;
/** Times are the phone's own. The sample happens in New York, so its times are read there. */
export const readTimesIn = (place: string | undefined): void => { zone = place; };
/** "6:26 pm" */
export function clock(at: number): string {
  const [h, m] = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: zone }).format(at * 1000).split(":").map(Number) as [number, number];
  return `${h % 12 || 12}:${String(m).padStart(2, "0")}${NB}${h < 12 ? "am" : "pm"}`;
}

/** The time today, and the day before that: "Dec 26". */
export function when(at: number, now: number): string {
  const day = (t: number) => new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: zone }).format(t * 1000);
  return day(at) === day(now) ? clock(at) : day(at).replace(" ", NB);
}

const REFUSED: Record<string, string> = {
  Changed: "The price just changed. Look again before you ask.",
  PageClosed: "This page is closed for now.",
  OwnPage: "This is your own page.",
  InUse: "Someone is in there. Try when they’re done.",
  TooLate: "That was over 15 minutes ago, so it’s off.",
  TooEarly: "It’s still running. Nothing to do yet.",
  UsedUp: "The money is used up. Add some to go on.",
  AlreadyOver: "It’s already stopped.",
  NotRunning: "It’s already stopped.",
  NotReady: "They took it back.",
  NotAsked: "Someone else already took it.",
  NotYours: "Only the people on this page can do that.",
  AlreadyThere: "They can already answer.",
  Full: "8 people can answer a page. Remove someone first.",
  BadWords: "One of those is too long.",
  BadTerms: "Check the price.",
  BadAmount: "That doesn’t cover one minute.",
  NoCash: "The money didn’t move. Check what you have.",
};

/** What happened and what to do next, in one or two short lines. */
export function trouble(f: Failure, sent: Sent = "no"): string {
  if (sent === "unknown") return "It may still go through. Look again before you retry.";
  switch (f.code) {
    case "no-host": return "Open this in the Polkadot app to use money.";
    case "no-account": return "Sign in to the Polkadot app, and say yes when it asks.";
    case "not-allowed": return "The app may not send for this page. Allow it, then try again.";
    case "declined": return "You didn’t approve it, so nothing was sent.";
    case "timeout": return "The network took too long. Try again.";
    case "reverted": return REFUSED[f.name] ?? "It was refused. Nothing moved.";
    case "cash-short": return `That takes ${money(f.need)} and you have ${money(f.have)}.`;
    case "fees-short": return `The app’s free credit for the fee isn’t here yet. Try again soon. The app said: ${creditAnswer}.`;
    case "not-deployed": case "no-contract": return "The clock isn’t answering. Try later.";
    case "dispatch": return "It arrived and was refused. Nothing moved.";
    case "unconfirmed": case "already-sent": return "It may still go through. Look again before you retry.";
    case "dry-run": case "submit": case "unexpected": return "It wasn’t accepted. Nothing was sent.";
  }
}
