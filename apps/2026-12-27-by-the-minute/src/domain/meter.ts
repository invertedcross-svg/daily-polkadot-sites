// The rules of contracts/ByTheMinute.sol, for the sample, the tests and every sum the page shows.
// Pure: the time is always passed in. A refusal carries the contract's error name.

export const WAIT = 15 * 60;
export const MOST_PEOPLE = 8;
export const MOST_SEALED = 1000;
export const STATES = ["asked", "ready", "running", "over"] as const;
export type State = (typeof STATES)[number];

export interface Terms { name: string; about: string; /** CASH units for one minute. */ rate: bigint; free: number; every: number; walkIn: boolean }
export interface Person { who: string; key: string; name: string }
export interface Page { owner: string; at: number; open: boolean; version: number; calls: number; running: number; mins: number; terms: Terms; people: Person[] }
/** What the clock needs to know, wherever the ask came from. */
export interface Clock { state: State; rate: bigint; free: number; every: number; limit: bigint; since: number; until: number; done: number; mins: number; paid: bigint }
export interface Ask extends Clock {
  page: number; caller: string; who: string | null;
  /** When it was asked, then when it was answered. */
  at: number; startedAt: number; endedAt: number; endedBy: string | null; sealed: string;
}
export interface Desk { pages: Page[]; asks: Ask[] }
export interface Paid { to: string; amount: bigint }

export class Refused extends Error {
  readonly why: string;
  constructor(why: string) { super(why); this.why = why; }
}
const no = (why: string): never => { throw new Refused(why); };
const bytes = (s: string) => new TextEncoder().encode(s).length;
export const fits = (s: string, min: number, max: number) => bytes(s) >= min && bytes(s) <= max;

export const emptyDesk = (): Desk => ({ pages: [], asks: [] });
const pageAt = (d: Desk, id: number): Page => d.pages[id - 1] ?? no("NoPage");
const askAt = (d: Desk, id: number): Ask => d.asks[id - 1] ?? no("NoAsk");
const isOn = (p: Page, who: string) => p.people.some((x) => x.who === who);

// ---------------------------------------------------------------- the clock

/** Whole minutes the money lasts, the free ones included. */
export const lasts = (c: Pick<Clock, "rate" | "free" | "limit">): number => c.free + Number(c.limit / c.rate);
/** What this many whole minutes cost. */
export function costOf(c: Pick<Clock, "rate" | "free" | "limit">, mins: number): bigint {
  const due = mins > c.free ? BigInt(mins - c.free) * c.rate : 0n;
  return due > c.limit ? c.limit : due;
}
/** Seconds counted by now. The clock never counts past `until`. */
export const seconds = (c: Clock, now: number): number => (c.state === "running" ? c.done + Math.max(0, Math.min(now, c.until) - c.since) : 0);
export function counted(c: Clock, now: number): { mins: number; cost: bigint } {
  if (c.state === "over") return { mins: c.mins, cost: c.paid };
  const mins = Math.floor(seconds(c, now) / 60);
  return { mins, cost: costOf(c, mins) };
}
/** The clock stands still: its time ran out and nobody said to go on. */
export const still = (c: Clock, now: number): boolean => c.state === "running" && now >= c.until;
/** All the money is used, so only more money moves the clock. */
export const usedUp = (c: Clock): boolean => c.state === "running" && c.done + c.until - c.since >= lasts(c) * 60;
/** Where the clock would stand still after "keep going" at `now`. */
export function runsTo(c: Clock, now: number, more = 0n): number {
  const over = now > c.until, done = over ? c.done + c.until - c.since : c.done, since = over ? now : c.since;
  const end = since + lasts({ ...c, limit: c.limit + more }) * 60 - done;
  return Math.max(over ? now : c.until, Math.min(now + c.every * 60, end));
}
/** Nobody touched it for 15 minutes, so anyone may settle it. */
export const leftBehind = (a: Pick<Ask, "state" | "until" | "at">, now: number): boolean => a.state !== "over" && now >= (a.state === "running" ? a.until : a.at) + WAIT;

// ---------------------------------------------------------------- the page

function check(t: Terms) {
  if (!fits(t.name, 1, 40) || !fits(t.about, 0, 80)) no("BadWords");
  if (t.rate <= 0n || t.free < 0 || t.free > 60 || t.every < 5 || t.every > 120) no("BadTerms");
}
const mine = (d: Desk, me: string, id: number): Page => { const p = pageAt(d, id); return p.owner === me ? p : no("NotYours"); };

