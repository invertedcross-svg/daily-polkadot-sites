// The one typed file between the page, the chat and contracts/ByTheMinute.sol: the calls with the
// CASH each takes, the views as plain objects, the same rules for the sample, and the live signals.

import * as m from "../domain/meter.ts";
import type { Ask, Desk, Page, Person, Terms } from "../domain/meter.ts";
import { ChainError } from "./errors.ts";
import type { Ctx, Rules } from "./fake.ts";
import type { Call, Contract } from "./ports.ts";
import type { SignalCodec } from "./statements.ts";

const ZERO = "0x0000000000000000000000000000000000000000";
export interface PageSeen extends Page { id: number }
export interface AskSeen extends Ask { id: number }

// ---------------------------------------------------------------- calls

const big = BigInt;
export const openPageCall = (terms: Terms, person: string, key: string): Call => ({ fn: "openPage", args: [{ ...terms }, person, key] });
export const setPageCall = (id: number, terms: Terms): Call => ({ fn: "setPage", args: [big(id), { ...terms }] });
export const setOpenCall = (id: number, open: boolean): Call => ({ fn: "setOpen", args: [big(id), open] });
export const addPersonCall = (id: number, p: Person): Call => ({ fn: "addPerson", args: [big(id), p.who, p.name, p.key] });
export const removePersonCall = (id: number, who: string): Call => ({ fn: "removePerson", args: [big(id), who] });
export const setKeyCall = (id: number, key: string): Call => ({ fn: "setKey", args: [big(id), key] });
export const readyCall = (id: number): Call => ({ fn: "ready", args: [big(id)] });
export const startCall = (id: number): Call => ({ fn: "start", args: [big(id)] });
export const stopCall = (id: number): Call => ({ fn: "stop", args: [big(id)] });
export const stopForCall = (id: number, most: bigint): Call => ({ fn: "stopFor", args: [big(id), most] });
export const withdrawCall = (): Call => ({ fn: "withdraw", args: [] });

const refuse = (why: string): never => { throw new ChainError({ code: "reverted", name: why, args: [] }); };
// An approval goes first when CASH is taken, so the dry run can't check these two: ask by reading.
export const askCall = (c: Contract, page: number, version: number, limit: bigint, sealed: string): Call => ({
  fn: "ask", args: [big(page), version, limit, sealed], takes: limit,
  precheck: async () => {
    const p = await readPage(c, page);
    if (!p.open) refuse("PageClosed");
    if (p.version !== version) refuse("Changed");
    if (p.owner === c.me()) refuse("OwnPage");
    if (limit < p.terms.rate) refuse("BadAmount");
    if (p.terms.walkIn && p.running > 0) {
      const last = (await asksOf(c, page, 8)).find((a) => a.state === "running");
      if (!last || !m.leftBehind(last, c.now())) refuse("InUse");
    }
  },
});
export const keepOnCall = (c: Contract, id: number, more = 0n): Call => ({
  fn: "keepOn", args: [big(id), more], ...(more > 0n ? {
    takes: more,
    precheck: async () => {
      const [a] = await readAsks(c, [id]);
      if (a?.caller !== c.me()) refuse("NotYours");
      if (a?.state !== "running") refuse("NotRunning");
    },
  } : {}),
});

// ---------------------------------------------------------------- views

interface PageRaw { id: bigint; owner: string; at: number; open: boolean; version: number; calls: number; running: number; mins: bigint; terms: Terms; people: readonly Person[] }
interface AskRaw {
  id: bigint; page: bigint; caller: string; state: number; who: string; rate: bigint; free: number; every: number; limit: bigint; at: number; startedAt: number;
  since: number; until: number; done: number; endedAt: number; mins: number; paid: bigint; endedBy: string; sealed_: string;
}
const low = (x: unknown) => String(x).toLowerCase();
const orNull = (x: string) => (low(x) === ZERO ? null : low(x));

export async function readPage(c: Contract, id: number): Promise<PageSeen> {
  const p = await c.read<PageRaw>("page", [big(id)]);
  return {
    id, owner: low(p.owner), at: p.at, open: p.open, version: p.version, calls: p.calls, running: p.running, mins: Number(p.mins),
    terms: { name: p.terms.name, about: p.terms.about, rate: p.terms.rate, free: p.terms.free, every: p.terms.every, walkIn: p.terms.walkIn },
    people: p.people.map((x) => ({ who: low(x.who), key: low(x.key), name: x.name })),
  };
}
export async function readAsks(c: Contract, ids: readonly number[]): Promise<AskSeen[]> {
  if (ids.length === 0) return [];
  const list = await c.read<readonly AskRaw[]>("asks", [ids.map(big)]);
  return list.map((a) => ({
    id: Number(a.id), page: Number(a.page), caller: low(a.caller), state: m.STATES[a.state] ?? "over", who: orNull(a.who), rate: a.rate, free: a.free, every: a.every,
    limit: a.limit, at: a.at, startedAt: a.startedAt, since: a.since, until: a.until, done: a.done, endedAt: a.endedAt, mins: a.mins, paid: a.paid, endedBy: orNull(a.endedBy), sealed: a.sealed_,
  }));
}
const ids = async (c: Contract, fn: string, key: unknown, max: number) => (await c.read<readonly bigint[]>(fn, [key, 0n, big(max)])).map(Number);
/** The newest asks on a page. */
export const asksOf = async (c: Contract, page: number, max = 12) => readAsks(c, await ids(c, "asksOf", big(page), max));
/** The newest asks an account made. */
export const asksBy = async (c: Contract, who: string, max = 6) => readAsks(c, await ids(c, "asksBy", who, max));
/** Pages this account can answer now, newest first. */
export async function pagesOf(c: Contract, who: string, max = 6): Promise<PageSeen[]> {
  const all = await Promise.all((await ids(c, "pagesOf", who, max)).map((id) => readPage(c, id)));
  return all.filter((p) => p.people.some((x) => x.who === who));
}
export const readOwed = (c: Contract, who: string) => c.read<bigint>("owed", [who]);

