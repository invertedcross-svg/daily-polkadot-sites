// Numbers, days and times as this product writes them. The clock is the teacher's, wherever the
// person's phone is: a class at 6:30 is at 6:30 in the hall.

const NUMBERS = ["None", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve"];
export const word = (n: number): string => NUMBERS[n] ?? String(n);

const dtf = new Map<string, Intl.DateTimeFormat>();
function parts(zone: string, at: number): Record<string, string> {
  let f = dtf.get(zone);
  if (!f) {
    const o: Intl.DateTimeFormatOptions = { weekday: "short", month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit", hour12: true };
    try { f = new Intl.DateTimeFormat("en-US", { ...o, timeZone: zone }); } catch { f = new Intl.DateTimeFormat("en-US", { ...o, timeZone: "UTC" }); }
    dtf.set(zone, f);
  }
  return Object.fromEntries(f.formatToParts(at * 1000).map((p) => [p.type, p.value]));
}
/** "6:30 pm", with a space that does not break. */
export const time = (zone: string, at: number): string => { const p = parts(zone, at); return `${p.hour}:${p.minute}\u00a0${(p.dayPeriod ?? "").toLowerCase()}`; };
/** "Mon, Dec 21" */
export const day = (zone: string, at: number): string => { const p = parts(zone, at); return `${p.weekday}, ${p.month}\u00a0${p.day}`; };
/** "Dec 21" */
export const date = (zone: string, at: number): string => { const p = parts(zone, at); return `${p.month}\u00a0${p.day}`; };
/** "May 10, 2027" */
export const longDate = (zone: string, at: number): string => `${date(zone, at)}, ${parts(zone, at).year}`;
const sameDay = (zone: string, a: number, b: number): boolean => { const x = parts(zone, a), y = parts(zone, b); return x.day === y.day && x.month === y.month && x.year === y.year; };
/** "tonight", "today", "tomorrow", "Thu, Jan 7": the day as someone would say it now. */
export function when(zone: string, at: number, now: number): string {
  if (sameDay(zone, at, now)) return parts(zone, at).dayPeriod === "PM" && Number(parts(zone, at).hour) % 12 >= 5 ? "tonight" : "today";
  return sameDay(zone, at, now + 86_400) ? "tomorrow" : day(zone, at);
}
export const capital = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

/** The wall clock in `zone` at `t`, written as if it were UTC, in unix seconds. */
function clock(zone: string, t: number): number {
  const p = parts(zone, t);
  const h = (Number(p.hour) % 12) + (p.dayPeriod === "PM" ? 12 : 0);
  return Date.UTC(Number(p.year), "JanFebMarAprMayJunJulAugSepOctNovDec".indexOf(p.month!) / 3, Number(p.day), h, Number(p.minute)) / 1000;
}
const offset = (zone: string, t: number): number => clock(zone, t) - Math.floor(t / 60) * 60;
/** When it is `minutes` past midnight in `zone`, `add` days after the day of `now`, and that day's weekday (0 is Sunday). */
export function wall(zone: string, now: number, add: number, minutes: number): { weekday: number; start: number } {
  const want = Math.floor(clock(zone, now) / 86_400) * 86_400 + add * 86_400 + minutes * 60;
  const near = want - offset(zone, now);
  return { weekday: new Date(want * 1000).getUTCDay(), start: want - offset(zone, near) }; // twice, for a clock change in between
}
/** Minutes past midnight as "6:30 pm". */
export const clockTime = (minutes: number): string => `${Math.floor(minutes / 60) % 12 || 12}:${String(minutes % 60).padStart(2, "0")}\u00a0${minutes < 720 ? "am" : "pm"}`;
