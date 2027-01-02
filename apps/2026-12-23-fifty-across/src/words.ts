// The product's own words that more than one screen needs, and the chat too. No DOM.

import type { Failure, Sent } from "./chain/errors.ts";
import { creditAnswer } from "./chain/host.ts";
import type { Listing } from "./chain/fifty.ts";
import site from "../site.json" with { type: "json" };
import { formatCash, UNIT } from "./domain/cash.ts";

/** "50¢", "$1.25", "$18.45". Fractions of a cent are written out. */
export function money(units: bigint): string {
  if (units < UNIT && units % 10_000n === 0n) return `${units / 10_000n}¢`;
  const s = formatCash(units);
  return `$${/\.\d$/.test(s) ? `${s}0` : s}`;
}
/** "Dev" from "Dev Malhotra". Any other shape of name stays whole. */
export const first = (name: string): string => (TWO_NAMES.test(name) && name !== site.displayName ? name.split(" ")[0]! : name);
// From a string, because the worker's bundle has to be ASCII and a pattern written as one is not escaped.
const TWO_NAMES = new RegExp("^\\p{Lu}[\\p{L}’'-]+ \\p{Lu}[\\p{L}’'.-]*$", "u");
const ENDS: Record<number, string> = { 1: "st", 2: "nd", 3: "rd" };
export const nth = (n: number): string => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : ENDS[n % 10] ?? "th"}`;
export const count = (n: number, one: string, many = `${one}s`): string => `${n} ${n === 1 ? one : many}`;
export function lasted(seconds: number): string {
  const m = Math.max(1, Math.round(seconds / 60));
  return m < 120 ? count(m, "minute") : m < 2880 ? count(Math.round(m / 60), "hour") : count(Math.round(m / 1440), "day");
}
export const day = (at: number): string => new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" }).format(at * 1000);

const REVERTS: Record<string, string> = {
  OffTheShelf: "The maker has taken it off sale.",
  YoursAlready: "This puzzle is already yours.",
  NoCash: "The CASH didn’t arrive.",
  NotOpened: "This account hasn’t opened it.",
  SignedAlready: "You’ve already signed this one.",
  GridNotFinished: "A letter is still wrong.",
  BadName: "Names can be 32 letters at most.",
  BadTitle: "The title is empty or too long.",
  BadPrice: "Prices run from 1¢ to $20.",
  BadShare: "The share has to be less than the price.",
};

/** Why something didn’t happen, in one line. */
export function why(f: Failure): string {
  switch (f.code) {
    case "no-host": return "Paying needs the Polkadot app.";
    case "no-account": return "Sign in to the Polkadot app, and say yes when it asks for your account.";
    case "not-allowed": return "The app isn’t allowed to send for this site.";
    case "photo": return `The puzzle’s file didn’t save. Try again. The app said: ${f.detail}.`;
    case "declined": return "You turned it down in the app.";
    case "timeout": return "The network isn’t answering.";
    case "reverted": return REVERTS[f.name] ?? "The network refused it.";
    case "cash-short": return `This account holds ${money(f.have)}.`;
    case "fees-short": return `The app’s free credit for the fee hasn’t arrived. Try again in a minute. The app said: ${creditAnswer}.`;
    case "not-deployed":
    case "no-contract": return "The shop isn’t open yet.";
    case "unconfirmed":
    case "already-sent": return "It’s still on its way.";
    case "dry-run":
    case "dispatch":
    case "submit":
    case "unexpected": return "The app or the network gave an answer we can’t read.";
  }
}
/** What a failed payment means for the money. */
export const outcome = (l: Pick<Listing, "price">, sent: Sent): string =>
  (sent === "unknown" ? `The ${money(l.price)} may still go through.` : `The ${money(l.price)} didn’t go. Nothing left your account.`);
