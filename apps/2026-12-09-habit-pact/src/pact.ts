// Pure pact logic: no DOM, no chain. Tested by tools/test-pact.ts.

export interface Member { address: string; name: string; marks: bigint }
export interface Pact {
  id: number;
  creator: string;
  offsetMinutes: number;
  startDay: number; // local day number (days since 1970) of day 1
  length: number;
  today: number; // local day number now
  now: number; // chain seconds when read
  habit: string;
  members: Member[];
}
export interface Row { id: number; habit: string; length: number; dayIndex: number; marks: bigint; members: number }

export const LIMITS = { habitBytes: 60, nameBytes: 24, minDays: 3, maxDays: 66, maxMembers: 8 } as const;
export const LENGTHS = [
  { days: 7, label: "1 week" },
  { days: 14, label: "2 weeks" },
  { days: 21, label: "3 weeks" },
  { days: 30, label: "30 days" },
  { days: 66, label: "66 days" },
] as const;

/** Thread colours, in the order members join. Names are spoken, so colour is never the only cue. */
export const THREADS = ["madder", "indigo", "moss", "ochre", "plum", "teal", "rust", "slate"] as const;

/** Each contract error in plain words. */
export const ERROR_WORDS: Record<string, string> = {
  HabitEmpty: "Write the habit first.",
  HabitTooLong: `Keep the habit under ${LIMITS.habitBytes} characters.`,
  LengthOutOfRange: `A pact runs for ${LIMITS.minDays} to ${LIMITS.maxDays} days.`,
  OffsetOutOfRange: "Your device's time zone looks wrong. Check its clock settings.",
  NameEmpty: "Add the name your friends know you by.",
  NameTooLong: `Keep your name under ${LIMITS.nameBytes} characters.`,
  NoSuchPact: "There's no pact with this number. Check that the whole link was copied.",
  PactOver: "This pact has ended, so it can't take new marks or members.",
  PactFull: `This pact already has ${LIMITS.maxMembers} people, the most it can hold.`,
  AlreadyJoined: "You're already in this pact.",
  NotJoined: "Join the pact first, then mark your day.",
  AlreadyDoneToday: "Today is already marked. Come back tomorrow.",
};

export const byteLength = (s: string) => new TextEncoder().encode(s).length;
const tidy = (s: string) => s.replace(/\s+/g, " ").trim();

export interface Draft { habit: string; days: number; name: string }
export interface DraftCheck { ok: boolean; habit?: string; name?: string }
export function checkHabit(habit: string): string | undefined {
  const h = tidy(habit);
  if (!h) return "Write the habit, for example “Walk for 20 minutes”.";
  if (byteLength(h) > LIMITS.habitBytes) return `That's ${byteLength(h)} characters. Keep it to ${LIMITS.habitBytes} or fewer.`;
  return undefined;
}
export function checkName(name: string): string | undefined {
  const n = tidy(name);
  if (!n) return "Add the name your friends know you by.";
  if (byteLength(n) > LIMITS.nameBytes) return `Keep your name to ${LIMITS.nameBytes} characters or fewer.`;
  return undefined;
}
export function checkDraft(d: Draft): DraftCheck {
  const habit = checkHabit(d.habit);
  const name = checkName(d.name);
  return { ok: !habit && !name && d.days >= LIMITS.minDays && d.days <= LIMITS.maxDays, habit, name };
}
export const toArgs = (d: Draft, offsetMinutes: number) =>
  ({ habit: tidy(d.habit), days: d.days, offset: offsetMinutes, name: tidy(d.name) });

/** The device's UTC offset in minutes, clamped to what the contract accepts. */
export const deviceOffset = (date = new Date()) => Math.max(-720, Math.min(840, -date.getTimezoneOffset()));
export const localDay = (nowSec: number, offsetMinutes: number) => Math.floor((nowSec + offsetMinutes * 60) / 86400);
export function offsetLabel(offsetMinutes: number): string {
  if (offsetMinutes === 0) return "UTC";
  const sign = offsetMinutes > 0 ? "+" : "−";
  const a = Math.abs(offsetMinutes);
  const h = Math.floor(a / 60), m = a % 60;
  return `UTC${sign}${h}${m ? ":" + String(m).padStart(2, "0") : ""}`;
}

// ── Marks ──
export const isDone = (marks: bigint, day: number) => day >= 0 && ((marks >> BigInt(day)) & 1n) === 1n;
export const withDay = (marks: bigint, day: number) => marks | (1n << BigInt(day));

/** Index of today within the pact: 0 on day 1; length or more once it has ended. */
export const dayIndex = (p: Pick<Pact, "today" | "startDay">) => p.today - p.startDay;
export const isOver = (p: Pick<Pact, "today" | "startDay" | "length">) => dayIndex(p) >= p.length;
/** The last day that has started (today, or the final day once over). */
export const lastOpenDay = (p: Pick<Pact, "today" | "startDay" | "length">) => Math.min(dayIndex(p), p.length - 1);

