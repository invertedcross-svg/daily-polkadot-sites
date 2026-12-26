// The rules of a night, the same ones contracts/AnyRequests.sol enforces, as plain functions over
// plain data. The sample, the chat's sample and the tests run on them. Each rule changes the bar it
// is given (hand it a copy) and returns the money that leaves the jar, or throws Refused with the
// contract's own error name.

export const WINDOW = 600;
export const LONGEST = 12 * 3600;
export const MOST_GUESTS = 40;
export const MOST_PILES = 120;
export const MOST_SONGS = 200;
export const BOOK_BYTES = 4000;
export const TITLE_BYTES = 48;
export const AT_ONCE = 8;

export type PileState = "waiting" | "started" | "paid" | "returned";
export const PILE_STATES: readonly PileState[] = ["waiting", "started", "paid", "returned"];

export interface Pledge { who: string; amount: bigint; against: boolean; returned: boolean; name: string }
/** The money on one song. A song that was played can be asked for again: that is a new pile. */
export interface Pile { song: number; state: PileState; at: number; startedAt: number; total: bigint; against: bigint; sent: number; pledges: Pledge[] }
export interface Night {
  player: string; name: string; place: string;
  openedAt: number; closesAt: number;
  book: number; undone: number;
  piles: Pile[]; out: string[];
}
export interface Bar { books: string[][]; bookOf: Map<string, number>; nights: Night[] }
export interface Paid { to: string; amount: bigint }

export class Refused extends Error {
  readonly why: string;
  constructor(why: string) { super(why); this.why = why; }
}
const refuse = (why: string): never => { throw new Refused(why); };

export const emptyBar = (): Bar => ({ books: [], bookOf: new Map(), nights: [] });
const bytes = (s: string) => new TextEncoder().encode(s).length;
const fits = (s: string, min: number, max: number) => bytes(s) >= min && bytes(s) <= max;

