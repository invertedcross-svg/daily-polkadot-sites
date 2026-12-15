// Fair rent division: who gets which room, and what each room costs.
//
// Each person says what every room is worth to them; their amounts add up to the rent.
// 1. Rooms go to people so that the total of what the rooms are worth to their new occupants
//    is as large as possible (welfare-maximising assignment). Only such an assignment can be
//    envy-free.
// 2. Prices are the envy-free ones that make the worst-off person as well off as possible
//    (maximin, as Spliddit does; Gal, Mash, Procaccia and Zick, "Which is the fairest (rent
//    division) of them all?", JACM 2017). Envy-freeness is a set of difference constraints
//    p_j - p_k <= v(j) - v(k); with a floor t on everyone's surplus and optional private
//    caps, the largest feasible price vector is p*_j(t) = min_k (U_k(t) + D[k][j]), where D
//    is the shortest-path matrix of the constraint graph. Its sum falls as t rises, so the
//    maximin t is the largest t whose p*(t) still adds up to the rent.
// All arithmetic is exact: amounts are scaled by lcm(1..n), which makes the optimum an
// integer, so every device computes exactly the same answer. Prices are then rounded to
// whole minor units (cents) by largest remainder, so they add up to the rent exactly and no
// one envies anyone by more than one cent of rounding.
//
// No DOM, no clock, no randomness: same input, same output, everywhere.

export const MIN_ROOMS = 2;
export const MAX_ROOMS = 8;
export const MAX_RENT = 10_000_000; // minor units (100,000.00)

export interface Problem {
  /** Total rent in minor units (cents, pence). */
  rent: number;
  /** values[person][room] in minor units; each row adds up to rent. */
  values: number[][];
  /** Optional private limit per person (most they can pay), minor units. */
  caps?: (number | null)[];
}

export type Outcome =
  | {
      ok: true;
      /** room given to each person */
      roomOf: number[];
      /** person in each room */
      personIn: number[];
      /** price of each room in minor units; adds up to rent exactly */
      prices: number[];
      /** what each person is ahead by in their own room: value minus price */
      surplus: number[];
      /** the smallest surplus: what fairness maximised */
      floor: number;
    }
  | { ok: false; reason: "caps"; tightest: number[] };

export type BidProblem =
  | { kind: "rooms"; detail: string }
  | { kind: "rent"; detail: string }
  | { kind: "sum"; person: number; diff: number }
  | { kind: "value"; person: number; room: number }
  | { kind: "cap"; person: number };

/** Checks a problem; returns the first thing wrong, or null. */
export function check(p: Problem): BidProblem | null {
  const n = p.values.length;
  if (n < MIN_ROOMS || n > MAX_ROOMS) return { kind: "rooms", detail: `between ${MIN_ROOMS} and ${MAX_ROOMS} rooms` };
  if (!Number.isSafeInteger(p.rent) || p.rent <= 0 || p.rent > MAX_RENT) return { kind: "rent", detail: "a whole amount above zero" };
  for (let i = 0; i < n; i++) {
    const row = p.values[i]!;
    if (row.length !== n) return { kind: "rooms", detail: "one amount per room" };
    for (let j = 0; j < n; j++) {
      const v = row[j]!;
      if (!Number.isSafeInteger(v) || v < 0 || v > p.rent) return { kind: "value", person: i, room: j };
    }
    const diff = row.reduce((a, b) => a + b, 0) - p.rent;
    if (diff !== 0) return { kind: "sum", person: i, diff };
    const cap = p.caps?.[i];
    if (cap != null && (!Number.isSafeInteger(cap) || cap <= 0)) return { kind: "cap", person: i };
  }
  return null;
}

/** An even starting split: rent divided across rooms, any remainder on the first rooms. */
export function evenSplit(rent: number, rooms: number): number[] {
  const base = Math.floor(rent / rooms);
  const extra = rent - base * rooms;
  return Array.from({ length: rooms }, (_, j) => base + (j < extra ? 1 : 0));
}

function gcd(a: number, b: number): number { while (b) [a, b] = [b, a % b]; return a; }
export function lcmUpTo(n: number): number { let l = 1; for (let k = 2; k <= n; k++) l = (l * k) / gcd(l, k); return l; }

/** Welfare-maximising assignment: person -> room. Ties go to the first in lexicographic order. */
export function bestAssignment(values: number[][]): number[] {
  const n = values.length;
  const perm = Array.from({ length: n }, (_, i) => i);
  let best = perm.slice();
  let bestSum = -Infinity;
  for (;;) {
    let s = 0;
    for (let i = 0; i < n; i++) s += values[i]![perm[i]!]!;
    if (s > bestSum) { bestSum = s; best = perm.slice(); }
    // next lexicographic permutation
    let i = n - 2;
    while (i >= 0 && perm[i]! >= perm[i + 1]!) i--;
    if (i < 0) break;
    let j = n - 1;
    while (perm[j]! <= perm[i]!) j--;
    [perm[i], perm[j]] = [perm[j]!, perm[i]!];
    for (let a = i + 1, b = n - 1; a < b; a++, b--) [perm[a], perm[b]] = [perm[b]!, perm[a]!];
  }
  return best;
}

