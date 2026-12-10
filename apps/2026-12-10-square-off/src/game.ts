// Pure game logic for Square Off. No DOM. Mirrors contracts/SquareOff.sol exactly.

export const OPEN = 0, PLAYING = 1, OVER = 2;
export const NO_LINE = 0xffff;
export const SIZES = [3, 4, 5, 6] as const;
export const SEATS = [2, 3, 4] as const;
export const TURN_TIMES = [
  { seconds: 3600 * 4, label: "4 hours" },
  { seconds: 86400, label: "1 day" },
  { seconds: 86400 * 3, label: "3 days" },
] as const;
export const INKS = ["jade", "plum", "saffron", "slate"] as const;
export type Ink = (typeof INKS)[number];
export const MAX_NAME_BYTES = 20;

export interface Player { address: string; name: string }
export interface Game {
  id: number;
  size: number; // boxes per side
  seats: number;
  status: number;
  turn: number;
  turnSeconds: number;
  lastMoveAt: number;
  moves: number;
  lastLine: number;
  lines: bigint;
  boxes: bigint;
  players: Player[];
  now: number; // chain clock when read
}

// ── Geometry ──
export const lineCount = (n: number) => 2 * n * (n + 1);
export const hCount = (n: number) => n * (n + 1);
export interface Seg { r: number; c: number; horizontal: boolean } // from dot (r,c) right or down
export function seg(n: number, line: number): Seg {
  const h = hCount(n);
  if (line < h) return { r: Math.floor(line / n), c: line % n, horizontal: true };
  const v = line - h;
  return { r: Math.floor(v / (n + 1)), c: v % (n + 1), horizontal: false };
}
export const hLine = (n: number, r: number, c: number) => r * n + c;
export const vLine = (n: number, r: number, c: number) => hCount(n) + r * (n + 1) + c;
export const sides = (n: number, r: number, c: number) => [hLine(n, r, c), hLine(n, r + 1, c), vLine(n, r, c), vLine(n, r, c + 1)];
export function boxesOf(n: number, line: number): [number, number][] {
  const s = seg(n, line);
  const out: [number, number][] = [];
  if (s.horizontal) { if (s.r > 0) out.push([s.r - 1, s.c]); if (s.r < n) out.push([s.r, s.c]); }
  else { if (s.c > 0) out.push([s.r, s.c - 1]); if (s.c < n) out.push([s.r, s.c]); }
  return out;
}
export const has = (lines: bigint, l: number) => ((lines >> BigInt(l)) & 1n) === 1n;
export const sideCount = (n: number, lines: bigint, r: number, c: number) => sides(n, r, c).filter((l) => has(lines, l)).length;
export const ownerOf = (boxes: bigint, n: number, r: number, c: number) => Number((boxes >> BigInt(3 * (r * n + c))) & 7n) - 1;

/** Dot names like a chart: columns A–G left to right, rows 1–7 top to bottom. */
export const dotName = (r: number, c: number) => `${String.fromCharCode(65 + c)}${r + 1}`;
export function lineName(n: number, line: number) {
  const s = seg(n, line);
  return s.horizontal ? `${dotName(s.r, s.c)} to ${dotName(s.r, s.c + 1)}` : `${dotName(s.r, s.c)} to ${dotName(s.r + 1, s.c)}`;
}

// ── Rules ──
export interface MoveResult { lines: bigint; boxes: bigint; claimed: number; keepsTurn: boolean; over: boolean }
export function applyLine(n: number, lines: bigint, boxes: bigint, line: number, seat: number): MoveResult {
  if (line < 0 || line >= lineCount(n)) throw new Error("NoSuchLine");
  if (has(lines, line)) throw new Error("LineTaken");
  const next = lines | (1n << BigInt(line));
  let claimed = 0;
  let b = boxes;
  for (const [r, c] of boxesOf(n, line)) {
    if (sideCount(n, next, r, c) === 4) { b |= BigInt(seat + 1) << BigInt(3 * (r * n + c)); claimed++; }
  }
  const over = popcount(next) === lineCount(n);
  return { lines: next, boxes: b, claimed, keepsTurn: claimed > 0, over };
}
export function popcount(x: bigint) { let k = 0; while (x) { k += Number(x & 1n); x >>= 1n; } return k; }

