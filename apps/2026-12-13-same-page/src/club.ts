// Pure logic for Same Page: no DOM, no chain. Tested by tools/test-club.ts.

export const ZERO = "0x0000000000000000000000000000000000000000";
export const SAMPLE_ME = "0x00000000000000000000000000000000000000a5";
export const MAX_TITLE = 60;
export const MAX_AUTHOR = 48;
export const MAX_NAME = 24;
export const MAX_NOTE = 280;
export const MAX_CHAPTERS = 150;
export const MAX_READERS = 40;
const DAY = 86400;

export interface Reader { who: string; name: string; at: number; joinedAt: number; movedAt: number }
export interface Note { index: number; who: string; chapter: number; at: number; gone: boolean; text: string }
export interface Club {
  id: number; title: string; author: string; chapters: number; finishBy: number; starter: string; startedAt: number;
  now: number; readers: Reader[]; notes: Note[];
}

/** Plain words for every custom error in SamePage.sol. */
export const ERROR_WORDS: Record<string, string> = {
  NoSuchClub: "There's no club at this link.",
  TitleEmpty: "Give the book a title.",
  TitleTooLong: `The title is too long. Keep it under ${MAX_TITLE} characters.`,
  AuthorTooLong: `The author's name is too long. Keep it under ${MAX_AUTHOR} characters.`,
  ChaptersOutOfRange: `A book needs between 1 and ${MAX_CHAPTERS} chapters here.`,
  FinishByPassed: "The finish date has already passed. Pick a later day or leave it empty.",
  NameEmpty: "Add your name so the club knows whose bookmark this is.",
  NameTooLong: `Your name is too long. Keep it under ${MAX_NAME} characters.`,
  ClubFull: `This club already has ${MAX_READERS} readers, which is as many as one club holds.`,
  ChapterOutOfRange: "That chapter isn't in this book.",
  NotInClub: "Save your place in this club before leaving notes.",
  NotThereYet: "You can only write about chapters you've finished. Move your bookmark first.",
  NoteEmpty: "Write something in the note first.",
  NoteTooLong: `The note is too long. Keep it under ${MAX_NOTE} characters.`,
  NotesFull: "This club has as many notes as one club can hold.",
  NoSuchNote: "That note is already gone.",
  NotYourNote: "You can only remove your own notes.",
};

export const byteLength = (s: string) => new TextEncoder().encode(s).length;
export const clean = (s: string) => s.replace(/\s+/g, " ").trim();
/** Notes keep their line breaks, but no runs of blank lines or trailing space. */
export const cleanNote = (s: string) => s.replace(/[ \t]+/g, " ").replace(/ *\n */g, "\n").replace(/\n{3,}/g, "\n\n").trim();