/** Divides the rent. Assumes check(p) === null. */
export function divide(p: Problem): Outcome {
  const n = p.values.length;
  const L = lcmUpTo(n);
  const V = p.values.map((row) => row.map((v) => v * L));
  const R = p.rent * L;
  const caps = p.values.map((_, i) => { const c = p.caps?.[i]; return c == null ? Infinity : c * L; });
  const roomOf = bestAssignment(p.values);
  const personIn = new Array<number>(n);
  roomOf.forEach((room, person) => (personIn[room] = person));

  // Difference constraints between room prices: x_j <= x_k + w(k -> j).
  const D: number[][] = Array.from({ length: n }, (_, k) => Array.from({ length: n }, (_, j) => (k === j ? 0 : Infinity)));
  for (let j = 0; j < n; j++) {
    const owner = personIn[j]!;
    for (let k = 0; k < n; k++) if (k !== j) D[k]![j] = Math.min(D[k]![j]!, V[owner]![j]! - V[owner]![k]!);
  }
  for (let m = 0; m < n; m++)
    for (let a = 0; a < n; a++)
      for (let b = 0; b < n; b++) {
        const via = D[a]![m]! + D[m]![b]!;
        if (via < D[a]![b]!) D[a]![b] = via;
      }
  for (let a = 0; a < n; a++) if (D[a]![a]! < 0) throw new Error("negative cycle: assignment is not welfare-maximising");

  const upper = (k: number, t: number) => Math.min(V[personIn[k]!]![k]! - t, caps[personIn[k]!]!);
  const pStar = (t: number) => Array.from({ length: n }, (_, j) => { let m = Infinity; for (let k = 0; k < n; k++) m = Math.min(m, upper(k, t) + D[k]![j]!); return m; });
  const S = (t: number) => pStar(t).reduce((a, b) => a + b, 0);

  // Lower end: find a t whose prices add up to at least the rent, or report the caps.
  let lo = 0;
  while (S(lo) < R) {
    lo = lo === 0 ? -L : lo * 2;
    if (lo < -1e14) {
      // With caps only, prices can't reach the rent: the caps are too tight together.
      const tight = caps.map((c, i) => (Number.isFinite(c) ? i : -1)).filter((i) => i >= 0);
      return { ok: false, reason: "caps", tightest: tight };
    }
  }
  let hi = Math.max(...V.map((row) => Math.max(...row))) + 1; // S(hi) < R when rent > 0
  while (S(hi) >= R) hi *= 2;
  while (hi - lo > 1) {
    const mid = Math.floor((lo + hi) / 2);
    if (S(mid) >= R) lo = mid; else hi = mid;
  }
  let exact = pStar(lo);
  let excess = exact.reduce((a, b) => a + b, 0) - R;
  if (excess > 0) {
    // Not expected (the optimum is integral after scaling), but stay safe: lower prices evenly.
    const each = Math.ceil(excess / n);
    exact = exact.map((x) => x - each);
    excess = exact.reduce((a, b) => a + b, 0) - R; // now <= 0, fixed by rounding below
  }

  // Round to whole minor units by largest remainder so prices add up to the rent exactly.
  const floors = exact.map((x) => Math.floor(x / L));
  const rems = exact.map((x, j) => x - floors[j]! * L);
  let left = p.rent - floors.reduce((a, b) => a + b, 0);
  const order = rems.map((r, j) => [r, j] as const).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
  const prices = floors.slice();
  for (let idx = 0; left > 0; idx = (idx + 1) % n, left--) prices[order[idx]![1]]! += 1;
  for (; left < 0; left++) prices[order[order.length - 1]![1]]! -= 1;

  const surplus = roomOf.map((room, person) => p.values[person]![room]! - prices[room]!);
  return { ok: true, roomOf, personIn, prices, surplus, floor: Math.min(...surplus) };
}

/** For one person: how far ahead they'd be in each room at its price. */
export function standing(p: Problem, out: Extract<Outcome, { ok: true }>, person: number): number[] {
  return out.prices.map((price, room) => p.values[person]![room]! - price);
}

/** The biggest envy anyone has (should be at most 1 minor unit after rounding). */
export function maxEnvy(p: Problem, out: Extract<Outcome, { ok: true }>): number {
  let worst = 0;
  out.roomOf.forEach((mine, person) => {
    const s = standing(p, out, person);
    for (const other of s) worst = Math.max(worst, other - s[mine]!);
  });
  return worst;
}

/** Canonical text of a result, which everyone signs (its keccak256 goes on chain). */
export function canonical(out: Extract<Outcome, { ok: true }>, rent: number): string {
  return `room-draw/v1|rent=${rent}|rooms=${out.roomOf.join(",")}|prices=${out.prices.join(",")}`;
}