// ---------------------------------------------------------------- the same contract for the sample

export type { Desk };
const num = Number;
/** Runs one rule: its refusal becomes the contract's error, and the money it lets go is paid. */
const rule = (ctx: Ctx, f: () => m.Paid[] | void) => {
  let paid: m.Paid[] | void;
  try { paid = f(); } catch (e) { if (e instanceof m.Refused) ctx.fail(e.why); throw e; }
  for (const p of paid ?? []) ctx.pay(p.to, p.amount);
};
const newest = (d: Desk, f: (a: Ask) => boolean, skip: unknown, max: unknown) => d.asks.flatMap((a, i) => (f(a) ? [big(i + 1)] : [])).reverse().slice(num(skip), num(skip) + num(max));
const known = <T>(x: T | undefined, why: string): T => x ?? refuse(why);

export const rules: Rules<Desk> = {
  initial: m.emptyDesk,
  views: {
    pageCount: (d) => big(d.pages.length),
    askCount: (d) => big(d.asks.length),
    page: (d, [id]): PageRaw => { const p = known(d.pages[num(id) - 1], "NoPage"); return { ...p, id: big(num(id)), mins: big(p.mins) }; },
    asks: (d, [list]): AskRaw[] => (list as bigint[]).map((id) => {
      const { sealed, ...a } = known(d.asks[num(id) - 1], "NoAsk");
      return { ...a, id, page: big(a.page), state: m.STATES.indexOf(a.state), who: a.who ?? ZERO, endedBy: a.endedBy ?? ZERO, sealed_: sealed };
    }),
    asksOf: (d, [page, skip, max]) => newest(d, (a) => a.page === num(page), skip, max),
    asksBy: (d, [who, skip, max]) => newest(d, (a) => a.caller === low(who), skip, max),
    pagesOf: (d, [who, skip, max]) => d.pages.flatMap((p, i) => (p.people.some((x) => x.who === low(who)) ? [big(i + 1)] : [])).reverse().slice(num(skip), num(skip) + num(max)),
    owed: () => 0n,
  },
  calls: {
    openPage: (d, [t, name, key], c) => rule(c, () => { m.openPage(d, c.me, c.now, t as Terms, String(name), String(key)); }),
    setPage: (d, [id, t], c) => rule(c, () => m.setPage(d, c.me, num(id), t as Terms)),
    setOpen: (d, [id, open], c) => rule(c, () => m.setOpen(d, c.me, num(id), open === true)),
    addPerson: (d, [id, who, name, key], c) => rule(c, () => m.addPerson(d, c.me, num(id), low(who), String(name), String(key))),
    removePerson: (d, [id, who], c) => rule(c, () => m.removePerson(d, c.me, num(id), low(who))),
    setKey: (d, [id, key], c) => rule(c, () => m.setKey(d, c.me, num(id), String(key))),
    ask: (d, [page, version, limit, sealed], c) => { rule(c, () => m.ask(d, c.me, c.now, num(page), num(version), limit as bigint, String(sealed)).paid); c.pull(limit as bigint, "NoCash"); },
    ready: (d, [id], c) => rule(c, () => m.ready(d, c.me, c.now, num(id))),
    start: (d, [id], c) => rule(c, () => m.start(d, c.me, c.now, num(id))),
    keepOn: (d, [id, more], c) => { rule(c, () => m.keepOn(d, c.me, c.now, num(id), more as bigint)); if ((more as bigint) > 0n) c.pull(more as bigint, "NoCash"); },
    stop: (d, [id], c) => rule(c, () => m.stop(d, c.me, c.now, num(id))),
    stopFor: (d, [id, most], c) => rule(c, () => m.stopFor(d, c.me, c.now, num(id), most as bigint)),
    withdraw: (_d, _a, c) => { c.fail("NothingOwed"); },
  },
};

// ---------------------------------------------------------------- live signals

/**
 * What open phones tell each other. Anyone can send anything, so none of it moves money.
 * - free: someone on the page can answer until `till`. Believed only from an account on the page.
 * - here: this side has the clock open. It stops when the phone is put away or the line drops.
 * - moved: something changed in the contract, read it again.
 */
export type Signal = { kind: "free"; till: number } | { kind: "here" } | { kind: "moved" };
export const roomOfPage = (id: number) => `page-${id}`;
export const roomOfAsk = (id: number) => `ask-${id}`;
/** "Free now" lasts this long unless it is said again. */
export const FREE_FOR = 60 * 60;

export const signals: SignalCodec<Signal> = {
  kind: (s) => s.kind,
  parse: (x) => {
    if (typeof x !== "object" || x === null) return null;
    const { kind, till } = x as Record<string, unknown>;
    if (kind === "moved" || kind === "here") return { kind };
    if (kind === "free" && typeof till === "number" && Number.isInteger(till) && till >= 0 && till < 2 ** 40) return { kind, till };
    return null;
  },
};
