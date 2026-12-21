// The log's rules. Pure: no clock, no storage, no network.
//
// A line is written once and never changed. An "in" opens a shift, and every line after it belongs
// to that shift until the next "in". So a night shift is one shift, and the time zone never matters here.

export const KINDS = ["in", "no-lunch", "got-lunch", "out"] as const;
export type Kind = (typeof KINDS)[number];

/** One line as she wrote it. `about` is her own minute of the day for a late line, else null. */
export interface Entry { kind: Kind; about: number | null }
/** The same line with the time the network put on it, in Unix seconds. */
export interface Line extends Entry { at: number }

/** The half hour that comes off every shift. */
export const LUNCH = 30;
/** After this long without an "out", she forgot it, and the next line is a new "in". */
const FORGOTTEN = 16 * 3600;

export interface Shift { in: Line; lunch: Line | null; out: Line | null }

export function shifts(lines: readonly Line[]): Shift[] {
  const all: Shift[] = [];
  for (const line of lines) {
    const last = all.at(-1);
    if (line.kind === "in") all.push({ in: line, lunch: null, out: null });
    else if (!last) continue;
    // The first answer stands: a second one cannot raise or lower the total.
    else if (line.kind === "out") last.out ??= line;
    else last.lunch ??= line;
  }
  return all;
}

export const worked = (shift: Shift): boolean => shift.lunch?.kind === "no-lunch";
export const late = (shift: Shift): boolean => shift.lunch !== null && shift.lunch.about !== null;

/** Minutes taken off for lunches she worked. */
export const owed = (all: readonly Shift[]): number => all.filter(worked).length * LUNCH;

/** What she can write next. */
export function open(all: readonly Shift[], now: number): Kind[] {
  const last = all.at(-1);
  if (!last || last.out || now - last.in.at > FORGOTTEN) return ["in"];
  return last.lunch ? ["out"] : ["no-lunch", "got-lunch", "out"];
}

// ---------------------------------------------------------------- one size for every line

/** Bytes in a line on the network. Every line has the same size, so "in" looks like "no lunch". */
export const SIZE = 32;
const VERSION = 1, NONE = 0xffff;

export function pack({ kind, about }: Entry): `0x${string}` {
  const minutes = about ?? NONE;
  const head = [VERSION, KINDS.indexOf(kind), minutes >> 8, minutes & 0xff];
  return `0x${head.map((b) => b.toString(16).padStart(2, "0")).join("").padEnd(SIZE * 2, "0")}`;
}

/** Null for anything pack() did not write. */
export function unpack(body: string): Entry | null {
  if (!/^0x[0-9a-f]{64}$/.test(body) || parseInt(body.slice(2, 4), 16) !== VERSION) return null;
  const kind = KINDS[parseInt(body.slice(4, 6), 16)];
  const minutes = parseInt(body.slice(6, 10), 16);
  if (!kind || (minutes !== NONE && minutes >= 1440)) return null;
  return { kind, about: minutes === NONE ? null : minutes };
}