export function doneCount(marks: bigint, upTo: number): number {
  let n = 0;
  for (let d = 0; d <= upTo; d++) if (isDone(marks, d)) n++;
  return n;
}
/** Days in a row up to today. An unmarked today doesn't break it: the day isn't over yet. */
export function currentStreak(marks: bigint, today: number, over: boolean): number {
  let d = isDone(marks, today) || over ? today : today - 1;
  let n = 0;
  while (d >= 0 && isDone(marks, d)) { n++; d--; }
  return n;
}
export function bestStreak(marks: bigint, upTo: number): number {
  let best = 0, run = 0;
  for (let d = 0; d <= upTo; d++) { run = isDone(marks, d) ? run + 1 : 0; if (run > best) best = run; }
  return best;
}
export function doneToday(p: Pact): number {
  if (isOver(p)) return 0;
  const t = dayIndex(p);
  return p.members.filter((m) => isDone(m.marks, t)).length;
}

export interface Standing { name: string; done: number; streak: number; best: number; today: boolean; thread: string }
export function standings(p: Pact): Standing[] {
  const last = lastOpenDay(p), over = isOver(p), t = dayIndex(p);
  return p.members.map((m, i) => ({
    name: m.name,
    done: doneCount(m.marks, last),
    streak: currentStreak(m.marks, last, over),
    best: bestStreak(m.marks, last),
    today: !over && isDone(m.marks, t),
    thread: THREADS[i % THREADS.length],
  }));
}

/** The pact's day `d` as a calendar date (local day numbers are read as UTC dates). */
export const dayDate = (p: Pick<Pact, "startDay">, d: number) => new Date((p.startDay + d) * 86400_000);
export function fmtDay(date: Date, opts: Intl.DateTimeFormatOptions = { weekday: "short", day: "numeric", month: "short" }) {
  return date.toLocaleDateString(undefined, { ...opts, timeZone: "UTC" });
}

/** Split the pact's days into blocks of seven, starting on day 1. */
export function weeks(length: number): number[][] {
  const out: number[][] = [];
  for (let s = 0; s < length; s += 7) out.push(Array.from({ length: Math.min(7, length - s) }, (_, i) => s + i));
  return out;
}

/** Seconds until the pact's next local midnight. */
export const secondsToNextDay = (nowSec: number, offsetMinutes: number) => {
  const r = (nowSec + offsetMinutes * 60) % 86400;
  return 86400 - (r < 0 ? r + 86400 : r);
};
export function fmtWait(secs: number): string {
  const m = Math.max(1, Math.ceil(secs / 60));
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60), r = m % 60;
  return r ? `${h} h ${r} min` : `${h} h`;
}

/** One line on how the group is doing. */
export function verdict(p: Pact): string {
  const n = p.members.length;
  if (isOver(p)) {
    const s = standings(p);
    const total = s.reduce((a, m) => a + m.done, 0);
    const possible = n * p.length;
    const pct = possible ? Math.round((total / possible) * 100) : 0;
    return `Finished. Together you kept ${total} of ${possible} days (${pct}%).`;
  }
  const done = doneToday(p);
  if (n === 1) return done ? "You've marked today. Share the link so friends can join." : "Just you so far. Share the link so friends can join.";
  if (done === n) return `Everyone has marked day ${dayIndex(p) + 1}.`;
  if (done === 0) return `Nobody has marked day ${dayIndex(p) + 1} yet.`;
  return `${done} of ${n} have marked day ${dayIndex(p) + 1}.`;
}

export function pactIdFromHash(hash: string): number | null {
  const m = /^#p=(\d{1,9})$/.exec(hash);
  if (!m) return null;
  const id = Number(m[1]);
  return id >= 1 ? id : null;
}
export const shortAddr = (a: string, n = 4) => (a.length > 2 * n + 3 ? `${a.slice(0, n + (a.startsWith("0x") ? 2 : 0))}…${a.slice(-n)}` : a);

/** Bitmap from a string like "11011x1" (1 = done, anything else = not). */
export const bits = (pattern: string) => [...pattern].reduce((m, c, i) => (c === "1" ? withDay(m, i) : m), 0n);

/** A sample pact on day 10 of 21, with the viewer as Sam, the last member, and today still open. */
export function samplePact(nowSec: number, offsetMinutes: number): Pact {
  const today = localDay(nowSec, offsetMinutes);
  return {
    id: 0, creator: "0x0000000000000000000000000000000000000000", offsetMinutes,
    startDay: today - 9, length: 21, today, now: nowSec,
    habit: "Walk for 20 minutes after lunch",
    members: [
      { address: "0x1", name: "Mira", marks: bits("1111111111") },
      { address: "0x2", name: "Tomás", marks: bits("1101111011") },
      { address: "0x3", name: "Joe", marks: bits("1110011100") },
      { address: "0x4", name: "Sam", marks: bits("011111111") },
    ],
  };
}
export const applyMark = (p: Pact, memberIndex: number): Pact => ({
  ...p,
  members: p.members.map((m, i) => (i === memberIndex ? { ...m, marks: withDay(m.marks, dayIndex(p)) } : m)),
});
