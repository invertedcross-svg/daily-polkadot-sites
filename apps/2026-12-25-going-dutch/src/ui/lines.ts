// Lines more than one screen needs: money, counts, and what to say when something did not work.

import type { Failure, Sent } from "../chain/errors.ts";
import { creditAnswer } from "../chain/host.ts";
import { FREE_AT, isFree, next, type Post } from "../domain/split.ts";

const CENT = 10_000n;
/**
 * Money in dollars and cents. What a person pays is rounded up to the cent and what comes back is
 * rounded down, so no line promises a cent too much.
 */
export function usd(units: bigint, round: "up" | "down" = "up"): string {
  const cents = round === "up" ? (units + CENT - 1n) / CENT : units / CENT, whole = cents / 100n, rest = cents % 100n;
  if (whole === 0n && rest > 0n) return `${rest}¢`;
  return `$${whole.toString().replace(/\B(?=(\d{3})+$)/g, ",")}${rest ? `.${rest.toString().padStart(2, "0")}` : ""}`;
}
/** Always with its cents, so a column of shares lines up. */
export const share = (units: bigint): string => { const c = (units + CENT - 1n) / CENT; return `$${(c / 100n).toString()}.${(c % 100n).toString().padStart(2, "0")}`; };
export const many = (n: number, one: string, more = `${one}s`): string => `${n} ${n === 1 ? one : more}`;
/** What is in a set, as "24 .glb, 1 .txt". */
export const kinds = (names: string[]): string => {
  const n = new Map<string, number>();
  for (const x of names) { const k = /\.[a-z0-9]+$/i.exec(x)?.[0].toLowerCase() ?? "other"; n.set(k, (n.get(k) ?? 0) + 1); }
  const all = [...n].sort((a, b) => b[1] - a[1]);
  return all.length > 2 ? `${all[0]![1]} ${all[0]![0]}, ${names.length - all[0]![1]} more` : all.map(([k, c]) => `${c} ${k}`).join(", ");
};
/** "Dec 13". */
export const day = (at: number): string => new Date(at * 1000).toLocaleDateString("en-US", { month: "short", day: "numeric" });
export const size = (bytes: number): string => (bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`);
/** What a row of the board says at its end: what the next person pays. */
export const priceOf = (p: Post): string => (isFree(p) ? "Free" : share(next(p)));
export const FREE = usd(FREE_AT);

/** The contract's refusals. */
const NO: Record<string, string> = {
  BadText: "One of the lines is empty or too long.",
  BadShare: "A share has to be between $1 and $25.",
  BadFile: "The files didn’t arrive whole. Post them again.",
  NoSuchPost: "There’s no set at that link.",
  AlreadyIn: "You’re in already.",
  YoursAlready: "This one is yours.",
  NotIn: "Join first.",
  NotYours: "Only the maker can do that.",
  IsClosed: "The maker ended this set.",
  IsFree: "This one is free now. No need to pay.",
  ShareMoved: "The share just changed. Look again.",
  NothingBack: "Nothing to take back yet.",
  TooMany: "Take these in two goes.",
  NoCash: "There isn’t enough money in your account.",
};

/** What happened and what to do, in one or two short sentences. */
export function trouble(f: Failure, sent: Sent = "no"): string {
  if (f.code === "photo") return `The files didn’t save. Try again. The app said: ${f.detail}.`;
  if (sent === "unknown") return "No answer yet. It may still go through, so look again first.";
  switch (f.code) {
    case "no-host": return "This works inside the Polkadot app.";
    case "no-account": return "Sign in, and say yes when the app asks.";
    case "not-allowed": return "The app isn’t allowed to send this. Allow it and try again.";
    case "declined": return "You said no, so nothing was sent.";
    case "timeout": return f.during === "files" ? "The files can’t be reached, so nothing was paid. Try again." : "No answer. Check your connection and try again.";
    case "reverted": return NO[f.name] ?? "That can’t be done now. Look again.";
    case "cash-short": return `You have ${usd(f.have, "down")}, so you’re ${usd(f.need - f.have)} short. Add money in the Polkadot app.`;
    case "fees-short": return `Your free credit for the fee isn’t here yet. Try again soon. The app said: ${creditAnswer}.`;
    case "not-deployed": case "no-contract": return "This isn’t running yet. Come back later.";
    case "dispatch": return "It was turned back, and nothing changed.";
    case "unconfirmed": case "already-sent": return "It’s already on its way. Look again in a minute.";
    case "dry-run": case "submit": case "unexpected": return "That didn’t go through. Nothing changed. Try again.";
  }
}