/** Apply a move to a whole game (used for practice and optimistic previews). */
export function playLine(g: Game, line: number, now: number): Game {
  const r = applyLine(g.size, g.lines, g.boxes, line, g.turn);
  return {
    ...g, lines: r.lines, boxes: r.boxes, moves: g.moves + 1, lastLine: line, lastMoveAt: now,
    status: r.over ? OVER : g.status,
    turn: r.over || r.keepsTurn ? g.turn : (g.turn + 1) % g.players.length,
  };
}

export function scores(g: Pick<Game, "size" | "boxes" | "players">): number[] {
  const s = g.players.map(() => 0);
  for (let r = 0; r < g.size; r++) for (let c = 0; c < g.size; c++) { const o = ownerOf(g.boxes, g.size, r, c); if (o >= 0 && o < s.length) s[o]++; }
  return s;
}
/** Seats with the top score; several when tied. */
export function leaders(g: Pick<Game, "size" | "boxes" | "players">): number[] {
  const s = scores(g);
  const top = Math.max(...s);
  return s.map((v, i) => (v === top ? i : -1)).filter((i) => i >= 0);
}
export const boxesLeft = (g: Pick<Game, "size" | "boxes" | "players">) => g.size * g.size - scores(g).reduce((a, b) => a + b, 0);

/** Whether the player to move has run past the turn time. */
export const isLate = (g: Game, now: number) => g.status === PLAYING && now > g.lastMoveAt + g.turnSeconds;
export const lateBy = (g: Game, now: number) => now - (g.lastMoveAt + g.turnSeconds);

export function verdict(g: Game, me: number): string {
  if (g.status === OPEN) {
    const free = g.seats - g.players.length;
    return `Waiting for ${free} more ${free === 1 ? "player" : "players"} to join.`;
  }
  const s = scores(g);
  const lead = leaders(g);
  if (g.status === OVER) {
    if (lead.length > 1) return `A tie at ${s[lead[0]]} boxes between ${listNames(lead.map((i) => g.players[i].name))}.`;
    const w = lead[0];
    return w === me ? `You won with ${s[w]} of ${g.size * g.size} boxes.` : `${g.players[w].name} won with ${s[w]} of ${g.size * g.size} boxes.`;
  }
  const left = boxesLeft(g);
  if (g.moves === 0) return `${g.size * g.size} boxes to claim. Nobody has drawn yet.`;
  if (s.every((v) => v === 0)) return `${left} boxes to claim, none closed yet.`;
  if (lead.length > 1) return `Level at ${s[lead[0]]} each, ${left} ${left === 1 ? "box" : "boxes"} left.`;
  const who = lead[0] === me ? "You lead" : `${g.players[lead[0]].name} leads`;
  return `${who} with ${s[lead[0]]}, ${left} ${left === 1 ? "box" : "boxes"} left.`;
}
export function listNames(xs: string[]) {
  if (xs.length <= 1) return xs.join("");
  return `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`;
}

// ── Time ──
export function fmtSpan(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  if (s < 60) return "under a minute";
  const m = Math.floor(s / 60), h = Math.floor(m / 60), d = Math.floor(h / 24);
  if (d >= 2) return `${d} days`;
  if (d === 1) return h % 24 ? `1 day ${h % 24} h` : "1 day";
  if (h >= 1) return m % 60 ? `${h} h ${m % 60} min` : `${h} h`;
  return `${m} min`;
}
export const turnLabel = (seconds: number) => TURN_TIMES.find((t) => t.seconds === seconds)?.label ?? fmtSpan(seconds);

