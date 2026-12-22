// The log's rules. Pure: no clock, no storage, no network.
//
// A line is written once and never changed. An "in" opens a shift, and every line after it belongs
// to that shift until the next "in". So a night shift is one shift, and the time zone never matters here.
// A late line says when it happened, and goes to the shift that was open then.

export const KINDS = ["in", "no-lunch", "got-lunch", "out"] as const;
export type Kind = (typeof KINDS)[number];
export type Lunch = "no-lunch" | "got-lunch";
export const isLunch = (kind: Kind): kind is Lunch => kind === "no-lunch" || kind === "got-lunch";

/** A coworker's signed yes to the last "no lunch" written before the line that carries it (yes.ts). */
export interface Yes {
  name: string; key: string; sig: string;
  /** Signed by his own Polkadot account. Without it, only a key made on whatever phone said yes. */
  account?: true;
}

/** One line as she wrote it. `about` is when a late line says it happened, in Unix seconds on a whole minute. */
export interface Entry {
  kind: Kind; about: number | null; yes: Yes | null;
  /** A late line she tapped on time, with no signal. Her phone says so; the network only knows when it arrived. */
  held?: true;
}
/** The same line with its place in the log and the time the network put on it, in Unix seconds. */
export interface Line extends Entry { index: number; at: number }

/** The half hour that comes off every shift. */
export const LUNCH = 30;
/** After this long without an "out", she forgot it, and the next line is a new "in". */
export const FORGOTTEN = 16 * 3600;
/** Two late lunches closer together than this are the same missed day. */
const SAME_DAY = 12 * 3600;

export interface Shift {
  /** When it started. For a day she never clocked in, the lunch time she gave. */
  at: number;
  in: Line | null;
  lunch: Line | null;
  out: Line | null;
  /** Whoever backs up the lunch she worked. */
  backed: Yes | null;
}

export function shifts(lines: readonly Line[]): Shift[] {
  const all: Shift[] = [];
  let open: Shift | null = null; // the shift the newest "in" opened
  let asked: Shift | null = null; // the shift a yes would be about
  for (const line of lines) {
    if (line.yes && asked) asked.backed ??= line.yes;
    if (line.kind === "in") all.push((open = { at: line.at, in: line, lunch: null, out: null, backed: null }));
    else if (line.kind === "out") { if (open) open.out ??= line; }
    else {
      const shift = line.about === null ? open : placeFor(all, line, line.about);
      // The first answer stands: a second one cannot raise or lower the total.
      if (!shift || shift.lunch) continue;
      shift.lunch = line;
      if (line.kind === "no-lunch") asked = shift;
    }
  }
  return all;
}

/** The shift a late lunch belongs to, or a new one for a day she never clocked in. Null when that day has one. */
function placeFor(all: Shift[], line: Line, about: number): Shift | null {
  if (about > line.at) return null;
  const next = all.findIndex((s) => s.at > about);
  const before = all[(next < 0 ? all.length : next) - 1];
  if (before && about - before.at < (before.in ? FORGOTTEN : SAME_DAY)) return before;
  const after = next < 0 ? undefined : all[next];
  if (after && !after.in && after.at - about < SAME_DAY) return null;
  const missed: Shift = { at: about, in: null, lunch: null, out: null, backed: null };
  all.splice(next < 0 ? all.length : next, 0, missed);
  return missed;
}

export const worked = (shift: Shift): boolean => shift.lunch?.kind === "no-lunch";
export const late = (shift: Shift): boolean => shift.lunch !== null && shift.lunch.about !== null;

/** Minutes taken off for lunches she worked. */
export const owed = (all: readonly Shift[]): number => all.filter(worked).length * LUNCH;

/** The shift she is on now, if any. */
export function current(all: readonly Shift[], now: number): Shift | null {
  const last = all.filter((s) => s.in !== null).at(-1);
  return last && !last.out && now - last.at <= FORGOTTEN ? last : null;
}

/** What she can write next. */
export function open(all: readonly Shift[], now: number): Kind[] {
  const shift = current(all, now);
  if (!shift) return ["in"];
  return shift.lunch ? ["out"] : ["no-lunch", "got-lunch", "out"];
}

/** Whether a late lunch at this time would count, so nothing is offered that the log would ignore. */
export function canAdd(lines: readonly Line[], about: number, now: number): boolean {
  if (about > now) return false;
  const line: Line = { kind: "got-lunch", about, yes: null, at: now, index: lines.length };
  return shifts([...lines, line]).some((s) => s.lunch === line);
}
