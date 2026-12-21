// The payday check: what her log says for a pay period, against the hours on the stub.

import { owed, worked, type Shift } from "./shifts.ts";

/** Unix seconds: `start` is in the period, `end` is not. */
export interface Period { start: number; end: number }

export const inPeriod = (all: readonly Shift[], { start, end }: Period): Shift[] => all.filter((s) => s.at >= start && s.at < end);

export interface Check {
  shifts: Shift[];
  /** Minutes: every shift at its paid length, plus each lunch she worked. */
  log: number;
  /** Minutes the stub leaves out. Zero when it pays them all, or more. */
  missing: number;
  /** How many of the lunches she worked those minutes make. */
  lunches: number;
}

/** `paid` is what one shift pays with lunch taken off, in minutes. `stub` is null until she types it. */
export function check(all: readonly Shift[], period: Period, paid: number, stub: number | null): Check {
  const mine = inPeriod(all, period);
  const extra = owed(mine);
  const log = mine.length * paid + extra;
  // Only lunches are this log's business: anything else a stub leaves out is not counted here.
  const missing = stub === null ? extra : Math.min(extra, Math.max(0, log - stub));
  return { shifts: mine, log, missing, lunches: Math.min(mine.filter(worked).length, Math.ceil(missing / 30)) };
}

/** Hours as a stub prints them, "80", "83.5" or "83:30", in minutes. Null for anything else. */
export function parseHours(text: string): number | null {
  const m = /^\s*(\d{1,3})(?:[.,](\d{1,2})|:([0-5]\d))?\s*(?:h|hrs?|hours?)?\s*$/i.exec(text);
  if (!m) return null;
  const minutes = Number(m[1]) * 60 + (m[3] ? Number(m[3]) : m[2] ? Math.round(Number(`0.${m[2]}`) * 60) : 0);
  return minutes > 0 && minutes <= 400 * 60 ? minutes : null;
}