// ── Names ──
export function checkName(name: string): string | undefined {
  const t = name.replace(/\s+/g, " ").trim();
  if (!t) return "Add the name friends will see.";
  if (new TextEncoder().encode(t).length > MAX_NAME_BYTES) return "Keep the name to 20 letters or fewer.";
  return undefined;
}
export const cleanName = (s: string) => s.replace(/\s+/g, " ").trim();

export const ERROR_WORDS: Record<string, string> = {
  BadSize: "That board size isn't one the game allows.",
  BadSeats: "A game seats two to four players.",
  BadTurnTime: "The turn time must be between an hour and a week.",
  NameEmpty: "Add the name friends will see.",
  NameTooLong: "Keep the name to 20 letters or fewer.",
  NoSuchGame: "There's no game with this number. Check that the whole link was copied.",
  GameStarted: "Every seat in this game is taken.",
  AlreadyIn: "You're already in this game.",
  NotPlaying: "This game isn't being played right now.",
  NotYourTurn: "It's not your turn any more. The board has been updated.",
  NoSuchLine: "That line isn't on this board.",
  LineTaken: "Someone has already drawn that line. The board has been updated.",
  NotAPlayer: "Only players in this game can pass a turn on.",
  MoveInstead: "It's your turn, so draw a line instead.",
  TurnNotLate: "That turn still has time left, so it can't be passed on yet.",
};

export function gameIdFromHash(hash: string): number | null {
  const m = /^#g=(\d{1,9})$/.exec(hash);
  if (!m) return null;
  const id = Number(m[1]);
  return id > 0 ? id : null;
}
export const shortAddr = (a: string, n = 4) => (a.length > 2 * n + 3 ? `${a.slice(0, n + (a.startsWith("0x") ? 2 : 0))}…${a.slice(-n)}` : a);

// ── The house: a careful practice opponent ──
/** How many boxes the next player could take in a row after this position (greedy chain run). */
function giveaway(n: number, lines: bigint): number {
  let l = lines, taken = 0;
  for (;;) {
    let found = -1;
    for (let r = 0; r < n && found < 0; r++) for (let c = 0; c < n && found < 0; c++) {
      if (sideCount(n, l, r, c) === 3) found = sides(n, r, c).find((x) => !has(l, x))!;
    }
    if (found < 0) return taken;
    const before = l;
    l |= 1n << BigInt(found);
    for (const [r, c] of boxesOf(n, found)) if (sideCount(n, l, r, c) === 4 && sideCount(n, before, r, c) === 3) taken++;
  }
}
/** Picks the house's line: take a closed box when one is offered, otherwise draw a line that
 *  gives nothing away, otherwise give away the shortest run of boxes. */
export function houseMove(n: number, lines: bigint, rand: () => number = Math.random): number {
  const free: number[] = [];
  for (let l = 0; l < lineCount(n); l++) if (!has(lines, l)) free.push(l);
  const closing = free.filter((l) => boxesOf(n, l).some(([r, c]) => sideCount(n, lines, r, c) === 3));
  if (closing.length) return closing[0];
  const safe = free.filter((l) => boxesOf(n, l).every(([r, c]) => sideCount(n, lines, r, c) < 2));
  if (safe.length) return safe[Math.floor(rand() * safe.length)];
  let best = free[0], bestCost = Infinity;
  for (const l of free) {
    const cost = giveaway(n, lines | (1n << BigInt(l)));
    if (cost < bestCost) { bestCost = cost; best = l; }
  }
  return best;
}

export function practiceGame(size: number, name: string, now: number): Game {
  return {
    id: 0, size, seats: 2, status: PLAYING, turn: 0, turnSeconds: 86400, lastMoveAt: now, moves: 0,
    lastLine: NO_LINE, lines: 0n, boxes: 0n, now,
    players: [{ address: "you", name: name || "You" }, { address: "house", name: "The house" }],
  };
}
