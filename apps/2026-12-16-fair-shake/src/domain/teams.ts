// Balanced teams from self-rated levels (1 to 5).
//
// This is multiway number partitioning with a cardinality constraint (Graham 1969; Korf,
// "A complete anytime algorithm for number partitioning", 1998): split the players into k teams
// whose sizes differ by at most one, so the gap between the strongest and weakest team's total
// level is as small as possible. Levels are tiny integers, so an exact search with memoised
// states (team sizes and totals, order ignored) finishes in well under a second for 32 players,
// and stops as soon as it meets the lower bound.
//
// Guarantees (property tests): sizes differ by at most one; nobody is left out or counted twice;
// the gap is the smallest possible (checked against brute force on small groups) and never worse
// than a snake draft; the same players always give the same teams.

export interface Player { id: string; level: number }
export interface Teams { teams: Player[][]; totals: number[]; gap: number }

type State = readonly (readonly [number, number])[]; // sorted (size, total) pairs

export function balance(players: readonly Player[], k: number): Teams {
  const n = players.length;
  k = Math.max(1, Math.min(k, Math.max(1, n)));
  // strongest first, ties by id, so the result never depends on input order
  const order = [...players].sort((a, b) => b.level - a.level || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const base = Math.floor(n / k);
  const extra = n % k;
  const total = order.reduce((s, p) => s + p.level, 0);
  const lowerBound = extra === 0 && total % k !== 0 ? 1 : 0;

  const memo = new Map<string, { best: number; pick: readonly [number, number] | null }>();
  let done = false;
  const keyOf = (i: number, st: State) => i + "|" + st.map(([a, b]) => a + "," + b).join(";");

  function go(i: number, st: State): number {
    if (i === n) {
      let lo = Infinity, hi = -Infinity;
      for (const [, t] of st) { if (t < lo) lo = t; if (t > hi) hi = t; }
      return hi - lo;
    }
    const key = keyOf(i, st);
    const hit = memo.get(key);
    if (hit) return hit.best;
    let best = Infinity;
    let pick: readonly [number, number] | null = null;
    const full = st.filter(([sz]) => sz === base + 1).length;
    const tried = new Set<string>();
    // try the team with the lowest total first: it is usually right, so the bound is met early
    const candidates = [...st].sort((a, b) => a[1] - b[1] || a[0] - b[0]);
    for (const team of candidates) {
      const tag = team[0] + "," + team[1];
      if (tried.has(tag)) continue;
      tried.add(tag);
      const size = team[0] + 1;
      if (size > base + 1 || (size === base + 1 && full >= extra)) continue;
      const next = st.map((t) => t) as [number, number][];
      const at = next.findIndex((t) => t[0] === team[0] && t[1] === team[1]);
      next[at] = [size, team[1] + order[i].level];
      next.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
      const r = go(i + 1, next);
      if (r < best) { best = r; pick = team; }
      if (done) break;
    }
    memo.set(key, { best, pick });
    if (best <= lowerBound) done = true;
    return best;
  }

  const start: State = Array.from({ length: k }, () => [0, 0] as const);
  const gap = n === 0 ? 0 : go(0, start);

  // replay the recorded choices onto real teams
  const teams: Player[][] = Array.from({ length: k }, () => []);
  const totals = new Array<number>(k).fill(0);
  let st: [number, number][] = start.map(([a, b]) => [a, b]);
  for (let i = 0; i < n; i++) {
    const sorted = [...st].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const rec = memo.get(keyOf(i, sorted))!;
    const [sz, tot] = rec.pick!;
    const t = teams.findIndex((_, j) => teams[j].length === sz && totals[j] === tot);
    teams[t].push(order[i]);
    totals[t] += order[i].level;
    st = teams.map((tm, j) => [tm.length, totals[j]]);
  }
  return { teams, totals, gap };
}

/** The usual playground method, for comparison: strongest first, picking 1,2,..,k,k,..,2,1. */
export function snake(players: readonly Player[], k: number): Teams {
  const order = [...players].sort((a, b) => b.level - a.level || (a.id < b.id ? -1 : 1));
  k = Math.max(1, Math.min(k, Math.max(1, order.length)));
  const teams: Player[][] = Array.from({ length: k }, () => []);
  order.forEach((p, i) => {
    const round = Math.floor(i / k);
    const j = i % k;
    teams[round % 2 === 0 ? j : k - 1 - j].push(p);
  });
  const totals = teams.map((t) => t.reduce((s, p) => s + p.level, 0));
  return { teams, totals, gap: order.length ? Math.max(...totals) - Math.min(...totals) : 0 };
}

export const TEAM_NAMES = ["Bibs", "Skins", "Volts", "Chalk"];