export function openPage(d: Desk, me: string, now: number, terms: Terms, person: string, key: string): number {
  check(terms);
  if (!fits(person, 0, 24)) no("BadWords");
  d.pages.push({ owner: me, at: now, open: true, version: 1, calls: 0, running: 0, mins: 0, terms: { ...terms }, people: [{ who: me, key, name: person }] });
  return d.pages.length;
}
export function setPage(d: Desk, me: string, id: number, terms: Terms) {
  const p = mine(d, me, id);
  check(terms);
  p.version += 1;
  p.terms = { ...terms };
}
export function setOpen(d: Desk, me: string, id: number, open: boolean) { mine(d, me, id).open = open; }
export function addPerson(d: Desk, me: string, id: number, who: string, name: string, key: string) {
  const p = mine(d, me, id);
  if (!fits(name, 0, 24)) no("BadWords");
  if (isOn(p, who)) no("AlreadyThere");
  if (p.people.length >= MOST_PEOPLE) no("Full");
  p.people.push({ who, key, name });
}
export function removePerson(d: Desk, me: string, id: number, who: string) {
  const p = pageAt(d, id);
  if (me !== p.owner && me !== who) no("NotYours");
  if (who === p.owner) no("OwnPage");
  const i = p.people.findIndex((x) => x.who === who);
  if (i < 0) no("NotYours");
  const last = p.people.pop()!;
  if (i < p.people.length) p.people[i] = last;
}
export function setKey(d: Desk, me: string, id: number, key: string) {
  const x = pageAt(d, id).people.find((y) => y.who === me) ?? no("NotYours");
  x.key = key;
}

// ---------------------------------------------------------------- the ask

/** The ask left running on a walk-in page, or null when the page is free. Refuses while someone is in there. */
function behind(d: Desk, id: number, p: Page, now: number): Ask | null {
  if (p.running === 0) return null;
  const last = d.asks.filter((a) => a.page === id).slice(-8).reverse().find((a) => a.state === "running");
  return last && leftBehind(last, now) ? last : no("InUse");
}
export function ask(d: Desk, me: string, now: number, page: number, version: number, limit: bigint, sealed: string): { id: number; paid: Paid[] } {
  const p = pageAt(d, page);
  if (!p.open) no("PageClosed");
  if (p.version !== version) no("Changed");
  if (me === p.owner) no("OwnPage");
  if (limit < p.terms.rate) no("BadAmount");
  if ((sealed.length - 2) / 2 > MOST_SEALED) no("BadWords");
  const last = p.terms.walkIn ? behind(d, page, p, now) : null;
  const { rate, free, every } = p.terms;
  const a: Ask = { page, caller: me, state: "asked", who: null, rate, free, every, limit, at: now, startedAt: 0, since: 0, until: 0, done: 0, endedAt: 0, endedBy: null, mins: 0, paid: 0n, sealed };
  d.asks.push(a);
  if (p.terms.walkIn) begin(a, p, now);
  return { id: d.asks.length, paid: last ? settle(d, last, me, now) : [] };
}
function begin(a: Ask, p: Page, now: number) {
  a.state = "running";
  a.startedAt = a.since = now;
  a.until = now + Math.min(a.free + a.every, lasts(a)) * 60;
  p.running += 1;
}
export function ready(d: Desk, me: string, now: number, id: number) {
  const a = askAt(d, id);
  if (!isOn(pageAt(d, a.page), me)) no("NotYours");
  if (a.state !== "asked") no("NotAsked");
  if (now >= a.at + WAIT) no("TooLate");
  Object.assign(a, { state: "ready", who: me, at: now });
}
export function start(d: Desk, me: string, now: number, id: number) {
  const a = askAt(d, id);
  if (me !== a.caller) no("NotYours");
  if (a.state !== "ready") no("NotReady");
  if (now >= a.at + WAIT) no("TooLate");
  begin(a, pageAt(d, a.page), now);
}
export function keepOn(d: Desk, me: string, now: number, id: number, more: bigint) {
  const a = askAt(d, id);
  if (me !== a.caller) no("NotYours");
  if (a.state !== "running") no("NotRunning");
  const next = runsTo(a, now, more);
  const from = now > a.until ? now : a.until;
  if (next <= from && more === 0n) no(usedUp(a) ? "UsedUp" : "TooEarly");
  if (now > a.until) { a.done += a.until - a.since; a.since = now; }
  a.until = next;
  a.limit += more;
}
export function stopFor(d: Desk, me: string, now: number, id: number, most: bigint): Paid[] {
  const a = askAt(d, id);
  if (!isOn(pageAt(d, a.page), me)) no("NotYours");
  return settle(d, a, me, now, most);
}
export function stop(d: Desk, me: string, now: number, id: number): Paid[] {
  const a = askAt(d, id);
  if (me !== a.caller && !isOn(pageAt(d, a.page), me) && a.state !== "over" && !leftBehind(a, now)) no("TooEarly");
  return settle(d, a, me, now);
}
function settle(d: Desk, a: Ask, me: string, now: number, most?: bigint): Paid[] {
  if (a.state === "over") no("AlreadyOver");
  const p = pageAt(d, a.page), c = counted(a, now), paid = most !== undefined && most < c.cost ? most : c.cost;
  if (a.state === "running") p.running -= 1;
  if (c.mins > 0) { p.calls += 1; p.mins += c.mins; }
  Object.assign(a, { state: "over", mins: c.mins, paid, endedAt: now, endedBy: me, sealed: "0x" });
  return [{ to: p.owner, amount: paid }, { to: a.caller, amount: a.limit - paid }].filter((x) => x.amount > 0n);
}
