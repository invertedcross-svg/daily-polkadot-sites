// Everything the page says, and how it says a time.

import type { Failure, Sent } from "./chain/errors.ts";
import { creditAnswer } from "./chain/host.ts";
import type { Fault } from "./domain/record.ts";
import { isLunch, other, owed, when as happened, type Kind, type Line, type Lunch, type Shift } from "./domain/shifts.ts";
import type { Problem } from "./state/book.ts";

/** The notification at her usual lunch time. */
export const BELL = "Clocked On: did you get your lunch?";

/** Lines more than one screen says. */
export const SAY = {
  name: "Add your name first.",
  copied: "Copied.",
  uncopied: "That didn’t copy. Try again.",
  saved: "Look for clocked-on.txt in your downloads.",
  asks: "You’ll be asked each shift.",
  remind: "Remind me",
  start: "Start my log",
  mine: "Open my log",
  wiped: "This test log can be wiped",
  wrong: "Mistake?",
  save: "Save a copy",
  open: "Open clocked-on.txt",
} as const;

export const LABELS = { "no-lunch": "No lunch", "got-lunch": "Got lunch", out: "Clock out", in: "Clock in" } as const;

/** 390 is "6 h 30". No-break spaces, so it never splits. */
export const total = (minutes: number): string => {
  const h = Math.floor(minutes / 60), m = minutes % 60;
  return m === 0 ? `${h}\u00a0h` : h === 0 ? `${m}\u00a0min` : `${h}\u00a0h\u00a0${m}`;
};

/** 390 is "6 hours 30", for the middle of a sentence. */
export const spoken = (minutes: number): string => {
  const h = Math.floor(minutes / 60), m = minutes % 60;
  const hours = `${h}\u00a0${h === 1 ? "hour" : "hours"}`;
  return h === 0 ? `${m}\u00a0minutes` : m === 0 ? hours : `${hours}\u00a0${m}`;
};

export interface Says {
  /** "6:52 am" */
  time(at: number): string;
  /** "Wed, Dec 16" */
  day(at: number): string;
  /** "Dec 16" */
  date(at: number): string;
  /** "Wed" */
  weekday(at: number): string;
  /** "16" */
  number(at: number): string;
}

/** Times on one clock: the sample's, or the phone's own. */
export function clockIn(timeZone?: string): Says {
  const f = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-US", { ...o, ...(timeZone ? { timeZone } : {}) });
  const [clock, date, day, weekday] = [f({ hour: "numeric", minute: "2-digit" }), f({ month: "short", day: "numeric" }), f({ weekday: "short", month: "short", day: "numeric" }), f({ weekday: "short" })];
  const time = (at: number) => clock.format(at * 1000).replace(/\s*(AM|PM)$/, (_, p: string) => `\u00a0${p.toLowerCase()}`);
  return { time, date: (at) => date.format(at * 1000), day: (at) => day.format(at * 1000), weekday: (at) => weekday.format(at * 1000), number: (at) => date.format(at * 1000).split(" ")[1]! };
}

/** "Nov 30 to Dec 11", from the first moment to the one after the last. */
export const day = (says: Says, start: number, end: number): string => `${says.date(start)} to ${says.date(end - 1)}`;

/** When something happened, and when it was logged if that was later. */
export function stamp(what: string, line: Line, says: Says): string {
  if (line.about === null) return `${what} at ${says.time(line.at)}`;
  return `${what} about ${says.time(line.about)}, ${line.held ? "no signal, logged" : "added late"} at ${since(line, line.at, says)}`;
}
/** A line added on another day needs that day too. */
const since = (line: Line, at: number, says: Says) => (says.day(at) === says.day(happened(line)) ? says.time(at) : `${says.time(at)}, ${says.date(at)}`);

/** What happened at lunch on one shift. */
export function lunchOf(shift: Shift, says: Says): string {
  const { lunch } = shift;
  if (!lunch) return shift.in ? stamp("In", shift.in, says) : "";
  const said = stamp(LABELS[lunch.kind as Lunch], lunch, says);
  if (!shift.fixed) return said;
  const then = since(lunch, shift.fixed.at, says);
  return `${said}, changed from “${LABELS[other(lunch.kind)].toLowerCase()}”${then === says.time(lunch.at) ? "" : ` at ${then}`}`;
}
export const backedBy = (shift: Shift): string => (shift.backed ? `${shift.backed.name} backs it up` : "");
export const first = (name: string): string => name.split(" ")[0]!;

/** What each coworker's yes proves, and what it doesn't. One line for each name, for whoever reads a record. */
export function vouched(all: readonly Shift[], owner: string): string[] {
  const seen = new Map(all.flatMap((s) => (s.backed ? [[`${s.backed.name} ${s.backed.account ?? ""}`, s.backed] as const] : [])));
  return [...seen.values()].map(({ name, account }) => (account
    ? `${name} signed with a Polkadot account that isn’t ${first(owner)}’s. The name was typed, so ask ${first(name)} too.`
    : `“${name}” is only a typed name. This can’t show who said yes, so ask ${first(name)}.`));
}

/** Text from a person, safe inside markup. */
export const esc = (text: string): string => text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Why something did not go out, and what to do. */
export function failed(failure: Failure, sent: Sent, kind?: Kind): string {
  if (failure.code === "photo") return `Not saved: ${failure.detail}.`;
  if (sent === "unknown") return "That may still go through. Look again in a minute.";
  switch (failure.code) {
    case "no-account": return "Sign in, and approve in the app.";
    case "not-allowed": return "The app needs your yes to send this. Try again.";
    case "fees-short": return `No credit yet. The app said: ${creditAnswer}.`;
    case "no-host": return "Open Clocked On in the Polkadot app to send.";
    case "reverted": return "Your other phone just logged something. Try again.";
    default: return !kind || !isLunch(kind) ? "That didn’t send. Try again." : "That didn’t send. Try again now, or it’ll be marked late.";
  }
}

export function problem(p: Problem, says: Says): string {
  if (p.what === "unsent") return `${LABELS[p.kind]} at ${says.time(p.at)} didn’t send. Press it again.`;
  if (p.what === "offline") return "No signal. What you log sends later.";
  if (p.what === "locked") return "This log is from your other phone. Enter its password.";
  return failed(p.failure, p.sent, p.late ? undefined : p.kind);
}

/** What a check found wrong with a record. */
export const FAULTS: Record<Fault, string> = {
  changed: "This copy was changed.",
  differs: "This copy doesn’t match its log.",
  shut: "Some lines here don’t open. Ask for a new copy.",
  "left-out": "Some dates are missing. Ask for a full copy.",
};

/** The plain words at the top of a saved copy, or on their own to paste somewhere. Only the file can be checked. */
export function copyText(name: string, all: readonly Shift[], start: number, end: number, says: Says, file = true): string {
  return [
    `Clocked On: ${name}, ${day(says, start, end)}`,
    `${total(owed(all))} of lunches worked through, over ${all.length} shifts`,
    "",
    ...all.map((s) => [`${says.day(s.at)}: ${lunchOf(s, says)}`, backedBy(s)].filter(Boolean).join(". ")),
    "",
    ...vouched(all, name),
    file ? "To check this file, open it in Clocked On." : "Text only: nobody can check it.",
  ].join("\n");
}
