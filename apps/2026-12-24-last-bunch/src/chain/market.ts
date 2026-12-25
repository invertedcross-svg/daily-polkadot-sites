// The one typed file between Last Bunch and its contract: the calls, the views as domain types, the
// same rules for the fake, and the live signals, checked field by field because anyone can send anything.

import * as sale from "../domain/sale.ts";
import type { Claim, Sale, Terms, Yes } from "../domain/sale.ts";
import { ChainError } from "./errors.ts";
import type { Ctx, Rules } from "./fake.ts";
import type { Call, Contract } from "./ports.ts";
import type { SignalCodec } from "./statements.ts";

// ---------------------------------------------------------------- calls

export const openCall = (t: Terms): Call => ({ fn: "open", args: [{ ...t }] });
export const collectCall = (id: number): Call => ({ fn: "collect", args: [BigInt(id)] });
export const nobodyCall = (id: number): Call => ({ fn: "nobodyThere", args: [BigInt(id)] });
export const byHandCall = (id: number, bunches = 1): Call => ({ fn: "soldByHand", args: [BigInt(id), bunches] });
export const callOffCall = (id: number): Call => ({ fn: "callOff", args: [BigInt(id)] });
export const settleCall = (id: number): Call => ({ fn: "settle", args: [BigInt(id), sale.MOST_BUNCHES] });
export const withdrawCall = (): Call => ({ fn: "withdraw", args: [] });

/**
 * A yes at `price`, the most it may take. The approval goes first, so no dry run is possible: these
 * reads are the contract's own checks, by the same names.
 */
export function yesCall(c: Contract, id: number, price: bigint, name: string): Call {
  return {
    fn: "yes", args: [BigInt(id), price, name], takes: price,
    precheck: async () => {
      const refuse = (why: string) => { throw new ChainError({ code: "reverted", name: why, args: [] }); };
      const me = c.me();
      if (me === null) throw new ChainError({ code: "no-account" });
      const s = await readSale(c, id);
      const after = sale.sayYes(s, me, price, name, c.now());
      if (typeof after === "string") refuse(after);
      if (await c.read<boolean>("parted", [s.grower, me])) refuse("Parted");
    },
  };
}

// ---------------------------------------------------------------- views

type SaleView = Omit<Sale, "id" | "yeses"> & { id: bigint; left: number; yeses: number };
interface YesView { who: string; paid: bigint; at: number; state: number; name: string }
const CLAIMS: readonly Claim[] = ["waiting", "collected", "returned"];

export async function readSale(c: Contract, id: number): Promise<Sale> {
  const [v, list] = await Promise.all([c.read<SaleView>("sale", [BigInt(id)]), c.read<YesView[]>("yeses", [BigInt(id), 0n, BigInt(sale.MOST_BUNCHES)])]);
  return {
    id, grower: v.grower.toLowerCase(), stall: v.stall, place: v.place, what: v.what, count: v.count, from: v.from, floor: v.floor, step: v.step,
    every: v.every, closesAt: v.closesAt, collectBy: v.collectBy, openedAt: v.openedAt, stoppedAt: v.stoppedAt, handedAt: v.handedAt, lastPrice: v.lastPrice,
    byHand: v.byHand, collected: v.collected, settled: v.settled, off: v.off,
    yeses: list.map((y): Yes => ({ who: y.who.toLowerCase(), paid: y.paid, at: y.at, state: CLAIMS[y.state] ?? "waiting", name: y.name })),
  };
}

export interface Mine {
  /** The sales this person opened, newest first. */
  opened: Sale[];
  /** The sales this person said yes in, newest first. */
  said: Sale[];
  /** CASH that could not be delivered to them. */
  owed: bigint;
}
const SHOWN = 6n;
export async function readMine(c: Contract): Promise<Mine> {
  const me = c.me();
  if (me === null) return { opened: [], said: [], owed: 0n };
  const [opened, said, owed] = await Promise.all([
    c.read<readonly bigint[]>("openedBy", [me, 0n, SHOWN]), c.read<readonly bigint[]>("saidYesIn", [me, 0n, SHOWN]), c.read<bigint>("owed", [me]),
  ]);
  const all = (ids: readonly bigint[]) => Promise.all(ids.map((id) => readSale(c, Number(id))));
  const [a, b] = await Promise.all([all(opened), all(said)]);
  return { opened: a, said: b, owed };
}

/** The newest sale of a grower, for "open again" and the sign at the stall. 0 when there is none. */
export const newestOf = async (c: Contract, grower: string): Promise<number> => Number((await c.read<readonly bigint[]>("openedBy", [grower, 0n, 1n]))[0] ?? 0n);

export async function hasNoShows(c: Contract, grower: string): Promise<number> { return Number(await c.read<bigint>("nobodyCount", [grower])); }

// ---------------------------------------------------------------- the same rules, for the fake

export interface Market { sales: Sale[]; parted: Set<string>; nobody: Map<string, number> }

const find = (s: Market, id: unknown, fail: Ctx["fail"]): Sale => s.sales[Number(id) - 1] ?? fail("NoSale");
const low = (who: unknown) => String(who).toLowerCase();
const known = (s: Market, id: unknown) => find(s, id, (name) => { throw new ChainError({ code: "reverted", name, args: [] }); });
const newest = (ids: number[], skip: unknown, max: unknown) => ids.reverse().slice(Number(skip), Number(skip) + Number(max)).map(BigInt);

