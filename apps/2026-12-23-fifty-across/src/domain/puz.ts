// Reads the files crossword programs save: .puz (Across Lite, since the 1990s) and .ipuz (JSON).
// Pure. Everything about a file is untrusted.

import { answersOf, faultOf, shapeOf, type GridFault, type Puzzle } from "./puzzle.ts";

export type Read = { ok: true; puzzle: Puzzle } | { ok: false; why: GridFault | "unknown" | "scrambled" | "no-answers" };

/** Old files are Windows-1252, new ones UTF-8. */
const words = (b: Uint8Array): string => {
  try { return new TextDecoder("utf-8", { fatal: true }).decode(b); } catch { return new TextDecoder("windows-1252").decode(b); }
};
const tidy = (s: string): string => s.replace(/\s+/g, " ").trim();

function finish(p: Puzzle): Read {
  const why = faultOf(p);
  return why ? { ok: false, why } : { ok: true, puzzle: p };
}

function readPuz(b: Uint8Array): Read {
  const w = b[0x2c] ?? 0, h = b[0x2d] ?? 0, view = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const count = view.getUint16(0x2e, true);
  if (view.getUint16(0x32, true) !== 0) return { ok: false, why: "scrambled" };
  const grid = words(b.slice(0x34, 0x34 + w * h)).replace(/[.:]/g, "#").toUpperCase();
  if (/^[X#]+$/.test(grid)) return { ok: false, why: "no-answers" };
  const rows = Array.from({ length: h }, (_, r) => grid.slice(r * w, r * w + w));
  // title, author, copyright, clues in order of number with across before down, notes
  const strings: string[] = [];
  let from = 0x34 + 2 * w * h;
  for (let i = from; i < b.length && strings.length < count + 3; i++) if (b[i] === 0) { strings.push(tidy(words(b.slice(from, i)))); from = i + 1; }
  const order = answersOf(shapeOf(rows)).sort((x, y) => x.n - y.n || (x.dir === "across" ? -1 : 1));
  if (order.length !== count) return { ok: false, why: "clue" };
  const clues = Object.fromEntries(order.map((a, i) => [a.id, strings[3 + i] ?? ""]));
  return finish({ title: (strings[0] || "Untitled").slice(0, 48), by: (strings[1] || "").replace(/^by /i, "").slice(0, 32) || "Unnamed", rows, clues });
}

interface Ipuz { title?: unknown; author?: unknown; solution?: unknown; clues?: Record<string, unknown> }
function readIpuz(j: Ipuz): Read {
  if (!Array.isArray(j.solution)) return { ok: false, why: "no-answers" };
  const letter = (x: unknown): string => {
    const v = typeof x === "object" && x !== null ? (x as { value?: unknown }).value : x;
    return v === "#" || v === null || v === undefined ? "#" : String(v).toUpperCase();
  };
  const rows = j.solution.map((r) => (Array.isArray(r) ? r.map(letter).join("") : ""));
  const clues: Record<string, string> = {};
  for (const [name, side] of [["Across", "A"], ["Down", "D"]] as const) {
    const list = j.clues?.[name];
    if (Array.isArray(list)) for (const c of list as unknown[]) {
      const [n, clue] = Array.isArray(c) ? c : [(c as { number?: unknown })?.number, (c as { clue?: unknown })?.clue];
      if (n !== undefined && typeof clue === "string") clues[`${String(n)}${side}`] = tidy(clue.replace(/<[^>]*>/g, ""));
    }
  }
  return finish({ title: tidy(String(j.title ?? "Untitled")).slice(0, 48) || "Untitled", by: tidy(String(j.author ?? "")).replace(/^by /i, "").slice(0, 32) || "Unnamed", rows, clues });
}

export function readFile(bytes: Uint8Array): Read {
  try {
    if (bytes.length > 0x34 && words(bytes.slice(2, 13)) === "ACROSS&DOWN") return readPuz(bytes);
    const t = words(bytes).trim().replace(/^ipuz\(|\)$/g, "");
    if (t.startsWith("{")) return readIpuz(JSON.parse(t) as Ipuz);
  } catch { /* not a crossword */ }
  return { ok: false, why: "unknown" };
}

/** The puzzle as an .ipuz file, which any crossword program opens. This is the copy a buyer keeps. */
export function toIpuz(p: Puzzle): string {
  const answers = answersOf(shapeOf(p.rows)), w = p.rows[0]!.length;
  const starts = new Map(answers.map((a) => [a.cells[0]!, a.n]));
  const list = (side: "across" | "down") => answers.filter((a) => a.dir === side).map((a) => [a.n, p.clues[a.id] ?? ""]);
  return JSON.stringify({
    version: "http://ipuz.org/v2", kind: ["http://ipuz.org/crossword#1"], title: p.title, author: p.by,
    dimensions: { width: w, height: p.rows.length },
    puzzle: p.rows.map((r, y) => [...r].map((ch, x) => (ch === "#" ? "#" : starts.get(y * w + x) ?? 0))),
    solution: p.rows.map((r) => [...r]),
    clues: { Across: list("across"), Down: list("down") },
  });
}
