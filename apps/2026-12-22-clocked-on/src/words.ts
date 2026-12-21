// Everything the page says, and how it says a time.

import type { Failure, Sent } from "./chain/errors.ts";
import type { Fault } from "./domain/record.ts";
import { isLunch, owed, type Kind, type Lunch, type Shift } from "./domain/shifts.ts";
import type { Problem } from "./state/book.ts";

/** The notification at her usual lunch time. */
export const BELL = "Clocked On: did you get your lunch?";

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
  /** "6:52" */
  short(at: number): string;
  /** "Wed, Dec 16" */
  day(at: number): string;
  /** "Dec 16" */
  date(at: number): string;
  /** "Wed" */
  weekday(at: number): string;
}

/** Times on one clock: the sample's, or the phone's own. */
export function clockIn(timeZone?: string): Says {
  const f = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-US", { ...o, ...(timeZone ? { timeZone } : {}) });
  const [clock, date, day, weekday] = [f({ hour: "numeric", minute: "2-digit" }), f({ month: "short", day: "numeric" }), f({ weekday: "short", month: "short", day: "numeric" }), f({ weekday: "short" })];
  const part = (at: number, dayPeriod: boolean) => clock.format(at * 1000).replace(/\s*(AM|PM)$/, (_, p: string) => (dayPeriod ? `\u00a0${p.toLowerCase()}` : ""));
  return { time: (at) => part(at, true), short: (at) => part(at, false), date: (at) => date.format(at * 1000), day: (at) => day.format(at * 1000), weekday: (at) => weekday.format(at * 1000) };
}

/** "Nov 30 to Dec 11", from the first moment to the one after the last. */
export const day = (says: Says, start: number, end: number): string => `${says.date(start)} to ${says.date(end - 1)}`;

/** What happened at lunch on one shift. */
export function lunchOf(shift: Shift, says: Says): string {
  const { lunch } = shift;
  if (!lunch) return shift.in ? `In at ${says.time(shift.in.at)}` : "";
  const what = LABELS[lunch.kind as Lunch];
  if (lunch.about === null) return `${what} at ${says.time(lunch.at)}`;
  // A line added on another day needs that day too.
  const when = says.day(lunch.at) === says.day(lunch.about) ? says.time(lunch.at) : `${says.time(lunch.at)}, ${says.date(lunch.at)}`;
  return `${what} about ${says.time(lunch.about)}, added late at ${when}`;
}
export const backedBy = (shift: Shift): string => (shift.backed ? `${shift.backed.name} backs this up.` : "");

/** Text from a person, safe inside markup. */
export const esc = (text: string): string => text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Why something did not go out, and what to do. */
export function failed(failure: Failure, sent: Sent, kind?: Kind): string {
  if (sent === "unknown") return "That may still go through. Look again in a minute.";
  switch (failure.code) {
    case "no-account": return "You’re signed out. Sign in to the Polkadot app, then try again.";
    case "not-allowed": return "The app isn’t allowed to send for you. Tap again and say yes.";
    case "fees-short": return "Your account can’t cover the network’s fee. Nothing was sent.";
    case "no-host": return "This only sends inside the Polkadot app.";
    case "reverted": return "Your other phone just wrote a line. Look, then try again.";
    default: return kind && !isLunch(kind) ? "That didn’t send. Try again." : "That didn’t send. Try again now, or it’ll be marked late.";
  }
}

export function problem(p: Problem, says: Says): string {
  if (p.what === "unsent") return `${LABELS[p.kind]} at ${says.time(p.at)} didn’t send. Tap it again.`;
  if (p.what === "offline") return "No connection. This is what your phone last saw.";
  if (p.what === "locked") return "This log was started on another phone. Enter its code to open it.";
  return failed(p.failure, p.sent, p.kind);
}

/** What a check found wrong with a record. */
export const FAULTS: Record<Fault, string> = {
  changed: "This copy was changed after it was made. Don’t rely on it.",
  differs: "This copy doesn’t match the log it came from. Don’t rely on it.",
  shut: "Some lines in this copy don’t open. Ask for a new one.",
  "left-out": "This copy leaves out lines from these dates. Ask for all of them.",
};

/** The plain words at the top of a saved copy. */
export function copyText(name: string, all: readonly Shift[], start: number, end: number, says: Says): string {
  return [
    `Clocked On: ${name}, ${day(says, start, end)}`,
    `${total(owed(all))} taken off for lunches worked, over ${all.length} shifts`,
    "Each time shows when the line was written.",
    "",
    ...all.map((s) => [`${says.day(s.at)}: ${lunchOf(s, says)}`, backedBy(s)].filter(Boolean).join(". ")),
    "",
    "To check that nothing was changed, open this file in Clocked On.",
  ].join("\n");
}