/** Runs a move, hands out its CASH, and keeps the sale after it. */
function move(s: Market, id: unknown, ctx: Ctx, step: (x: Sale) => sale.Moved): { before: Sale; after: Sale } {
  const before = find(s, id, ctx.fail);
  const done = step(before);
  if (typeof done === "string") return ctx.fail(done);
  s.sales[before.id - 1] = done.sale;
  for (const p of done.pays) if (p.amount > 0n) ctx.pay(p.to, p.amount);
  return { before, after: done.sale };
}
const stopped = (s: Sale, ctx: Ctx) => { if (sale.left(s) === 0) ctx.emit("Stopped", { id: BigInt(s.id), lastPrice: s.lastPrice }); };

export const rules: Rules<Market> = {
  initial: () => ({ sales: [], parted: new Set(), nobody: new Map() }),
  views: {
    sale: (s, [id]) => { const x = known(s, id); return { ...x, id: BigInt(x.id), left: sale.left(x), yeses: x.yeses.length } satisfies SaleView; },
    yeses: (s, [id, from, max]) => known(s, id).yeses.slice(Number(from), Number(from) + Number(max)).map((y): YesView => ({ ...y, state: CLAIMS.indexOf(y.state) })),
    priceNow: (s, [id], now) => { const x = known(s, id); return [sale.priceNow(x, now), sale.running(x, now)]; },
    placeOf: (s, [id, who]) => BigInt(known(s, id).yeses.findIndex((y) => y.who === low(who)) + 1),
    openedBy: (s, [who, skip, max]) => newest(s.sales.filter((x) => x.grower === low(who)).map((x) => x.id), skip, max),
    saidYesIn: (s, [who, skip, max]) => newest(s.sales.filter((x) => sale.yesOf(x, low(who))).map((x) => x.id), skip, max),
    saleCount: (s) => BigInt(s.sales.length),
    parted: (s, [grower, who]) => s.parted.has(`${low(grower)} ${low(who)}`),
    nobodyCount: (s, [grower]) => BigInt(s.nobody.get(low(grower)) ?? 0),
    owed: () => 0n,
  },
  calls: {
    open: (s, [t], ctx) => {
      const x = sale.open(t as Terms, s.sales.length + 1, ctx.me, ctx.now);
      if (typeof x === "string") return ctx.fail(x);
      s.sales.push(x);
      ctx.emit("Opened", { id: BigInt(x.id), grower: x.grower, count: x.count, from: x.from, floor: x.floor });
    },
    yes: (s, [id, most, name], ctx) => {
      const x = find(s, id, ctx.fail);
      if (s.parted.has(`${x.grower} ${ctx.me}`)) ctx.fail("Parted");
      const done = sale.sayYes(x, ctx.me, most as bigint, String(name), ctx.now);
      if (typeof done === "string") return ctx.fail(done);
      ctx.pull(done.price, "NoCash");
      s.sales[x.id - 1] = done.sale;
      ctx.emit("SaidYes", { id: BigInt(x.id), who: ctx.me, price: done.price, left: sale.left(done.sale) });
      stopped(done.sale, ctx);
    },
    soldByHand: (s, [id, bunches], ctx) => {
      const { after } = move(s, id, ctx, (x) => sale.sellByHand(x, ctx.me, Number(bunches), ctx.now));
      ctx.emit("SoldByHand", { id, bunches, left: sale.left(after) });
      stopped(after, ctx);
    },
    callOff: (s, [id], ctx) => { move(s, id, ctx, (x) => sale.callOff(x, ctx.me, ctx.now)); ctx.emit("CalledOff", { id }); },
    collect: (s, [id], ctx) => {
      const { after } = move(s, id, ctx, (x) => sale.collect(x, ctx.me, ctx.now));
      const last = sale.lastPrice(after);
      ctx.emit("Collected", { id, who: ctx.me, lastPrice: last, back: (sale.yesOf(after, ctx.me)?.paid ?? last) - last });
    },
    nobodyThere: (s, [id], ctx) => {
      const { after } = move(s, id, ctx, (x) => sale.nobodyThere(x, ctx.me, ctx.now));
      s.parted.add(`${after.grower} ${ctx.me}`);
      s.nobody.set(after.grower, (s.nobody.get(after.grower) ?? 0) + 1);
      ctx.emit("NobodyThere", { id, who: ctx.me, back: sale.yesOf(after, ctx.me)?.paid });
    },
    settle: (s, [id, most], ctx) => { const { after } = move(s, id, ctx, (x) => sale.settle(x, Number(most), ctx.now)); ctx.emit("Settled", { id, upTo: after.settled }); },
    withdraw: (_s, _args, ctx) => ctx.fail("NothingOwed"),
  },
};

// ---------------------------------------------------------------- live signals

/**
 * "here": this phone has the price open now. "walk": the buyer is on the way and how many minutes
 * they said. "moved": the sender just changed the sale, so read it again now.
 */
export type Signal = { kind: "here" } | { kind: "walk"; minutes: number } | { kind: "moved" };
export const WALKS = [2, 5, 10, 20] as const;
export const signals: SignalCodec<Signal> = {
  kind: (s) => s.kind,
  parse: (x) => {
    if (typeof x !== "object" || x === null) return null;
    const { kind, minutes } = x as Record<string, unknown>;
    if (kind === "here" || kind === "moved") return { kind };
    return kind === "walk" && WALKS.some((w) => w === minutes) ? { kind, minutes: minutes as number } : null;
  },
};
/** The live room of one sale. */
export const roomOf = (id: number) => `sale-${id}`;
