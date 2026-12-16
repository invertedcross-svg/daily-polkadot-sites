// Balanced teams from self-rated levels (1 to 5).
//
// This is multiway number partitioning with a cardinality constraint (Graham 1969; Korf,
// "A complete anytime algorithm for number partitioning", 1998): split the players into k teams
// whose sizes differ by at most one, so the gap between the strongest and weakest team's total
// level is as small as possible. Levels are tiny integers, so we ask "can the gap be g?" for
// g = 0, 1, 2, ... with an exact depth-first search: players go strongest first, symmetric teams
// are tried once, a team that can no longer catch up with the strongest prunes the branch, and
// states already shown to fail (sizes and totals relative to the weakest team) are remembered.
// The first g that works is the smallest possible gap.
//
// Guarantees (property tests): sizes differ by at most one; nobody is left out or counted twice;
// the gap is the smallest possible (checked against brute force on small groups) and never worse
// than a snake draft; the same players always give the same teams.

export interface Player { id: string; level: number }
export interface Teams { teams: Player[][]; totals: number[]; gap: number }

export function balance(players: readonly Player[], k: number): Teams {
  const n = players.length;
  k = Math.max(1, Math.min(k, Math.max(1, n)));
  // strongest first, ties by id, so the result never depends on input order
  const order = [...players].sort((a, b) => b.level - a.level || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const lv = order.map((p) => p.level);
  const pre = [0];
  for (const l of lv) pre.push(pre[pre.length - 1] + l);
  const base = Math.floor(n / k);
  const extra = n % k;
  const total = pre[n];
  const lowerBound = extra === 0 && total % k !== 0 ? 1 : 0;

  const sizes = new Array<number>(k).fill(0);
  const tots = new Array<number>(k).fill(0);
  const assign = new Array<number>(n).fill(0);

  const keyOf = (i: number) => {
    const lo = Math.min(...tots);
    return i + "|" + sizes.map((sz, j) => sz + "," + (tots[j] - lo)).sort().join(";");
  };

  function feasible(i: number, g: number, failed: Set<string>): boolean {
    let mx = -Infinity, mn = Infinity, full = 0;
    for (let j = 0; j < k; j++) {
      if (tots[j] > mx) mx = tots[j];
      if (tots[j] < mn) mn = tots[j];
      if (sizes[j] === base + 1) full++;
    }
    if (i === n) return mx - mn <= g;
    // every team must still be able to reach (strongest so far - g) with the best players left
    for (let j = 0; j < k; j++) {
      const cap = sizes[j] >= base + 1 ? sizes[j] : full < extra ? base + 1 : base;
      const best = tots[j] + pre[Math.min(n, i + cap - sizes[j])] - pre[i];
      if (best < mx - g) return false;
    }
    const key = keyOf(i);
    if (failed.has(key)) return false;
    const tried = new Set<string>();
    // weakest team first: usually right, so a good answer is found early
    const js = [...Array(k).keys()].sort((a, b) => tots[a] - tots[b] || sizes[a] - sizes[b] || a - b);
    for (const j of js) {
      const tag = sizes[j] + "," + tots[j];
      if (tried.has(tag)) continue;
      tried.add(tag);
      const size = sizes[j] + 1;
      if (size > base + 1 || (size === base + 1 && full >= extra)) continue;
      sizes[j]++; tots[j] += lv[i]; assign[i] = j;
      if (feasible(i + 1, g, failed)) return true;
      sizes[j]--; tots[j] -= lv[i];
    }
    failed.add(key);
    return false;
  }

  let gap = 0;
  if (n > 0) {
    for (gap = lowerBound; ; gap++) {
      sizes.fill(0); tots.fill(0);
      if (feasible(0, gap, new Set())) break;
    }
  }

  const teams: Player[][] = Array.from({ length: k }, () => []);
  order.forEach((p, i) => teams[assign[i]].push(p));
  const totals = teams.map((t) => t.reduce((s, p) => s + p.level, 0));
  return { teams, totals, gap: n ? Math.max(...totals) - Math.min(...totals) : 0 };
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