export function checkTitle(s: string): string | undefined {
  if (!s) return "Give the book a title.";
  if (byteLength(s) > MAX_TITLE) return ERROR_WORDS.TitleTooLong;
}
export function checkAuthor(s: string): string | undefined {
  if (byteLength(s) > MAX_AUTHOR) return ERROR_WORDS.AuthorTooLong;
}
export function checkName(s: string): string | undefined {
  if (!s) return "Add your name so the club knows whose bookmark this is.";
  if (byteLength(s) > MAX_NAME) return ERROR_WORDS.NameTooLong;
}
export function checkChapters(raw: string): { n?: number; err?: string } {
  if (!raw.trim()) return { err: "How many chapters does the book have?" };
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 1 || n > MAX_CHAPTERS) return { err: ERROR_WORDS.ChaptersOutOfRange };
  return { n };
}
export function checkNote(s: string): string | undefined {
  if (!s) return "Write something in the note first.";
  if (byteLength(s) > MAX_NOTE) return `That's ${byteLength(s) - MAX_NOTE} characters too long.`;
}
/** A yyyy-mm-dd date picked by the person becomes the end of that day in their own time zone. */
export function finishFromDate(value: string): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!m) return 0;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 23, 59, 59);
  return Math.floor(d.getTime() / 1000);
}
export function checkFinish(value: string, now: number): string | undefined {
  if (!value) return;
  const t = finishFromDate(value);
  if (!t) return "Pick a date, or leave it empty.";
  if (t <= now) return "Pick a day after today, or leave it empty.";
}
export const dateInput = (t: number) => {
  const d = new Date(t * 1000);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
export const clampChapter = (n: number, max: number) => Math.min(max, Math.max(0, Math.round(Number.isFinite(n) ? n : 0)));

export function clubIdFromHash(h: string): number | null {
  const m = /^#c=(\d{1,9})$/.exec(h);
  if (!m) return null;
  const n = Number(m[1]);
  return n > 0 ? n : null;
}
export const shortAddr = (a: string, n = 4) => (a.length > 2 * n + 4 ? `${a.slice(0, n + 2)}…${a.slice(-n)}` : a);

// ── Dates ──
export const fmtDate = (t: number, withYear = false) =>
  new Date(t * 1000).toLocaleDateString(undefined, { day: "numeric", month: "short", ...(withYear ? { year: "numeric" } : {}) });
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
export function daysLeft(finishBy: number, now: number): number {
  return Math.ceil((finishBy - now) / DAY);
}

// ── Pace ──
const one = (x: number) => {
  const r = Math.round(x * 10) / 10;
  return Number.isInteger(r) ? String(r) : r.toFixed(1);
};
const chap = (x: string) => `${x} chapter${x === "1" ? "" : "s"}`;
/** What one reader needs to read to finish on time, in plain words. */
export function paceWords(chapters: number, at: number, finishBy: number, now: number): string {
  const left = chapters - at;
  if (left <= 0) return "You've finished the book.";
  if (!finishBy) return `${chap(String(left))} to go.`;
  const days = daysLeft(finishBy, now);
  if (days <= 0) return `The finish date has passed, with ${chap(String(left))} to go.`;
  const perDay = left / days;
  if (days === 1) return `${chap(String(left))} to go, and the finish date is today.`;
  if (perDay >= 0.95) return `${chap(String(left))} to go: about ${chap(one(perDay))} a day.`;
  const perWeek = perDay * 7;
  if (perWeek >= 0.95 && days >= 7) return `${chap(String(left))} to go: about ${chap(one(perWeek))} a week.`;
  return `${chap(String(left))} to go over ${days} days, an easy pace.`;
}
/** Where an even schedule from the club's start to its finish date would be today. */
export function expectedAt(club: Pick<Club, "chapters" | "finishBy" | "startedAt">, now: number): number | null {
  if (!club.finishBy || club.finishBy <= club.startedAt) return null;
  const f = (now - club.startedAt) / (club.finishBy - club.startedAt);
  return Math.min(club.chapters, Math.max(0, f * club.chapters));
}
export type Standing = "done" | "ahead" | "on" | "behind" | "none";
export function standing(club: Pick<Club, "chapters" | "finishBy" | "startedAt">, at: number, now: number): Standing {
  if (at >= club.chapters) return "done";
  const e = expectedAt(club, now);
  if (e === null) return "none";
  const slack = Math.max(1, club.chapters * 0.05);
  if (at >= e + slack) return "ahead";
  if (at <= e - slack - 0.5) return "behind";
  return "on";
}
export const STANDING_WORDS: Record<Standing, string> = { done: "Finished", ahead: "Ahead", on: "On pace", behind: "Behind", none: "" };

// ── Notes and folding ──
export interface ChapterGroup { chapter: number; notes: Note[]; open: boolean }
/**
 * Groups live notes by chapter, oldest chapter first. A chapter is open when the viewer has finished it,
 * or when they chose to peek at it. Removed notes are left out.
 */
export function groupNotes(notes: Note[], myAt: number, peeked: ReadonlySet<number>, peekAll: boolean): ChapterGroup[] {
  const by = new Map<number, Note[]>();
  for (const n of notes) {
    if (n.gone) continue;
    const list = by.get(n.chapter) ?? [];
    list.push(n);
    by.set(n.chapter, list);
  }
  return [...by.keys()].sort((a, b) => a - b).map((chapter) => ({
    chapter,
    notes: by.get(chapter)!.sort((a, b) => a.at - b.at || a.index - b.index),
    open: chapter <= myAt || peekAll || peeked.has(chapter),
  }));
}
export function foldedCount(groups: ChapterGroup[]): number {
  return groups.filter((g) => !g.open).reduce((s, g) => s + g.notes.length, 0);
}
/** Readers sorted furthest first, then by name, so the track reads like a race nobody has to win. */
export function byPlace(readers: Reader[]): Reader[] {
  return [...readers].sort((a, b) => b.at - a.at || a.name.localeCompare(b.name));
}
export function summary(club: Club): string {
  const n = club.readers.length;
  if (!n) return "No readers yet.";
  const done = club.readers.filter((r) => r.at >= club.chapters).length;
  const min = Math.min(...club.readers.map((r) => r.at));
  const parts = [`${n} reader${n === 1 ? "" : "s"}`];
  if (done) parts.push(`${done} finished`);
  if (n > 1 && min < club.chapters) parts.push(min === 0 ? "someone hasn't started" : `everyone has finished chapter ${min}`);
  return parts.join(" · ");
}
/** The earliest chapter nobody has passed: safe ground for a group chat. */
export const safeChapter = (club: Club) => (club.readers.length ? Math.min(...club.readers.map((r) => r.at)) : 0);

// ── Ribbons ──
export const RIBBONS = 8;
/** Ribbon colour slot by join order, so it stays the same for everyone. */
export const ribbonOf = (club: Club, who: string) => Math.max(0, club.readers.findIndex((r) => r.who === who)) % RIBBONS;

// ── Sample ──
export function sampleClub(now: number): Club {
  const ago = (d: number, h = 0) => now - d * DAY - h * 3600;
  const r = (who: string, name: string, at: number, joined: number, moved: number): Reader => ({ who, name, at, joinedAt: ago(joined), movedAt: moved });
  const readers: Reader[] = [
    r("0x00000000000000000000000000000000000000b1", "Ana", 6, 9, ago(0, 3)),
    r(SAMPLE_ME, "You", 5, 9, ago(1, 2)),
    r("0x00000000000000000000000000000000000000b2", "Mira", 9, 8, ago(0, 20)),
    r("0x00000000000000000000000000000000000000b3", "Tom", 3, 8, ago(4)),
    r("0x00000000000000000000000000000000000000b4", "Sol", 5, 6, ago(2, 5)),
  ];
  const n = (index: number, who: string, chapter: number, d: number, h: number, text: string): Note =>
    ({ index, who, chapter, at: ago(d, h), gone: false, text });
  const [ana, , mira, tom, sol] = readers.map((x) => x.who);
  const notes: Note[] = [
    n(0, mira, 1, 7, 4, "Nick says he's slow to judge people, then spends the whole chapter judging people. Already suspicious of him."),
    n(1, tom, 1, 6, 9, "The green light at the end of the dock. Making a note so I can come back to it."),
    n(2, ana, 2, 5, 2, "The valley of ashes is such a grim contrast to the parties. The billboard eyes are creepy."),
    n(3, sol, 3, 3, 1, "First party. Everyone talks about Gatsby and nobody seems to know him."),
    n(4, ana, 4, 2, 6, "Gatsby's life story sounds rehearsed. I don't believe the bit about Oxford."),
    n(5, SAMPLE_ME, 5, 1, 2, "The scene with the shirts is the most human he's been so far."),
    n(6, mira, 7, 1, 10, "That hotel room scene. The heat makes everything worse."),
    n(7, mira, 8, 0, 22, "I need someone to finish this so we can talk."),
    n(8, ana, 6, 0, 3, "So that's where the name comes from."),
  ];
  return {
    id: 0, title: "The Great Gatsby", author: "F. Scott Fitzgerald", chapters: 9,
    finishBy: ago(-12) - (ago(-12) % DAY) + DAY - 60, starter: ana, startedAt: ago(9), now, readers, notes,
  };
}
