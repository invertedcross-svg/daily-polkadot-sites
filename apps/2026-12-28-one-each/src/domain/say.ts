// The few sentences that change with what is given and when.

import { WEEK, DAY, people, type Giveaway, type Offer, type Round } from "./give.ts";
import { dayTime, inline, weekday } from "./when.ts";

/** What people typed, trimmed and cut to length, never in the middle of a character. */
export function tidy(s: string, max: number): string {
  const t = [...s.replace(/[\u0000-\u001f\u007f\u200e\u200f\u202a-\u202e\u2066-\u2069]+/g, " ").replace(/\s+/g, " ").trimStart()].slice(0, max).join("");
  return new TextEncoder().encode(t).length <= max ? t : tidy([...t].slice(0, -1).join(""), max);
}
export const REPEATS = [0, DAY, WEEK, 2 * WEEK] as const;
export const every = (s: number): string => (s === 0 ? "once" : s === DAY ? "every day" : s === WEEK ? "every week" : s === 2 * WEEK ? "every 2 weeks" : `every ${Math.round(s / 3600)} hours`);
/** When the next one is, for whoever missed out: "next week", "tomorrow", "next time". */
export const nextTime = (s: number): string => (s === DAY ? "tomorrow" : s === WEEK ? "next week" : "next time");
export const many = (count: number, what: string): string => `${count.toLocaleString("en-US")} ${what}`;
/** "Saturday, 10 am, every week". */
export const rhythm = (o: Pick<Offer, "closesAt" | "every">, now: number): string => `${dayTime(o.closesAt, now)}${o.every ? `, ${every(o.every)}` : ""}`;
export const drawAt = (r: Round, now: number): string => inline(r.closesAt, now);
export const onDay = (t: number, now: number): string => { const d = inline(t, now); return d.startsWith("to") || d.startsWith("yes") ? d.split(",")[0]! : `on ${weekday(t)}`; };
export const wanted = (r: Round): string => { const p = people(r); return p === 0 ? "Nobody yet" : p === 1 ? "1 wants one" : `${p} want one`; };

/** How many people a picture of a crowd shows, and how many of them go home without. The numbers under it stay exact. */
export function crowdOf(want: number, count: number, most = 20): { people: number; miss: number } {
  if (want <= most) return { people: want, miss: Math.max(0, want - count) };
  const miss = Math.max(0, want - count);
  return { people: most, miss: miss === 0 ? 0 : Math.min(most - 1, Math.max(1, Math.round((most * miss) / want))) };
}
export type { Giveaway };
