// The split, the same as in contracts/GoingDutch.sol. Pure: money is in CASH base units.
//
// Equal cost sharing, after Moulin and Shenker: everyone who uses a thing carries the same part of
// what it cost, whenever they came. The first `first` people pay the asking share to the maker. After
// them each new person's money goes back to the people before.

export const FREE_AT = 500_000n;
export const MIN_ASK = 1_000_000n;
export const MAX_ASK = 25_000_000n;
export const MAX_FIRST = 500;

export interface Post {
  id: number;
  maker: string;
  at: number;
  /** How many people cover the cost. */
  first: number;
  /** How many are in. */
  count: number;
  doubts: number;
  closed: boolean;
  ask: bigint;
  file: `0x${string}`;
  title: string;
  by: string;
  what: string;
  bill: string;
}
export interface Person { who: string; name: string; at: number; paid: bigint }
export interface Standing { joined: boolean; doubts: boolean; paid: bigint; taken: bigint; back: bigint }

type Cost = Pick<Post, "ask" | "first">;
export const cost = (p: Cost): bigint => p.ask * BigInt(p.first);
/** What each of `n` people has paid once everything is even. Rounded up, so no more goes back than came in. */
export const share = (p: Cost, n: number): bigint => (n <= p.first ? p.ask : (cost(p) + BigInt(n) - 1n) / BigInt(n));
/** What the next person pays. */
export const next = (p: Pick<Post, "ask" | "first" | "count">): bigint => share(p, p.count + 1);
/** What each has paid by now, or would if one were in. */
export const now = (p: Pick<Post, "ask" | "first" | "count">): bigint => share(p, Math.max(1, p.count));
export const isFree = (p: Pick<Post, "ask" | "first" | "count">): boolean => p.count > p.first && share(p, p.count) <= FREE_AT;
/** What the maker has by now. */
export const covered = (p: Pick<Post, "ask" | "first" | "count">): bigint => p.ask * BigInt(Math.min(p.count, p.first));
/** What one more person sends back to each of the people already in. */
export const drop = (p: Pick<Post, "ask" | "first" | "count">): bigint => now(p) - next(p);
export const back = (p: Pick<Post, "ask" | "first" | "count">, s: Pick<Standing, "joined" | "paid" | "taken">): bigint => (s.joined ? s.paid - share(p, p.count) - s.taken : 0n);
/** How many people make it free. */
export const freeFrom = (p: Cost): number => Math.max(p.first + 1, Number((cost(p) + FREE_AT - 1n) / FREE_AT));

/** Splits a cost into a share and a number of people: whole quarters, near `people`, never above the cost. */
export function plan(total: bigint, people: number): { ask: bigint; first: number } | null {
  if (total < MIN_ASK || people < 1) return null;
  const first = Math.min(MAX_FIRST, Math.floor(people)), ask = total / BigInt(first);
  return ask >= MIN_ASK && ask <= MAX_ASK ? { ask, first } : null;
}
