// How the page and the chat write money, times and refusals: one voice, one format.

import type { Failure, Sent } from "../chain/errors.ts";
import { creditAnswer } from "../chain/host.ts";
import { formatCash } from "./cash.ts";

/** "$8.00". Always cents, and more places only when an amount has them. */
export function usd(units: bigint): string {
  const s = formatCash(units);
  return `$${s.includes(".") ? s : `${s}.00`}`;
}

let zone: string | undefined;
/** The sample is told in its market's own time. Real sales use the phone's. */
export const useZone = (z: string | undefined) => { zone = z; };
const NBSP = "\u00a0";
/** "1:27 pm" */
export function clock(at: number): string {
  const s = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZone: zone }).format(new Date(at * 1000));
  return s.replace(/[\s\u202f]*([AP])M$/, (_, x: string) => `${NBSP}${x.toLowerCase()}m`);
}
/** "Saturday" */
export const weekday = (at: number) => new Intl.DateTimeFormat("en-US", { weekday: "long", timeZone: zone }).format(new Date(at * 1000));
/** "Dec 19" */
export const date = (at: number) => new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: zone }).format(new Date(at * 1000));
/** "0:22", "12:05" */
export const countdown = (seconds: number) => `${Math.floor(Math.max(0, seconds) / 60)}:${String(Math.max(0, seconds) % 60).padStart(2, "0")}`;
/** What the phone says at the minute someone asked for, set by the page or the chat. */
export const lowNote = (stall: string, price: bigint) => `Last Bunch: ${stall} is at ${usd(price)} now, if any are left.`;
export const bunches = (n: number) => `${n} ${n === 1 ? "bunch" : "bunches"}`;

/** What went wrong and what to do next. */
export function trouble(f: Failure, sent: Sent = "no"): string {
  if (sent === "unknown") return "It may still go through. Check again in a minute before you retry.";
  switch (f.code) {
    case "reverted": return refusals[f.name] ?? "The sale just changed. Check it, then try again.";
    case "cash-short": return `You have ${usd(f.have)} and this takes ${usd(f.need)}. Add test CASH first.`;
    case "fees-short": return `Your free credit for the fee isn’t here yet. Try again soon. The app said: ${creditAnswer}.`;
    case "declined": return "Your money never moved.";
    case "not-allowed": return "The app isn’t letting us send. Allow it, then try again.";
    case "no-account": return "Sign in, and say yes when the app asks.";
    case "no-host": return "Open this in the Polkadot app to pay.";
    case "timeout": return "The network is slow. Try again.";
    case "dispatch": return "It didn’t go through. Your money never moved.";
    case "already-sent": case "unconfirmed": return "It may still go through. Check again in a minute.";
    case "not-deployed": case "no-contract": return "The till isn’t answering. Try again later.";
    case "dry-run": case "submit": case "unexpected": return "It wasn’t accepted. Try again.";
  }
}
const refusals: Record<string, string> = {
  NotRunning: "The last bunch just went. Your money never moved.",
  OneEach: "You already have a bunch here. It’s one each.",
  OwnStall: "This is your own stall.",
  Parted: "You took your money back here once, so this stall is closed to you.",
  PriceMoved: "The price changed. Check it, then try again.",
  StillFalling: "The price is still falling. Collect when it stops.",
  AlreadyDone: "That’s already done.",
  TooLate: "Collecting is over for this sale.",
  TooEarly: "Collecting isn’t over yet.",
  SomebodyThere: "Someone was just served, so the stall is there. Refunds open 15 minutes after the last one.",
  NotThatMany: "There aren’t that many left.",
  NothingToSettle: "Everyone has been paid.",
  NoCash: "There isn’t enough test CASH. Your money never moved.",
  BadTimes: "That closing time has passed. Pick a later one.",
  BadPrice: "Start higher than the lowest price.",
  BadWords: "A name is missing or too long.",
  NoSale: "This stall isn’t here.",
};
