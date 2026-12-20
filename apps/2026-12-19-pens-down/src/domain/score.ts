// Scores, the table and the payouts, exactly as the PensDown contract works them out, so the
// screens can show "Collect $30.80" before the host presses finish and the figure never changes.
//
// Mirrors PensDown.finish: teams ordered by score, highest first, ties keeping join order
// (_order); the split's unused places rolled up to 1st when fewer than three teams play
// (_placeBps); each run of tied teams starting in the top three shares the places it covers
// (_groupEnd, _bpsIn), cut from the running total so the shares add up to exactly the pot (_cut);
// the first-joined of a tied run takes the remainder of the equal split (_payGroup).

/** Set bits in a mask (of up to 32 bits). */
export function popcount(n: number): number {
  let c = 0;
  for (let m = n >>> 0; m !== 0; m = (m & (m - 1)) >>> 0) c++;
  return c;
}

/** A round's score from its mask: one point per question marked right. */
export function roundScore(mask: number): number {
  return popcount(mask);
}

export interface Standing {
  index: number; // join order
  score: number;
  place: number; // 1 + the number of teams strictly ahead: 1, 2, 2, 4
}

/** The table: highest score first, ties in join order. */
export function standings(teams: readonly { index: number; score: number }[]): Standing[] {
  const sorted = teams.map((t) => ({ index: t.index, score: t.score })).sort((a, b) => b.score - a.score || a.index - b.index);
  return sorted.map((t) => ({ ...t, place: 1 + sorted.filter((o) => o.score > t.score).length }));
}

/** The contract's _order: team indices by score, highest first, ties keep join order. */
function order(scores: readonly number[]): number[] {
  const idx = scores.map((_, i) => i);
  // Array.prototype.sort is stable, so ties keep join order, as the contract's insertion sort does.
  return idx.sort((a, b) => scores[b] - scores[a]);
}

/** The contract's _placeBps: the split by place, places no team fills rolled up to 1st. */
function placeBps(split: readonly [number, number, number], n: number): [bigint, bigint, bigint] {
  const b: [bigint, bigint, bigint] = [BigInt(split[0]), BigInt(split[1]), BigInt(split[2])];
  for (let p = n; p < 3; p++) {
    b[0] += b[p];
    b[p] = 0n;
  }
  return b;
}

/**
 * What each team is owed when the quiz finishes, in join order, in CASH base units: exactly the
 * contract's PensDown.finish. `scores` is in join order; `splitBps` is 1st, 2nd, 3rd in basis points
 * (adding up to 10000). The amounts add up to the pot whenever at least one team played.
 */
export function payouts(pot: bigint, splitBps: readonly [number, number, number], scores: readonly number[]): bigint[] {
  const n = scores.length;
  const out = new Array<bigint>(n).fill(0n);
  if (n === 0) return out;
  const ord = order(scores);
  const sc = ord.map((i) => scores[i]);
  const bps = placeBps(splitBps, n);
  let cum = 0n;
  let s = 0;
  while (s < 3 && s < n) {
    let e = s + 1;
    while (e < n && sc[e] === sc[s]) e++;
    let add = 0n;
    for (let p = s; p < e && p < 3; p++) add += bps[p];
    if (add > 0n) {
      const amount = (pot * (cum + add)) / 10000n - (pot * cum) / 10000n;
      const k = BigInt(e - s);
      const each = amount / k;
      for (let i = s; i < e; i++) out[ord[i]] += i === s ? amount - each * (k - 1n) : each;
      cum += add;
    }
    s = e;
  }
  return out;
}

/** 1 -> "1st", 2 -> "2nd", 11 -> "11th", 22 -> "22nd". */
export function placeWords(place: number): string {
  const n = Math.trunc(place);
  const tens = Math.abs(n) % 100;
  const ones = Math.abs(n) % 10;
  const suffix = tens >= 11 && tens <= 13 ? "th" : ones === 1 ? "st" : ones === 2 ? "nd" : ones === 3 ? "rd" : "th";
  return `${n}${suffix}`;
}
