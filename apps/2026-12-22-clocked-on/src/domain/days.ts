// Calendar days in one time zone. The log itself never needs them: only pay periods and "which day?" do.

import type { Period } from "./payday.ts";

/** Midnight in a zone, or the phone's own, on a "2026-11-30" date. */
export function midnight(date: string, zone: string | undefined): number {
  const [y, m, d] = date.split("-").map(Number) as [number, number, number];
  if (!zone) return Math.floor(new Date(y, m - 1, d).getTime() / 1000);
  const guess = Date.UTC(y, m - 1, d) / 1000;
  // Twice, because the first answer can sit on the other side of a clock change.
  const once = guess - ahead(guess, zone);
  return guess - ahead(once, zone);
}
function ahead(at: number, zone: string): number {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: zone, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric" }).formatToParts(at * 1000).map((x) => [x.type, Number(x.value)]));
  return Date.UTC(p.year!, p.month! - 1, p.day!, p.hour!, p.minute!, p.second!) / 1000 - at;
}
/** The date a moment falls on, as a date field wants it. */
export const dateIn = (at: number, zone: string | undefined): string => new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", day: "2-digit", ...(zone ? { timeZone: zone } : {}) }).format(at * 1000);

/** Two weeks that ended on a Friday, at least five days ago: what the newest stub most likely covers. */
export function lastPeriod(now: number, zone: string | undefined): Period {
  const at = now - 5 * 86_400;
  const back = (new Date(`${dateIn(at, zone)}T12:00:00Z`).getUTCDay() + 1) % 7; // days since Saturday
  const end = midnight(dateIn(at - back * 86_400, zone), zone);
  return { start: midnight(dateIn(end - 13.5 * 86_400, zone), zone), end };
}