/** A list as someone typed or pasted it: one title to a line, trimmed, blank lines and repeats left out. */
export function cleanSongs(text: string): string[] {
  const seen = new Set<string>();
  return text.split(/\r?\n/).map((l) => l.trim().replace(/\s+/g, " ")).filter((l) => {
    const k = l.toLowerCase();
    if (l === "" || seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}
/** Why a list cannot be used, or null. */
export function listFault(songs: readonly string[]): { why: "none" | "many" } | { why: "long"; title: string } | null {
  const long = songs.find((t) => !fits(t, 1, TITLE_BYTES));
  if (long !== undefined) return { why: "long", title: long };
  if (songs.length === 0) return { why: "none" };
  return songs.length > MOST_SONGS || bytes(songs.join("\n")) > BOOK_BYTES ? { why: "many" } : null;
}

const nightOf = (bar: Bar, id: number): Night => bar.nights[id - 1] ?? refuse("NoNight");
const pileOf = (n: Night, pile: number): Pile => n.piles[pile] ?? refuse("NoSong");
const ownPledge = (p: Pile, me: string): Pledge => p.pledges.find((g) => g.who === me && g.amount > 0n && !g.returned) ?? refuse("NothingThere");
const mine = (bar: Bar, me: string, id: number): Night => { const n = nightOf(bar, id); return n.player === me ? n : refuse("NotYours"); };

function setBook(bar: Bar, me: string, titles: string): void {
  const songs = titles.split("\n");
  if (listFault(songs)) refuse("BadSongs");
  bar.books.push(songs);
  bar.bookOf.set(me, bar.books.length);
}

export function addSong(bar: Bar, me: string, title: string): void {
  const book = bar.bookOf.get(me) ?? refuse("NoList");
  const songs = bar.books[book - 1]!;
  if (title.includes("\n") || listFault([title]) || listFault([...songs, title])) refuse("BadSongs");
  songs.push(title);
}

export function open(bar: Bar, me: string, now: number, name: string, place: string, closesAt: number, titles: string): number {
  if (!fits(name, 1, 24) || !fits(place, 1, 40)) refuse("BadWords");
  if (titles !== "") setBook(bar, me, titles);
  const book = bar.bookOf.get(me) ?? refuse("NoList");
  if (closesAt <= now || closesAt > now + LONGEST) refuse("BadTimes");
  if (bar.nights.some((n) => n.player === me && now < n.closesAt)) refuse("StillOpen");
  bar.nights.push({ player: me, name, place, openedAt: now, closesAt, book, undone: 0, piles: [], out: [] });
  return bar.nights.length;
}

export function back(bar: Bar, me: string, now: number, id: number, song: number, amount: bigint, name: string): void {
  const n = nightOf(bar, id);
  if (now >= n.closesAt) refuse("NightOver");
  if (n.player === me) refuse("OwnNight");
  if (n.out.includes(me)) refuse("OutTonight");
  if (song >= bar.books[n.book - 1]!.length) refuse("NoSong");
  if (amount <= 0n) refuse("BadAmount");
  if (!fits(name, 0, 24)) refuse("BadWords");
  let p = n.piles.find((x) => x.song === song && x.state === "waiting");
  if (!p) {
    if (n.piles.length >= MOST_PILES) refuse("Full");
    p = { song, state: "waiting", at: now, startedAt: 0, total: 0n, against: 0n, sent: 0, pledges: [] };
    n.piles.push(p);
  }
  const g = p.pledges.find((x) => x.who === me);
  if (g) { g.amount += amount; g.name = name; }
  else if (p.pledges.length >= MOST_GUESTS) refuse("Full");
  else p.pledges.push({ who: me, amount, against: false, returned: false, name });
  p.total += amount;
  p.at = now;
}

export function takeOff(bar: Bar, me: string, now: number, id: number, pile: number): Paid[] {
  const n = nightOf(bar, id);
  const p = pileOf(n, pile);
  const g = ownPledge(p, me);
  const amount = g.amount;
  if (p.state === "waiting" && now < n.closesAt) { g.amount = 0n; p.total -= amount; }
  else if (p.state === "waiting" || p.state === "returned") g.returned = true;
  else refuse("AlreadyStarted");
  return [{ to: me, amount }];
}

export function start(bar: Bar, me: string, now: number, id: number, pile: number): void {
  const n = mine(bar, me, id);
  const p = pileOf(n, pile);
  if (now >= n.closesAt) refuse("NightOver");
  if (p.state !== "waiting") refuse("AlreadyStarted");
  if (p.total === 0n) refuse("NothingThere");
  p.state = "started";
  p.startedAt = now;
}

export function close(bar: Bar, me: string, now: number, id: number): void {
  const n = mine(bar, me, id);
  if (now >= n.closesAt) refuse("NightOver");
  n.closesAt = now;
}

function sendBack(p: Pile): Paid[] {
  const some = p.pledges.slice(p.sent, p.sent + AT_ONCE);
  p.sent += some.length;
  return some.filter((g) => !g.returned && g.amount > 0n).map((g) => { g.returned = true; return { to: g.who, amount: g.amount }; });
}

export function notPlayed(bar: Bar, me: string, now: number, id: number, pile: number): Paid[] {
  const n = nightOf(bar, id);
  const p = pileOf(n, pile);
  const g = ownPledge(p, me);
  if (p.state === "waiting") refuse("NotStarted");
  if (p.state !== "started" || now >= p.startedAt + WINDOW) refuse("TooLate");
  if (g.against) refuse("SaidSo");
  g.against = true;
  p.against += g.amount;
  if (p.against * 2n <= p.total) return [];
  p.state = "returned";
  n.undone++;
  for (const x of p.pledges) if (x.against) n.out.push(x.who);
  g.returned = true;
  return [{ to: me, amount: g.amount }, ...sendBack(p)];
}

/** Pays the player for played songs and, once the night is over, sends the rest back. One call does both. */
export function settle(bar: Bar, now: number, id: number, played: readonly number[], unplayed: readonly number[]): Paid[] {
  const n = nightOf(bar, id);
  if (played.length + unplayed.length === 0) refuse("NothingThere");
  let sum = 0n;
  for (const i of played) {
    const p = pileOf(n, i);
    if (p.state !== "started") refuse("NotStarted");
    if (now < p.startedAt + WINDOW) refuse("TooEarly");
    p.state = "paid";
    sum += p.total;
  }
  const back = unplayed.flatMap((i) => {
    const p = pileOf(n, i);
    if (p.state === "started" || p.state === "paid") refuse("AlreadyStarted");
    if (p.state === "waiting" && now < n.closesAt) refuse("TooEarly");
    if (p.sent >= p.pledges.length) refuse("NothingThere");
    return sendBack(p);
  });
  return [...(sum > 0n ? [{ to: n.player, amount: sum }] : []), ...back];
}

// ---------------------------------------------------------------- reading the line

/** What the line needs to know of a pile, whichever way it was read. */
export interface Stop { pile: number; song: number; state: PileState; at: number; startedAt: number; total: bigint; guests: number; against: bigint; sent: number }

/** The songs waiting, the next one first: more money goes ahead, and the same money goes to who got there first. */
export const inLine = <T extends Stop>(stops: readonly T[]): T[] =>
  stops.filter((s) => s.state === "waiting" && s.total > 0n).sort((a, b) => (a.total === b.total ? a.at - b.at || a.pile - b.pile : a.total > b.total ? -1 : 1));

/** Where a song would stand with this much more on it. `place` counts from 0, among the others. */
export function placeWith(line: readonly Stop[], song: number, more: bigint): { place: number; total: bigint } {
  const total = (line.find((s) => s.song === song)?.total ?? 0n) + more;
  // It gets there last, so an equal pile stays ahead.
  return { total, place: line.filter((s) => s.song !== song && s.total >= total).length };
}

/** The song she started last, while its place in the evening is still this one. */
export const lastStarted = <T extends Stop>(stops: readonly T[]): T | null =>
  stops.filter((s) => s.startedAt > 0).reduce<T | null>((a, b) => (a && a.startedAt >= b.startedAt ? a : b), null);

/** What a settling call can move now: songs whose 10 minutes are over, and money still to go back. */
export function due(stops: readonly Stop[], now: number, closesAt: number): { played: number[]; unplayed: number[]; earned: bigint } {
  const played = stops.filter((s) => s.state === "started" && now >= s.startedAt + WINDOW);
  const unplayed = stops.filter((s) => s.sent < s.guests && (s.state === "returned" || (s.state === "waiting" && s.total > 0n && now >= closesAt)));
  return { played: played.map((s) => s.pile), unplayed: unplayed.map((s) => s.pile), earned: played.reduce((x, s) => x + s.total, 0n) };
}
