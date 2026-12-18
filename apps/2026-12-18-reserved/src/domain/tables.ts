// Which table a party gets. The contract only checks that a table seats the party and is free for
// the whole stay; choosing the table is done here, on the guest's phone or the restaurant's page:
//
// - one party: the smallest table that seats them and is free for the whole stay, and among equal
//   sizes the one that leaves the least idle time around it (best fit), so a two never takes the
//   six-top and the evening packs tightly;
// - several of the restaurant's own entries saved at once: an assignment for all of them together,
//   or a clear "doesn't fit" naming the first one that can't be seated. It tries the hardest
//   entries first (largest party, then fewest possible tables) and backs up when it gets stuck, so
//   it finds an assignment whenever one exists (at most twelve entries, so the search stays small).
//
// Pure: intervals in seconds, tables as seat counts.

export interface Stay { table: number; start: number; end: number }
export interface Want { start: number; mins: number; party: number }

const overlaps = (a0: number, a1: number, b0: number, b1: number) => a0 < b1 && b0 < a1;

/** Tables that seat the party and are free for [start, start + mins), given the stays already held. */
export function freeTables(seats: number[], held: Stay[], w: Want): number[] {
  const end = w.start + w.mins * 60;
  const out: number[] = [];
  for (let t = 0; t < seats.length; t++) {
    if (seats[t] < w.party) continue;
    if (held.some((s) => s.table === t && overlaps(s.start, s.end, w.start, end))) continue;
    out.push(t);
  }
  return out;
}

/** Idle seconds the stay would leave on table t, against its nearest neighbours that day (capped at 4h each side). */
function idle(held: Stay[], t: number, start: number, end: number): number {
  const cap = 4 * 3600;
  let before = cap;
  let after = cap;
  for (const s of held) {
    if (s.table !== t) continue;
    if (s.end <= start) before = Math.min(before, start - s.end);
    if (s.start >= end) after = Math.min(after, s.start - end);
  }
  return before + after;
}

/** The best table for one party, or null when none is free. */
export function bestTable(seats: number[], held: Stay[], w: Want): number | null {
  const free = freeTables(seats, held, w);
  if (!free.length) return null;
  const end = w.start + w.mins * 60;
  let best = free[0];
  for (const t of free.slice(1)) {
    if (seats[t] < seats[best]) best = t;
    else if (seats[t] === seats[best] && idle(held, t, w.start, end) < idle(held, best, w.start, end)) best = t;
  }
  return best;
}

export type Plan = { ok: true; tables: number[] } | { ok: false; stuck: number };

/**
 * Tables for several new bookings at once, none overlapping each other or what's held. `tables[i]`
 * is the table for wants[i]. When no assignment exists, `stuck` is the index of a want that can't
 * be seated even on its own, or else the first want (in the given order) the search could not place.
 */
export function planAll(seats: number[], held: Stay[], wants: Want[]): Plan {
  for (let i = 0; i < wants.length; i++) if (!freeTables(seats, held, wants[i]).length) return { ok: false, stuck: i };
  const order = wants.map((_, i) => i).sort((a, b) =>
    wants[b].party - wants[a].party || freeTables(seats, held, wants[a]).length - freeTables(seats, held, wants[b]).length || a - b);
  const chosen = new Array<number>(wants.length).fill(-1);
  const stays = [...held];
  let budget = 20_000; // tries before giving up; twelve entries never need near this many
  const go = (k: number): boolean => {
    if (k === order.length) return true;
    if (--budget < 0) return false;
    const i = order[k];
    const w = wants[i];
    const free = freeTables(seats, stays, w);
    // Best fit first: smallest table, least idle time.
    const end = w.start + w.mins * 60;
    free.sort((a, b) => seats[a] - seats[b] || idle(stays, a, w.start, end) - idle(stays, b, w.start, end) || a - b);
    for (const t of free) {
      chosen[i] = t;
      stays.push({ table: t, start: w.start, end });
      if (go(k + 1)) return true;
      stays.pop();
    }
    chosen[i] = -1;
    return false;
  };
  if (go(0)) return { ok: true, tables: chosen };
  const first = order.find((i) => chosen[i] === -1) ?? 0;
  return { ok: false, stuck: first };
}

/** Starts (from the given list) at which some table seats the party for the whole stay. */
export function openStarts(seats: number[], held: Stay[], starts: number[], party: number, mins: number): number[] {
  return starts.filter((start) => freeTables(seats, held, { start, mins, party }).length > 0);
}

/** How many tables could still take a party of this size at this time: the chip's "2 left". */
export function tablesLeft(seats: number[], held: Stay[], w: Want): number {
  return freeTables(seats, held, w).length;
}
