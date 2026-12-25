// A crossword in words: naming a clue, reading a typed answer, and putting it into the grid. Pure.

import { canType, type Board, type Hand, type Marks } from "./play.ts";
import type { Answer } from "./puzzle.ts";

/** "12 Down (5)". */
export const clueName = (a: Answer): string => `${a.n} ${a.dir === "across" ? "Across" : "Down"} (${a.cells.length})`;
/** The letters so far: "L E _ _ _". */
export const soFar = (m: Marks, a: Answer): string => a.cells.map((i) => m.letters[i] || "_").join(" ");
export const asked = (b: Board, m: Marks, a: Answer): string => `${clueName(a)}: ${b.clues[a.id] ?? "this clue is in the rest"}\n${soFar(m, a)}`;

export interface Said {
  /** The clue they named, or null when they named none. */
  clue: Answer | null;
  /** They named a clue that isn’t there. */
  unknown: string | null;
  /** The letters of an answer, or "". */
  word: string;
}
/** "leads", "12 down", "12d leads", "12 Down: LEADS". */
export function hear(b: Board, text: string): Said {
  const t = text.normalize("NFD").replace(/\p{M}/gu, "").trim();
  const m = /^(\d{1,3})\s*(a|d|across|down)\b[\s:.,-]*(.*)$/i.exec(t);
  const word = (s: string) => s.toUpperCase().replace(/[^A-Z]/g, "");
  if (!m) return { clue: null, unknown: null, word: word(t) };
  const id = `${Number(m[1])}${m[2]![0]!.toUpperCase()}`, clue = b.answers.find((a) => a.id === id) ?? null;
  return { clue, unknown: clue ? null : id, word: word(m[3]!) };
}

/** Writes a whole answer. Letters for locked squares are left out and counted. */
export function writeIn(b: Board, m: Marks, a: Answer, word: string): { marks: Marks; locked: number; changed: number } {
  const letters = [...m.letters];
  let locked = 0, changed = 0;
  const touched = new Set<number>();
  a.cells.forEach((i, k) => {
    const ch = word[k]!;
    if (!canType(b, i)) { locked++; return; }
    if (letters[i] && letters[i] !== ch) changed++;
    if (letters[i] !== ch) touched.add(i);
    letters[i] = ch;
  });
  return { marks: { letters, shown: m.shown.filter((i) => !touched.has(i)) }, locked, changed };
}

/** The hand for a clue’s name, or null when it cannot be read. */
export function handFor(b: Board, id: string): Hand | null {
  const a = b.answers.find((x) => x.id === id);
  return a && a.cells[0]! < b.open ? { cell: a.cells[0]!, dir: a.dir } : null;
}
