// The restaurant's week and its times. A restaurant keeps its opening hours in its own local time
// (Cevichería Marisol opens at 5:30 PM in Miami, summer or winter) and its time zone by IANA name.
// The contract only checks that a booking starts on its grid in UTC (a multiple of the slot
// length) and in the future, so this file is where "which times exist on Saturday" is decided:
// the UTC grid, kept to the local hours of that local day, through daylight-saving changes and odd
// offsets (India's +5:30 with hourly slots starts on the half hour). Pure: no DOM, no clock.

export const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;
export const DAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"] as const;
export const SLOT_LENGTHS = [15, 20, 30, 60] as const;

/** Open and close minute of each day, Monday first; [0, 0] is closed. */
export type Week = [number, number][];

export function decodeWeek(packed: bigint): Week {
  const w: Week = [];
  for (let d = 0n; d < 7n; d++) {
    const open = Number((packed >> (d * 32n)) & 0xffffn);
    const close = Number((packed >> (d * 32n + 16n)) & 0xffffn);
    w.push([open, close]);
  }
  return w;
}

export function encodeWeek(week: Week): bigint {
  let v = 0n;
  week.forEach(([open, close], d) => {
    if (!validDay(open, close)) throw new Error(`bad hours for ${DAY_NAMES[d]}`);
    v |= (BigInt(open) << BigInt(d * 32)) | (BigInt(close) << BigInt(d * 32 + 16));
  });
  return v;
}

export const validDay = (open: number, close: number) =>
  Number.isInteger(open) && Number.isInteger(close) && open >= 0 && close <= 1440 && open <= close;

export const isOpenDay = ([open, close]: [number, number]) => close > open;

/** A local calendar date, "2026-12-18". */
export type DayKey = string;

interface Local { y: number; m: number; d: number; minute: number; weekday: number }

const fmts = new Map<string, Intl.DateTimeFormat>();
function fmt(tz: string): Intl.DateTimeFormat {
  let f = fmts.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", weekday: "short" });
    fmts.set(tz, f);
  }
  return f;
}

export function validZone(tz: string): boolean {
  if (!tz || tz.length > 40) return false;
  try { fmt(tz); return true; } catch { return false; }
}

/** Where a UTC second falls on the restaurant's local calendar and clock. */
export function local(ts: number, tz: string): Local {
  const parts: Record<string, string> = {};
  for (const p of fmt(tz).formatToParts(new Date(ts * 1000))) parts[p.type] = p.value;
  const weekday = DAYS.indexOf(parts.weekday as (typeof DAYS)[number]);
  return { y: +parts.year, m: +parts.month, d: +parts.day, minute: (+parts.hour % 24) * 60 + +parts.minute, weekday };
}

export const dayKey = (ts: number, tz: string): DayKey => {
  const l = local(ts, tz);
  return `${l.y}-${String(l.m).padStart(2, "0")}-${String(l.d).padStart(2, "0")}`;
};

/** Monday = 0 ... Sunday = 6, for a calendar date (no time zone involved). */
export function weekdayOf(key: DayKey): number {
  const [y, m, d] = key.split("-").map(Number);
  return (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7;
}

export function addDays(key: DayKey, n: number): DayKey {
  const [y, m, d] = key.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, "0")}-${String(t.getUTCDate()).padStart(2, "0")}`;
}

/**
 * The slot starts (UTC seconds) of one local day: every multiple of the slot length whose local
 * time on that day is at or after opening and leaves the whole slot before closing. On a
 * daylight-saving day a repeated hour gives both of its slots and a skipped hour gives none, which
 * is what the clock on the restaurant's wall does.
 */
export function slotsOn(key: DayKey, week: Week, tz: string, slotMins: number): number[] {
  const [open, close] = week[weekdayOf(key)];
  if (close <= open || slotMins <= 0) return [];
  const step = slotMins * 60;
  const [y, m, d] = key.split("-").map(Number);
  // The local day lies within UTC midnight minus 14h and the next midnight plus 14h.
  const from = Date.UTC(y, m - 1, d) / 1000 - 14 * 3600;
  const to = from + 52 * 3600;
  const out: number[] = [];
  for (let t = Math.ceil(from / step) * step; t < to; t += step) {
    const l = local(t, tz);
    if (l.y !== y || l.m !== m || l.d !== d) continue;
    if (l.minute < open || l.minute + slotMins > close) continue;
    // A slot whose end lands on another wall-clock day (a jump at midnight) is left out.
    out.push(t);
  }
  return out;
}

/** "10:30" or "10:30 AM", in the restaurant's time zone. */
export function clock(ts: number, tz: string, h12 = true): string {
  const { minute } = local(ts, tz);
  return minuteLabel(minute, h12);
}

export function minuteLabel(minute: number, h12 = true): string {
  const h = Math.floor(minute / 60) % 24;
  const mm = String(minute % 60).padStart(2, "0");
  if (!h12) return `${String(h).padStart(2, "0")}:${mm}`;
  return `${h % 12 === 0 ? 12 : h % 12}:${mm} ${h < 12 ? "AM" : "PM"}`;
}

/** "Thu 18 Dec", for the day strip. */
export function dayLabel(key: DayKey, long = false): string {
  const [y, m, d] = key.split("-").map(Number);
  const wd = weekdayOf(key);
  const month = new Date(Date.UTC(y, m - 1, d)).toLocaleString("en-US", { month: "short", timeZone: "UTC" });
  return `${long ? DAY_NAMES[wd] : DAYS[wd]} ${d} ${month}`;
}

/** Hours of a week in words: "Tue to Sat, 10:00 AM to 7:00 PM", or one line per run of equal days. */
export function hoursText(week: Week, h12 = true): string {
  const runs: { from: number; to: number; open: number; close: number }[] = [];
  week.forEach(([open, close], d) => {
    if (close <= open) return;
    const last = runs[runs.length - 1];
    if (last && last.to === d - 1 && last.open === open && last.close === close) last.to = d;
    else runs.push({ from: d, to: d, open, close });
  });
  if (!runs.length) return "No hours set";
  return runs.map((r) => `${r.from === r.to ? DAYS[r.from] : `${DAYS[r.from]} to ${DAYS[r.to]}`}, ${minuteLabel(r.open, h12)} to ${minuteLabel(r.close, h12)}`).join("; ");
}

/** "in 3 hours", "in 12 min", "2 days" for countdowns and cutoffs. */
export function span(secs: number): string {
  const s = Math.max(0, Math.round(secs));
  if (s < 60) return `${s} sec`;
  const min = Math.round(s / 60);
  if (min < 60) return `${min} min`;
  const h = Math.round(min / 60);
  if (h < 48) return `${h} hour${h === 1 ? "" : "s"}`;
  const d = Math.round(h / 24);
  return `${d} days`;
}

/** "14:59" style countdown for the waitlist window. */
export function mmss(secs: number): string {
  const s = Math.max(0, Math.floor(secs));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** A time zone's short name now, "PST", or the IANA name when there is none. */
export function zoneName(tz: string, at: number): string {
  try {
    const p = new Intl.DateTimeFormat("en-US", { timeZone: tz, timeZoneName: "short" }).formatToParts(new Date(at * 1000));
    return p.find((x) => x.type === "timeZoneName")?.value ?? tz;
  } catch { return tz; }
}
