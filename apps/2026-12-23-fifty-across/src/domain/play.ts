// One solver's grid: the letters in it, the square in hand, and what a key does. Pure.

import { answersOf, type Answer, type Dir, type Front, type Puzzle } from "./puzzle.ts";

/** What is kept on the phone, and shared with the chat. */
export interface Marks {
  /** A letter or "" for every square. */
  letters: string[];
  /** Squares whose letter was shown. */
  shown: number[];
}
export interface Hand { cell: number; dir: Dir }
export interface Board {
  width: number;
  shape: string;
  answers: Answer[];
  /** Squares from here on are locked. The number of squares when nothing is. */
  open: number;
  /** The right letters, as far as this phone knows them. */
  right: string;
  clues: Record<string, string>;
}

export function boardOf(front: Front, whole: Puzzle | null): Board {
  const shape = front.shape.join("");
  return {
    width: front.width, shape, answers: answersOf(front.shape),
    open: whole ? shape.length : front.cut * front.width,
    right: whole ? whole.rows.join("") : front.free.join(""),
    clues: whole ? whole.clues : front.clues,
  };
}

export const blank = (b: Board): Marks => ({ letters: Array.from({ length: b.shape.length }, () => ""), shown: [] });
/** Marks read back from storage, with anything that does not fit this board left out. */
export function loadMarks(b: Board, x: unknown): Marks {
  const m = (typeof x === "object" && x !== null ? x : {}) as { letters?: unknown; shown?: unknown };
  const clean = blank(b);
  if (Array.isArray(m.letters)) m.letters.forEach((ch: unknown, i) => { if (typeof ch === "string" && /^[A-Z]$/.test(ch) && canType(b, i)) clean.letters[i] = ch; });
  if (Array.isArray(m.shown)) clean.shown = m.shown.filter((i): i is number => typeof i === "number" && canType(b, i) && clean.letters[i] !== "");
  return clean;
}

export const isWhite = (b: Board, i: number): boolean => i >= 0 && i < b.shape.length && b.shape[i] !== "#";
export const canType = (b: Board, i: number): boolean => isWhite(b, i) && i < b.open;
export const answerAt = (b: Board, h: Hand): Answer | null => b.answers.find((a) => a.dir === h.dir && a.cells.includes(h.cell)) ?? null;
/** The answer in hand, or the crossing one when the square has only that. */
export const inHand = (b: Board, h: Hand): Answer => answerAt(b, h) ?? answerAt(b, { cell: h.cell, dir: other(h.dir) }) ?? b.answers[0]!;
export const other = (d: Dir): Dir => (d === "across" ? "down" : "across");
/** Answers whose clue can be read. */
export const readable = (b: Board): Answer[] => b.answers.filter((a) => a.cells[0]! < b.open);

/** The first empty square of an answer that can be typed in, else its first square. */
export const enter = (b: Board, m: Marks, a: Answer): Hand => ({ cell: a.cells.find((i) => canType(b, i) && !m.letters[i]) ?? a.cells[0]!, dir: a.dir });

/**
 * Where the hand starts. On an empty grid, the first clue. Otherwise the answer that runs on into the
 * locked half and has the fewest squares left to fill, because that is where the rest begins.
 */
export function pickUp(b: Board, m: Marks): Hand {
  const list = readable(b), left = (a: Answer) => a.cells.filter((i) => canType(b, i) && !m.letters[i]).length;
  if (m.letters.every((ch) => !ch)) return enter(b, m, list[0]!);
  const on = list.filter((a) => a.cells.some((i) => i >= b.open) && left(a) > 0).sort((x, y) => left(x) - left(y));
  return enter(b, m, on[0] ?? list.find((a) => left(a) > 0) ?? list[0]!);
}

/** Tapping the square in hand turns the corner; tapping another keeps the direction where it can. */
export function tap(b: Board, h: Hand, cell: number): Hand {
  if (!canType(b, cell)) return h;
  const dir = cell === h.cell ? other(h.dir) : h.dir;
  return answerAt(b, { cell, dir }) ? { cell, dir } : { cell, dir: other(dir) };
}

export const isFull = (m: Marks, a: Answer): boolean => a.cells.every((i) => m.letters[i]);

