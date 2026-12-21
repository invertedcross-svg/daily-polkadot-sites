// Everything the page says, and how it says a time.

import type { Failure, Sent } from "../chain/errors.ts";
import { late, type Shift } from "../domain/shifts.ts";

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
  /** "Wed" */
  weekday(at: number): string;
}

/** Times on one clock: the sample's, or the phone's own. */
export function clockIn(timeZone?: string): Says {
  const f = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-US", { ...o, ...(timeZone ? { timeZone } : {}) });
  const [clock, day, weekday] = [f({ hour: "numeric", minute: "2-digit" }), f({ weekday: "short", month: "short", day: "numeric" }), f({ weekday: "short" })];
  const part = (at: number, dayPeriod: boolean) => clock.format(at * 1000).replace(/\s*(AM|PM)$/, (_, p: string) => (dayPeriod ? `\u00a0${p.toLowerCase()}` : ""));
  return { time: (at) => part(at, true), short: (at) => part(at, false), day: (at) => day.format(at * 1000), weekday: (at) => weekday.format(at * 1000) };
}

/** Minute 750 of the day is "12:30". */
export const minute = (about: number): string => `${((Math.floor(about / 60) + 11) % 12) + 1}:${String(about % 60).padStart(2, "0")}`;

/** What happened at lunch on one shift. */
export function lunchOf(shift: Shift, says: Says): string {
  const { lunch } = shift;
  if (!lunch) return `In at ${says.time(shift.in.at)}`;
  const what = LABELS[lunch.kind as "no-lunch" | "got-lunch"];
  return late(shift) ? `${what} about ${minute(lunch.about!)}, added late at ${says.time(lunch.at)}` : `${what} at ${says.time(lunch.at)}`;
}

/** Why a line did not get written, and what to do. */
export function failed(failure: Failure, sent: Sent): string {
  if (sent === "unknown") return "That may still go through. Look again in a minute.";
  if (failure.code === "no-account") return "You’re signed out. Sign in to the Polkadot app, then try again.";
  if (failure.code === "fees-short") return "Your account can’t cover the network’s fee. Nothing was sent.";
  return "That didn’t send. Try again now, or it’ll be marked late.";
}
