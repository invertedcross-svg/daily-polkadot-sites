// A crossword: its squares, its answers, and the cut between the free rows and the locked ones.
// Pure. A square is a number, row by row. "#" is a black square.

export type Dir = "across" | "down";

/** Everything about a puzzle, answers included. Its maker has it, and so has anyone who opened it. */
export interface Puzzle {
  title: string;
  by: string;
  /** The filled grid, one string a row. */
  rows: string[];
  /** The clues by answer id: "9A", "5D". */
  clues: Record<string, string>;
}

export interface Answer {
  id: string;
  n: number;
  dir: Dir;
  cells: number[];
}

/** What anyone may read before paying: the shape, the free rows, and the clues that start in them. */
export interface Front {
  title: string;
  by: string;
  width: number;
  /** The whole grid as "." and "#", one string a row. */
  shape: string[];
  /** How many rows are free. */
  cut: number;
  /** The free rows, filled. */
  free: string[];
  clues: Record<string, string>;
  /** The name of whoever gets a share, in the maker's words. */
  helper?: string;
}

export const MIN_SIDE = 5;
export const MAX_SIDE = 15;

export const shapeOf = (rows: readonly string[]): string[] => rows.map((r) => r.replace(/[^#]/g, "."));

/** The answers in the usual numbering. Runs of one square are not answers. */
export function answersOf(shape: readonly string[]): Answer[] {
  const h = shape.length, w = shape[0]?.length ?? 0;
  const white = (r: number, c: number) => r >= 0 && c >= 0 && r < h && c < w && shape[r]![c] !== "#";
  const out: Answer[] = [];
  let n = 0;
  for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) {
    if (!white(r, c)) continue;
    const across = !white(r, c - 1) && white(r, c + 1), down = !white(r - 1, c) && white(r + 1, c);
    if (!across && !down) continue;
    n++;
    if (across) { const cells: number[] = []; for (let x = c; white(r, x); x++) cells.push(r * w + x); out.push({ id: `${n}A`, n, dir: "across", cells }); }
    if (down) { const cells: number[] = []; for (let y = r; white(y, c); y++) cells.push(y * w + c); out.push({ id: `${n}D`, n, dir: "down", cells }); }
  }
  return out.sort((a, b) => (a.dir === b.dir ? a.n - b.n : a.dir === "across" ? -1 : 1));
}

/** Why a grid cannot be put up, or null when it can. */
export type GridFault = "size" | "ragged" | "letters" | "clue" | "loose";
export function faultOf(p: Puzzle): GridFault | null {
  const h = p.rows.length, w = p.rows[0]?.length ?? 0;
  if (h < MIN_SIDE || h > MAX_SIDE || w < MIN_SIDE || w > MAX_SIDE) return "size";
  if (p.rows.some((r) => r.length !== w)) return "ragged";
  if (p.rows.some((r) => !/^[A-Z#]+$/.test(r))) return "letters";
  const answers = answersOf(shapeOf(p.rows));
  const covered = new Set(answers.flatMap((a) => a.cells));
  if (p.rows.join("").split("").some((ch, i) => ch !== "#" && !covered.has(i))) return "loose";
  if (answers.some((a) => !p.clues[a.id]?.trim())) return "clue";
  return null;
}

/** An answer shows its clue for free when it starts in a free row. */
export const startsFree = (a: Answer, width: number, cut: number): boolean => Math.floor(a.cells[0]! / width) < cut;
/** True when an answer begins in the free rows and ends in the locked ones. */
export const runsOn = (a: Answer, width: number, cut: number): boolean => startsFree(a, width, cut) && Math.floor(a.cells[a.cells.length - 1]! / width) >= cut;

/** The rows where a grid may be cut: at least two on each side, and some answer has to run on. */
export function cutsOf(rows: readonly string[]): number[] {
  const shape = shapeOf(rows), w = shape[0]?.length ?? 0, answers = answersOf(shape);
  const out: number[] = [];
  for (let cut = 2; cut <= rows.length - 2; cut++) if (answers.some((a) => runsOn(a, w, cut))) out.push(cut);
  return out;
}
/** Where the grid is cut unless its maker says otherwise: the nearest place to just under half. */
export function usualCut(rows: readonly string[]): number {
  const want = (rows.length - 1) / 2, cuts = cutsOf(rows);
  return cuts.reduce((best, c) => (Math.abs(c - want) < Math.abs(best - want) ? c : best), cuts[0] ?? Math.max(1, Math.floor(want)));
}

export function frontOf(p: Puzzle, cut: number): Front {
  const shape = shapeOf(p.rows), width = shape[0]!.length;
  const clues: Record<string, string> = {};
  for (const a of answersOf(shape)) if (startsFree(a, width, cut)) clues[a.id] = p.clues[a.id] ?? "";
  return { title: p.title, by: p.by, width, shape, cut, free: p.rows.slice(0, cut), clues };
}

/** True when the opened puzzle is the one its front belongs to. */
export function matches(front: Front, p: Puzzle): boolean {
  const again = frontOf(p, front.cut);
  return JSON.stringify([again.shape, again.free, again.clues, again.title, again.by]) === JSON.stringify([front.shape, front.free, front.clues, front.title, front.by]);
}
