// The words the page and the chat share: money, times, places in the line, and what went wrong.

import type { Failure, Sent } from "../chain/errors.ts";
import { creditAnswer } from "../chain/host.ts";
import { formatCash } from "./cash.ts";

export const money = (u: bigint): string => { const s = formatCash(u); return `$${/\.\d$/.test(s) ? `${s}0` : s}`; };

let zone: string | undefined;
/** Times are the phone's own. The sample evening is in New York, so its times are read there. */
export const readTimesIn = (place: string | undefined): void => { zone = place; };
const parts = (at: number): [number, number] => {
  const [h, m] = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: zone }).format(at * 1000).split(":").map(Number);
  return [h!, m!];
};
/** "11", "9:52": bar time, on a twelve-hour clock. */
export function clock(at: number): string {
  const [h, m] = parts(at);
  return `${h % 12 || 12}${m ? `:${String(m).padStart(2, "0")}` : ""}`;
}
/** "11 pm" */
export const clockPm = (at: number): string => `${clock(at)}\u00a0${parts(at)[0] < 12 ? "am" : "pm"}`;

/** Where a song stands in the line, counted from 0. */
export function ordinal(place: number): string {
  const n = place + 1, t = n % 100;
  return `${n}${t >= 11 && t <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th"}`;
}

/** "Priya, Lena and Sam". A person who gave no name is "someone". */
export function names(all: readonly string[], max = 3): string {
  const known = all.map((n) => n.trim()).filter(Boolean);
  const some = all.length - known.length;
  const list = [...known, ...(some === 0 ? [] : [some === 1 ? "someone" : `${some} others`])];
  const shown = list.length > max ? [...list.slice(0, max - 1), `${list.length - max + 1} more`] : list;
  return shown.length < 2 ? shown[0] ?? "" : `${shown.slice(0, -1).join(", ")} and ${shown.at(-1)}`;
}

const REFUSED: Record<string, string> = {
  NightOver: "The night is over. No more songs.",
  OwnNight: "This is your own night. Guests put the money on.",
  OutTonight: "You undid a payment tonight, so you can’t put money down again until next time.",
  NoSong: "That song isn’t on the list tonight.",
  AlreadyStarted: "That song has started, so your money can’t move now.",
  NothingThere: "There’s no money of yours on it.",
  TooLate: "The 10 minutes are over. The money is paid.",
  TooEarly: "It’s too early for that. Give it a few minutes.",
  SaidSo: "You already said so.",
  Full: "That song is full. Pick another one.",
  StillOpen: "You already have a night open.",
  BadSongs: "Check the list: 1 to 200 songs, none over 48 letters.",
  BadWords: "That name is too long.",
  BadTimes: "Pick a closing time in the next 12 hours.",
  NoCash: "The CASH didn’t move. Check what you have.",
};

/** What happened and what to do next, in one or two short lines. */
export function trouble(f: Failure, sent: Sent = "no"): string {
  if (sent === "unknown") return "It may still go through. Look at the line before you try again.";
  switch (f.code) {
    case "no-host": return "Open this in the Polkadot app to use money.";
    case "no-account": return "Sign in, and say yes when the app asks.";
    case "not-allowed": return "The app may not send for this page. Allow it, then try again.";
    case "declined": return "Nothing was sent.";
    case "timeout": return "The network took too long. Try again.";
    case "reverted": return REFUSED[f.name] ?? "It was refused. Nothing moved.";
    case "cash-short": return `That takes ${money(f.need)} and you have ${money(f.have)}.`;
    case "fees-short": return `Your free credit for the fee isn’t here yet. Try again soon. The app said: ${creditAnswer}.`;
    case "not-deployed": case "no-contract": return "The line isn’t answering. Try later.";
    case "dispatch": return "It arrived and was refused. Nothing moved.";
    case "unconfirmed": case "already-sent": return "It may still go through. Look at the line before you try again.";
    case "dry-run": case "submit": case "unexpected": return "It wasn’t accepted. Nothing was sent.";
  }
}
