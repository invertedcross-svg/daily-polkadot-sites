// The draw, exactly as the FairShake contract runs it, so the page and the chat can show and
// check every step: who goes first, every ticket, and why.
//
// Order: most weeks missed first (a priority queue keyed on consecutive misses, the "deficit"
// idea behind deficit round robin, Shreedhar & Varghese 1995), then the lowest ticket, where
// ticket = keccak256(seed ++ key) and seed = keccak256(blockhash ++ entries-hash ++ session id).
// The seed comes from a block that is two ahead when entries close, so nobody knows it while
// they can still change the entries.
//
// The promise to regulars (checked by property tests here and a fuzz test in Foundry): in a
// group of E people who enter every week for C places, nobody misses more than ceil(E/C) - 1
// weeks in a row, and anyone who missed more weeks is always ahead of anyone who missed fewer.

import { keccak256, hexToBytes, concat, word, type Hex } from "../chain/hash.ts";

export interface Contender {
  key: Hex; // 32 bytes: a personhood alias, or an account padded to 32 bytes
  misses: number; // weeks in a row this key has missed in this game
}

export interface Ranked extends Contender {
  ticket: Hex;
  rank: number; // 1-based
}

export const ticketOf = (seed: Hex, key: Hex): Hex => keccak256(concat(hexToBytes(seed), hexToBytes(key)));

export const seedOf = (blockHash: Hex, acc: Hex, sessionId: number): Hex =>
  keccak256(concat(hexToBytes(blockHash), hexToBytes(acc), word(sessionId)));

/** The rolling hash of entries: keccak256(acc ++ key ++ account20). */
export const accumulate = (acc: Hex, key: Hex, account: Hex): Hex =>
  keccak256(concat(hexToBytes(acc), hexToBytes(key), hexToBytes(account)));

export const keyOfAccount = (account: string): Hex => ("0x" + "0".repeat(24) + account.toLowerCase().replace(/^0x/, "")) as Hex;

/** Misses descending, then ticket ascending (as an unsigned 256-bit number). */
export function before(a: { misses: number; ticket: Hex }, b: { misses: number; ticket: Hex }): boolean {
  if (a.misses !== b.misses) return a.misses > b.misses;
  return BigInt(a.ticket) < BigInt(b.ticket);
}

export function rank(seed: Hex, contenders: readonly Contender[]): Ranked[] {
  const withTickets = contenders.map((c) => ({ ...c, ticket: ticketOf(seed, c.key) }));
  withTickets.sort((a, b) => (before(a, b) ? -1 : before(b, a) ? 1 : 0));
  return withTickets.map((c, i) => ({ ...c, rank: i + 1 }));
}

/** After the draw: in resets the count, missing adds one (capped like the contract's uint16). */
export const missesAfter = (misses: number, gotIn: boolean): number => (gotIn ? 0 : Math.min(misses + 1, 65535));

/** The longest run of missed weeks a regular can have, for E regulars and C places. */
export const longestWait = (entrants: number, places: number): number =>
  places >= entrants ? 0 : Math.ceil(entrants / places) - 1;

/** Plain words for why someone is where they are in the order. */
export function reason(r: Ranked, places: number): string {
  const weeks = r.misses === 1 ? "1 week" : `${r.misses} weeks`;
  if (r.misses > 0) return `Missed ${weeks} in a row, so ahead of anyone who missed fewer`;
  return r.rank <= places ? "Ticket low enough for a place" : "Ticket after the last place";
}