/** The next clue that can be read, forwards or back, an unfinished one first when `unfinished`. */
export function turn(b: Board, m: Marks, h: Hand, by: 1 | -1, unfinished = false): Hand {
  const list = readable(b), at = list.findIndex((a) => a.id === inHand(b, h).id);
  for (let k = 1; k <= list.length; k++) {
    const a = list[(((at + by * k) % list.length) + list.length) % list.length]!;
    if (!unfinished || a.cells.some((i) => canType(b, i) && !m.letters[i])) return enter(b, m, a);
  }
  return h;
}

/** Types a letter. The hand moves to the answer's next empty square, then to the next clue with one. */
export function type(b: Board, m: Marks, h: Hand, ch: string): { marks: Marks; hand: Hand } {
  if (!canType(b, h.cell) || !/^[A-Z]$/.test(ch)) return { marks: m, hand: h };
  const letters = [...m.letters];
  letters[h.cell] = ch;
  const marks = { letters, shown: ch === m.letters[h.cell] ? m.shown : m.shown.filter((i) => i !== h.cell) };
  const a = inHand(b, h), at = a.cells.indexOf(h.cell);
  const after = a.cells.slice(at + 1).filter((i) => canType(b, i));
  const next = after.find((i) => !letters[i]) ?? a.cells.find((i) => canType(b, i) && !letters[i]);
  if (next !== undefined) return { marks, hand: { cell: next, dir: a.dir } };
  // An answer that runs on into locked squares keeps the hand: the lock is what comes next.
  if (a.cells.some((i) => i >= b.open)) return { marks, hand: h };
  return { marks, hand: turn(b, marks, h, 1, true) };
}

/** Clears the square in hand, or steps back and clears that one. */
export function erase(b: Board, m: Marks, h: Hand): { marks: Marks; hand: Hand } {
  const a = inHand(b, h), at = a.cells.indexOf(h.cell);
  const cell = m.letters[h.cell] ? h.cell : a.cells[Math.max(0, at - 1)]!;
  if (!canType(b, cell)) return { marks: m, hand: h };
  const letters = [...m.letters];
  letters[cell] = "";
  return { marks: { letters, shown: m.shown.filter((i) => i !== cell) }, hand: { cell, dir: a.dir } };
}

/** Arrow keys: to the next white square that way, turning first when the hand faces across it. */
export function step(b: Board, h: Hand, dr: number, dc: number): Hand {
  const dir: Dir = dr === 0 ? "across" : "down";
  if (dir !== h.dir && answerAt(b, { cell: h.cell, dir })) return { cell: h.cell, dir };
  const height = b.shape.length / b.width;
  let r = Math.floor(h.cell / b.width) + dr, c = (h.cell % b.width) + dc;
  while (r >= 0 && c >= 0 && r < height && c < b.width) {
    const i = r * b.width + c;
    if (canType(b, i)) return { cell: i, dir: answerAt(b, { cell: i, dir }) ? dir : other(dir) };
    r += dr; c += dc;
  }
  return h;
}

/** Puts the right letter in the square in hand, and remembers that it was shown. */
export function show(b: Board, m: Marks, h: Hand): { marks: Marks; hand: Hand } {
  const ch = b.right[h.cell];
  if (!ch || !canType(b, h.cell) || m.letters[h.cell] === ch) return { marks: m, hand: h };
  const next = type(b, m, h, ch);
  return { marks: { ...next.marks, shown: [...next.marks.shown, h.cell].sort((x, y) => x - y) }, hand: next.hand };
}

/** Squares with a letter that is not the right one. */
export const wrongs = (b: Board, m: Marks): number[] => m.letters.flatMap((ch, i) => (ch && canType(b, i) && b.right[i] !== ch ? [i] : []));
export const filled = (m: Marks): number => m.letters.filter(Boolean).length;
export const whites = (b: Board): number => b.shape.replace(/#/g, "").length;
/** Every square that can be typed in holds a letter. */
export const isPacked = (b: Board, m: Marks): boolean => m.letters.every((ch, i) => ch || !canType(b, i));
/** The whole grid is in and right. */
export const isDone = (b: Board, m: Marks): boolean => b.open === b.shape.length && m.letters.every((ch, i) => b.shape[i] === "#" || ch === b.right[i]);
/** How many answers are complete, right or not. */
export const answersIn = (b: Board, m: Marks): number => b.answers.filter((a) => isFull(m, a)).length;
/** 0 to 1: how much of the grid holds a letter. The sun stands this high. */
export const morning = (b: Board, m: Marks): number => filled(m) / whites(b);
