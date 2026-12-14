// Pure logic for Pass the Line: no DOM, no chain. Tested by tools/test-poem.ts.

export const ZERO = "0x0000000000000000000000000000000000000000";
export const SAMPLE_ME = "0x00000000000000000000000000000000000000a5";
export const MAX_TITLE = 60;
export const MAX_LINE = 140;
export const MAX_NAME = 24;
export const MIN_LINES = 4;
export const MAX_LINES = 36;
export const LENGTHS = [4, 6, 8, 10, 12, 16] as const;
export const DEFAULT_LENGTH = 10;
const DAY = 86400;

export interface Writer { who: string; name: string; lines: number; lastAt: number; favourite: number }
export interface Line { number: number; who: string; name: string; at: number; text: string; favs: number }
export interface Poem {
  id: number; title: string; length: number; written: number; starter: string; startedAt: number; finishedAt: number;
  lastWriter: string; now: number;
  /** The newest line, the only one shown while the poem is open. */
  last: Line;
  writers: Writer[];
  /** Every line, only once the poem is finished. */
  lines: Line[] | null;
}

/** Plain words for every custom error in PassTheLine.sol. */
export const ERROR_WORDS: Record<string, string> = {
  NoSuchPoem: "There's no poem at this link.",
  TitleEmpty: "Give the poem a title.",
  TitleTooLong: `The title is too long. Keep it under ${MAX_TITLE} characters.`,
  LengthOutOfRange: `A poem here has between ${MIN_LINES} and ${MAX_LINES} lines.`,
  LineEmpty: "Write your line first.",
  LineTooLong: `Your line is too long. Keep it under ${MAX_LINE} characters.`,
  NameEmpty: "Add your name so everyone knows who wrote this line.",
  NameTooLong: `Your name is too long. Keep it under ${MAX_NAME} characters.`,
  PoemFinished: "This poem is already finished. Every line is in.",
  NotTwiceInARow: "You wrote the line before this one. Pass the link to someone else for the next line.",
  LineTaken: "Someone else added a line while you were writing. Read the new line and answer that one instead.",
  StillFolded: "The poem is still folded until its last line is in.",
  NotFinishedYet: "Favourites open once the poem is finished.",
  NoSuchLine: "That line isn't in this poem.",
  OwnLine: "Pick a line someone else wrote.",
};

export const byteLength = (s: string) => new TextEncoder().encode(s).length;
/** One line of verse: single spaces, no line breaks, trimmed. */
export const clean = (s: string) => s.replace(/\s+/g, " ").trim();

export function checkTitle(s: string): string | undefined {
  if (!s) return "Give the poem a title.";
  if (byteLength(s) > MAX_TITLE) return ERROR_WORDS.TitleTooLong;
}
export function checkName(s: string, required = true): string | undefined {
  if (!s) return required ? "Add your name so everyone knows who wrote this line." : undefined;
  if (byteLength(s) > MAX_NAME) return ERROR_WORDS.NameTooLong;
}
export function checkLine(s: string): string | undefined {
  if (!s) return "Write your line first.";
  const over = byteLength(s) - MAX_LINE;
  if (over > 0) return `Trim ${over} character${over === 1 ? "" : "s"} to fit.`;
}
export function checkLength(n: number): string | undefined {
  if (!Number.isInteger(n) || n < MIN_LINES || n > MAX_LINES) return ERROR_WORDS.LengthOutOfRange;
}
/** "87 / 140", counted the way Paseo counts (bytes, so an accented letter can count as two). */
export const counter = (s: string, max: number) => `${byteLength(s)} / ${max}`;

export function poemIdFromHash(h: string): number | null {
  const m = /^#p=(\d{1,9})$/.exec(h.trim());
  if (!m) return null;
  const n = Number(m[1]);
  return n > 0 ? n : null;
}
export const shortAddr = (a: string, n = 4) => (a.length > 2 * n + 4 ? `${a.slice(0, n + 2)}…${a.slice(-n)}` : a);

export function fmtDate(t: number, withYear = false): string {
  return new Date(t * 1000).toLocaleDateString("en-GB", { day: "numeric", month: "short", ...(withYear ? { year: "numeric" } : {}) });
}
export function agoWords(t: number, now: number): string {
  const s = Math.max(0, now - t);
  if (s < 90) return "just now";
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < DAY) { const h = Math.round(s / 3600); return `${h} hour${h === 1 ? "" : "s"} ago`; }
  const d = Math.round(s / DAY);
  if (d === 1) return "yesterday";
  if (d < 14) return `${d} days ago`;
  return fmtDate(t);
}

export type Turn =
  | "finished" // every line is in
  | "yours" // you can write the next line
  | "wait" // you wrote the line before, so someone else goes next
  | "last"; // the next line is the poem's last one, and it's yours to write

