// Time in words. Every deadline is shown in the reader's own time zone, and the other side's
// when they're somewhere else ("Fri 11 Dec, 18:00 · 12:00 in Toronto").

const DAY = 86_400;

export function when(t: number, tz?: string): string {
  const d = new Date(t * 1000);
  const opts: Intl.DateTimeFormatOptions = { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hour12: false, ...(tz ? { timeZone: tz } : {}) };
  const parts = new Intl.DateTimeFormat("en-GB", opts).formatToParts(d);
  const get = (k: string) => parts.find((p) => p.type === k)?.value ?? "";
  return `${get("weekday")} ${get("day")} ${get("month")}, ${get("hour")}:${get("minute")}`;
}

export function timeOnly(t: number, tz?: string): string {
  return new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false, ...(tz ? { timeZone: tz } : {}) }).format(new Date(t * 1000));
}

/** "Toronto" from "America/Toronto". */
export const cityOf = (tz: string) => tz.split("/").pop()!.replace(/_/g, " ");

/** The same moment in another zone, when it differs: "12:00 in Toronto". */
export function elsewhere(t: number, mine: string | undefined, theirs: string | undefined): string | null {
  if (!theirs || theirs === mine) return null;
  if (when(t, theirs) === when(t, mine)) return null;
  const sameDay = new Intl.DateTimeFormat("en-GB", { day: "numeric", ...(mine ? { timeZone: mine } : {}) }).format(new Date(t * 1000)) ===
    new Intl.DateTimeFormat("en-GB", { day: "numeric", timeZone: theirs }).format(new Date(t * 1000));
  return `${sameDay ? timeOnly(t, theirs) : when(t, theirs)} in ${cityOf(theirs)}`;
}

/** A duration for a countdown: "4 days", "2 days 3 hours", "5 hours", "12 minutes", "under a minute". */
export function span(secs: number): string {
  const s = Math.max(0, Math.floor(secs));
  const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;
  if (s >= 2 * DAY) return plural(Math.floor(s / DAY), "day");
  if (s >= DAY) {
    const h = Math.floor((s % DAY) / 3600);
    return h ? `1 day ${plural(h, "hour")}` : "1 day";
  }
  if (s >= 3600) return plural(Math.floor(s / 3600), "hour");
  if (s >= 60) return plural(Math.floor(s / 60), "minute");
  return "under a minute";
}

/** "in 4 days" or "4 days ago". */
export const relative = (t: number, now: number) => (t >= now ? `in ${span(t - now)}` : `${span(now - t)} ago`);

/** How much of a clock has run, 0 to 1. */
export function progress(start: number, end: number, now: number): number {
  if (end <= start) return 1;
  return Math.min(1, Math.max(0, (now - start) / (end - start)));
}

/** Whole days on a clock, for the day ticks. */
export const days = (start: number, end: number) => Math.max(1, Math.round((end - start) / DAY));