/** Whose turn it is for `me` (an h160 in lower case, or null when nobody is signed in). */
export function turnOf(p: Pick<Poem, "written" | "length" | "lastWriter">, me: string | null): Turn {
  if (p.written >= p.length) return "finished";
  if (me && p.lastWriter.toLowerCase() === me.toLowerCase()) return "wait";
  return p.written + 1 === p.length ? "last" : "yours";
}

export const linesLeft = (p: Pick<Poem, "written" | "length">) => Math.max(0, p.length - p.written);
export function progressWords(p: Pick<Poem, "written" | "length">): string {
  const left = linesLeft(p);
  if (left === 0) return `Finished · all ${p.length} lines`;
  if (left === 1) return `Line ${p.written} of ${p.length} · one line to go`;
  return `Line ${p.written} of ${p.length} · ${left} lines to go`;
}
/** Folded strips to draw above the visible line: every line before the newest. */
export const foldedCount = (p: Pick<Poem, "written">) => Math.max(0, p.written - 1);

/** The line with the most favourites, or null when nobody picked one (ties go to the earlier line). */
export function topLine(lines: Line[]): Line | null {
  let best: Line | null = null;
  for (const l of lines) if (l.favs > 0 && (!best || l.favs > best.favs)) best = l;
  return best;
}
/** Picks a favourite in a local copy of the poem, moving it if one was picked before. */
export function moveFavourite(lines: Line[], from: number, to: number): Line[] {
  return lines.map((l) => ({ ...l, favs: l.favs - (l.number === from ? 1 : 0) + (l.number === to ? 1 : 0) }));
}

/** The poem as plain text, for copying. */
export function poemText(title: string, lines: Line[]): string {
  const credits = [...new Set(lines.map((l) => l.name).filter(Boolean))];
  return `${title}\n\n${lines.map((l) => l.text).join("\n")}\n\nBy ${listWords(credits)}, one line each, passed hand to hand.`;
}
export function listWords(xs: string[]): string {
  if (xs.length <= 1) return xs[0] ?? "";
  return `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`;
}

/** Writers in the order they first wrote, with how many lines each wrote. */
export function writersOf(lines: Line[]): Writer[] {
  const out: Writer[] = [];
  for (const l of lines) {
    const w = out.find((x) => x.who === l.who);
    if (w) { w.lines += 1; w.lastAt = l.at; } else out.push({ who: l.who, name: l.name, lines: 1, lastAt: l.at, favourite: 0 });
  }
  return out;
}

// ── The sample poem, played on this device only ──
const S = (n: number) => `0x00000000000000000000000000000000000000${(0xb0 + n).toString(16)}`;
export const SAMPLE_FRIENDS = [
  { who: S(1), name: "Mira" },
  { who: S(2), name: "Tomás" },
  { who: S(3), name: "Jo" },
  { who: S(4), name: "Ade" },
];
export const SAMPLE_TITLE = "What the tide left on the step";
/** Lines one to seven are written before you arrive. You write line eight; two friends finish it. */
export const SAMPLE_BEFORE = [
  "The tide came in at four and left a key.",
  "Nobody on our street could say what it opened,",
  "though my aunt swore it fit the church's smallest door,",
  "the one they paint over every spring and never use.",
  "Behind it, she said, the bells keep a spare silence",
  "for weddings that go quiet halfway through the vows.",
  "I keep mine in a jar beside the salt.",
];
export const SAMPLE_AFTER = [
  "Some mornings it hums, like a kettle thinking it over,",
  "and the sea comes back up the step to ask for it.",
];
export const SAMPLE_LENGTH = SAMPLE_BEFORE.length + 1 + SAMPLE_AFTER.length;

/** The sample's first seven lines, written by friends over the last day. */
export function sampleStart(now: number): Line[] {
  return SAMPLE_BEFORE.map((text, i) => {
    const f = SAMPLE_FRIENDS[i % SAMPLE_FRIENDS.length];
    return { number: i + 1, who: f.who, name: f.name, at: now - (SAMPLE_BEFORE.length - i) * 3 * 3600, text, favs: 0 };
  });
}
export const samplePoem = (now: number): Poem => fromLines(0, SAMPLE_TITLE, SAMPLE_LENGTH, sampleStart(now), now);
/** Builds a poem from its lines (the sample keeps every line on this device and folds them the same way). */
export function fromLines(id: number, title: string, length: number, lines: Line[], now: number): Poem {
  const last = lines[lines.length - 1];
  const done = lines.length >= length;
  return {
    id, title, length, written: lines.length, starter: lines[0].who, startedAt: lines[0].at,
    finishedAt: done ? last.at : 0, lastWriter: last.who, now, last, writers: writersOf(lines),
    lines: done ? lines : null,
  };
}
/** The next sample friend to write, never the one who wrote the line before. */
export function nextSampleFriend(lastWho: string, n: number) {
  const pool = SAMPLE_FRIENDS.filter((f) => f.who !== lastWho);
  return pool[n % pool.length];
}
