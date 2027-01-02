// The one typed file between the product and its contract: the calls, the views read into domain
// types, and the same rules for the fake.

import * as d from "../domain/lot.ts";
import type { Lot, Offer } from "../domain/lot.ts";
import { SHUT_BYTES, salt32 } from "../domain/seal.ts";
import { encodeAbiParameters, keccak256 } from "viem";
import { ChainError } from "./errors.ts";
import type { Ctx, Rules } from "./fake.ts";
import type { Call, Contract, Hex } from "./ports.ts";

export interface Terms { name: string; poster: Hex; floor: bigint; hold: bigint; opensAt: number; collectBy: number }
export const listCall = (t: Terms): Call => ({ fn: "list", args: [t.name, t.poster, t.floor, t.hold, BigInt(t.opensAt), BigInt(t.collectBy)] });
/** `first` is false when the person's money is in already. */
export const offerCall = (id: number, commit: Hex, shut: Hex, hold: bigint, first: boolean): Call => ({ fn: "offer", args: [BigInt(id), commit, shut], ...(first ? { takes: hold } : {}) });
export const takeBackCall = (id: number): Call => ({ fn: "takeBack", args: [BigInt(id)] });
export const callOffCall = (id: number): Call => ({ fn: "callOff", args: [BigInt(id)] });
export const openCall = (id: number, all: readonly { place: number; amount: bigint; salt: string }[]): Call =>
  ({ fn: "open", args: [BigInt(id), all.map((o) => BigInt(o.place)), all.map((o) => o.amount), all.map((o) => salt32(o.salt as Hex))] });
export const settleCall = (id: number): Call => ({ fn: "settle", args: [BigInt(id)] });
export const payBackCall = (id: number): Call => ({ fn: "payBack", args: [BigInt(id)] });
export const gotItCall = (id: number): Call => ({ fn: "gotIt", args: [BigInt(id)] });
export const noShowCall = (id: number): Call => ({ fn: "noShow", args: [BigInt(id)] });
export const objectCall = (id: number): Call => ({ fn: "object", args: [BigInt(id)] });
export const finishCall = (id: number): Call => ({ fn: "finish", args: [BigInt(id)] });

/** Gives it up after winning, or says no after being asked. */
export const dropCall = (id: number): Call => ({ fn: "drop", args: [BigInt(id)] });
export const comingCall = (id: number, at: number): Call => ({ fn: "coming", args: [BigInt(id), BigInt(at)] });
export const askNextCall = (id: number): Call => ({ fn: "askNext", args: [BigInt(id)] });
export const stepInCall = (id: number, price: bigint): Call => ({ fn: "stepIn", args: [BigInt(id)], takes: price });
export const withdrawCall = (): Call => ({ fn: "withdraw", args: [] });

type Raw = Record<string, unknown>;
const low = (x: unknown) => String(x).toLowerCase();
const toLot = (r: Raw): Lot => ({
  seller: low(r.seller), buyer: low(r.buyer), name: String(r.name), poster: low(r.poster), state: d.STATES[Number(r.state)]!,
  floor: BigInt(r.floor as bigint), hold: BigInt(r.hold as bigint), price: BigInt(r.price as bigint), paid: BigInt(r.paid as bigint),
  listedAt: Number(r.listedAt), opensAt: Number(r.opensAt), collectBy: Number(r.collectBy), missedAt: Number(r.missedAt), askedAt: Number(r.askedAt), comesAt: Number(r.comesAt),
  shown: Number(r.shown), paidTo: Number(r.paidTo), best: Number(r.best),
});
const toOffer = (r: Raw): Offer => ({ who: low(r.who), at: Number(r.at), open: Number(r.mark) === 2, amount: BigInt(r.amount as bigint), commit: low(r.commit), shut: low(r.shut) });

export interface Full { id: number; lot: Lot; offers: Offer[] }
export interface Listed { id: number; lot: Lot }
const PAGE = 24n;
export async function readFull(c: Contract, id: number): Promise<Full> {
  const [lot, offers] = await Promise.all([c.read<Raw>("lot", [BigInt(id)]), c.read<readonly Raw[]>("offersFor", [BigInt(id)])]);
  return { id, lot: toLot(lot), offers: offers.map(toOffer) };
}
const page = (fn: string) => async (c: Contract, who: string): Promise<Listed[]> => {
  const [ids, list] = await c.read<[readonly bigint[], readonly Raw[]]>(fn, [who, 0n, PAGE]);
  return ids.map((id, i) => ({ id: Number(id), lot: toLot(list[i]!) }));
};
/** What a person sells, and what they have made offers for. Newest first. */
export const readSelling = page("lotsOf");
export const readWanting = page("offersOf");
export const readOwed = async (c: Contract, who: string): Promise<bigint> => c.read<bigint>("owed", [who]);

// ---------------------------------------------------------------- the fake

export interface World { lots: Map<number, { lot: Lot; offers: Offer[] }>; wanted: Map<string, number[]> }
const NONE = "0x0000000000000000000000000000000000000000";
const rawLot = (l: Lot): Raw => ({ ...l, state: d.STATES.indexOf(l.state) });
const rawOffer = (o: Offer): Raw => ({ ...o, mark: o.open ? 2 : 1 });
const lotOr = (s: World, id: unknown) => { const x = s.lots.get(Number(id)); if (!x) throw new ChainError({ code: "reverted", name: "NoLot", args: [] }); return x; };
const paged = (ids: number[], s: World, skip: unknown, most: unknown) => { const p = [...ids].reverse().slice(Number(skip), Number(skip) + Number(most)); return [p.map(BigInt), p.map((i) => rawLot(s.lots.get(i)!.lot))]; };

function selling(s: World, id: unknown, c: Ctx) {
  const x = lotOr(s, id);
  if (x.lot.state !== "selling") c.fail("AlreadyOver");
  if (c.now >= x.lot.opensAt) c.fail("TooLate");
  return x;
}
function waiting(s: World, id: unknown, c: Ctx) {
  const x = lotOr(s, id);
  if (x.lot.state !== "sold" && x.lot.state !== "missed") c.fail("AlreadyOver");
  return x;
}
function payBack(x: { lot: Lot; offers: Offer[] }, c: Ctx): void {
  const { lot: l, offers } = x;
  for (let n = 0; l.paidTo < offers.length && n < d.AT_ONCE; n++) {
    const o = offers[l.paidTo++]!;
    const fine = l.best !== 0 && l.paidTo !== l.best && !o.open ? d.tenth(l) : 0n;
    c.pay(o.who, l.hold - fine - (l.best !== 0 && l.paidTo === l.best ? l.price : 0n));
    if (fine) c.pay(l.seller, fine);
  }
}
function settle(id: number, x: { lot: Lot; offers: Offer[] }, c: Ctx): void {
  const l = x.lot, b = x.offers[l.best - 1];
  if (b) { [l.state, l.buyer, l.price] = ["sold", b.who, b.amount]; c.emit("Sold", { id: BigInt(id), buyer: b.who, price: b.amount }); }
  else { l.state = "unsold"; c.emit("Unsold", { id: BigInt(id) }); }
  payBack(x, c);
}
function finish(x: { lot: Lot }, toSeller: bigint, c: Ctx, toBuyer = x.lot.price - toSeller): void {
  const l = x.lot;
  [l.state, l.paid] = ["done", toSeller];
  if (toSeller) c.pay(l.seller, toSeller);
  if (toBuyer) c.pay(l.buyer, toBuyer);
  c.emit("Finished", { toSeller, toBuyer });
}

export const rules: Rules<World> = {
  initial: () => ({ lots: new Map(), wanted: new Map() }),
  views: {
    count: (s) => BigInt(s.lots.size),
    lot: (s, [id]) => rawLot(lotOr(s, id).lot),
    offersFor: (s, [id]) => (s.lots.get(Number(id))?.offers ?? []).map(rawOffer),
    lotsOf: (s, [who, skip, most]) => paged([...s.lots].filter(([, x]) => x.lot.seller === low(who)).map(([i]) => i), s, skip, most),
    offersOf: (s, [who, skip, most]) => paged(s.wanted.get(low(who)) ?? [], s, skip, most),
    owed: () => 0n,
  },
  calls: {
    withdraw: (_s, _a, c) => c.fail("NothingOwed"),
    list: (s, [name, poster, floor, hold, opensAt, collectBy], c) => {
      const [f, h, o, b] = [floor as bigint, hold as bigint, Number(opensAt), Number(collectBy)], n = new TextEncoder().encode(String(name)).length;
      if (n === 0 || n > 60) c.fail("NoName");
      if (f === 0n || h < f) c.fail("BadPrice");
      if (o <= c.now || o > c.now + d.LONGEST || b < o + d.SOONEST || b > o + d.COLLECT) c.fail("BadTime");
      const id = s.lots.size + 1;
      s.lots.set(id, { lot: { seller: c.me, name: String(name), poster: low(poster), state: "selling", floor: f, hold: h, price: 0n, paid: 0n, buyer: NONE, listedAt: c.now, opensAt: o, collectBy: b, missedAt: 0, askedAt: 0, comesAt: 0, shown: 0, paidTo: 0, best: 0 }, offers: [] });
      c.emit("Listed", { id: BigInt(id), seller: c.me, opensAt });
    },
    offer: (s, [id, commit, shut], c) => {
      const x = selling(s, id, c);
      if (x.lot.seller === c.me) c.fail("OwnThing");
      if ((String(shut).length - 2) / 2 !== SHUT_BYTES) c.fail("BadSeal");
      const has = x.offers.find((o) => o.who === c.me), next = { who: c.me, at: c.now, open: false, amount: 0n, commit: low(commit), shut: low(shut) };
      if (has) Object.assign(has, next);
      else {
        if (x.offers.length === d.MOST_OFFERS) c.fail("Full");
        c.pull(x.lot.hold, "NoCash");
        x.offers.push(next);
        const w = s.wanted.get(c.me) ?? [];
        if (!w.includes(Number(id))) s.wanted.set(c.me, [...w, Number(id)]);
      }
      c.emit("Offered", { id, who: c.me, standing: BigInt(x.offers.length) });
    },
    takeBack: (s, [id], c) => {
      const x = selling(s, id, c), i = x.offers.findIndex((o) => o.who === c.me);
      if (i < 0) c.fail("NoOffer");
      const last = x.offers.pop()!;
      if (i < x.offers.length) x.offers[i] = last;
      c.pay(c.me, x.lot.hold);
      c.emit("TakenBack", { id, who: c.me });
    },
    callOff: (s, [id], c) => {
      const x = selling(s, id, c);
      if (x.lot.seller !== c.me) c.fail("NotYours");
      x.lot.state = "calledoff";
      payBack(x, c);
      c.emit("CalledOff", { id });
    },
    open: (s, [id, places, amounts, salts], c) => {
      const x = lotOr(s, id), l = x.lot;
      if (l.state !== "selling") c.fail("AlreadyOver");
      if (c.now < l.opensAt) c.fail("TooEarly", BigInt(l.opensAt));
      (places as bigint[]).forEach((p, i) => {
        const o = x.offers[Number(p) - 1], amount = (amounts as bigint[])[i]!, salt = (salts as Hex[])[i]!;
        if (!o || o.open || amount < l.floor || amount > l.hold || fingerprint(Number(id), o.who, amount, salt) !== o.commit) return;
        [o.open, o.amount] = [true, amount];
        l.shown++;
        c.emit("Opened", { id, who: o.who, amount });
      });
      l.best = d.bestOf(x.offers);
      if (l.shown > 0 && l.shown === x.offers.length) settle(Number(id), x, c);
    },
    settle: (s, [id], c) => {
      const x = lotOr(s, id), l = x.lot;
      if (l.state !== "selling") c.fail("AlreadyOver");
      if (c.now < l.opensAt) c.fail("TooEarly", BigInt(l.opensAt));
      if (x.offers.length && c.now < l.opensAt + d.WAIT) c.fail("StillShut", BigInt(l.opensAt + d.WAIT));
      settle(Number(id), x, c);
    },
    payBack: (s, [id], c) => {
      const x = lotOr(s, id);
      if (x.lot.state === "selling" || x.lot.paidTo === x.offers.length) c.fail("NothingLeft");
      payBack(x, c);
    },
    gotIt: (s, [id], c) => {
      const x = waiting(s, id, c);
      if (x.lot.buyer !== c.me) c.fail("NotYours");
      finish(x, x.lot.price, c);
    },
    noShow: (s, [id], c) => {
      const { lot: l } = waiting(s, id, c);
      if (l.seller !== c.me) c.fail("NotYours");
      if (l.state === "missed") c.fail("AlreadyOver");
      if (c.now < l.collectBy) c.fail("TooEarly", BigInt(l.collectBy));
      if (c.now >= l.collectBy + d.ANSWER) c.fail("TooLate");
      [l.state, l.missedAt] = ["missed", c.now];
      c.emit("Missed", { id });
    },
    object: (s, [id], c) => {
      const x = waiting(s, id, c), l = x.lot;
      if (l.buyer !== c.me) c.fail("NotYours");
      if (l.state !== "missed") c.fail("TooEarly", BigInt(l.collectBy));
      if (c.now >= l.missedAt + d.ANSWER) c.fail("TooLate");
      finish(x, 0n, c, l.price - d.missCost(l)); // the tenth is lost to both
    },
    coming: (s, [id, at], c) => {
      const { lot: l } = waiting(s, id, c);
      if (l.buyer !== c.me) c.fail("NotYours");
      if (l.state !== "sold" || c.now >= l.collectBy) c.fail("TooLate");
      if (Number(at) < c.now || Number(at) > l.collectBy) c.fail("BadTime");
      l.comesAt = Number(at);
      c.emit("Coming", { id, at });
    },
    drop: (s, [id], c) => {
      const x = lotOr(s, id), l = x.lot;
      if (l.state === "asked") {
        if (l.buyer !== c.me) c.fail("NotYours");
        if (!l.askedAt) c.fail("AlreadyOver");
        l.askedAt = 0;
        c.emit("SaidNo", { id, who: c.me });
        return;
      }
      waiting(s, id, c);
      if (l.buyer !== c.me) c.fail("NotYours");
      finish(x, d.missCost(l), c);
    },
    askNext: (s, [id], c) => {
      const x = lotOr(s, id), l = x.lot;
      if (l.seller !== c.me) c.fail("NotYours");
      if (!d.fell(l) || d.asking(l, c.now)) c.fail("AlreadyOver");
      if (l.paidTo < x.offers.length) c.fail("StillPaying");
      const next = d.nextBest(x.offers, l.best), o = x.offers[next - 1];
      if (!o) return c.fail("NothingLeft");
      Object.assign(l, { best: next, buyer: o.who, price: o.amount, state: "asked", askedAt: c.now, paid: 0n, missedAt: 0, comesAt: 0 });
      c.emit("Asked", { id, who: o.who, price: o.amount });
    },
    stepIn: (s, [id], c) => {
      const { lot: l } = lotOr(s, id);
      if (l.state !== "asked") c.fail("AlreadyOver");
      if (l.buyer !== c.me) c.fail("NotYours");
      if (!d.asking(l, c.now)) c.fail("TooLate");
      c.pull(l.price, "NoCash");
      [l.state, l.collectBy] = ["sold", c.now + d.STEPPED];
      c.emit("Sold", { id, buyer: c.me, price: l.price });
    },
    finish: (s, [id], c) => {
      const x = waiting(s, id, c), l = x.lot, missed = l.state === "missed", due = (missed ? l.missedAt : l.collectBy) + d.ANSWER;
      if (c.now < due) c.fail("TooEarly", BigInt(due));
      finish(x, missed ? d.missCost(l) : 0n, c);
    },
  },
};
const fingerprint = (id: number, who: string, amount: bigint, salt: Hex): Hex =>
  keccak256(encodeAbiParameters([{ type: "uint256" }, { type: "address" }, { type: "uint128" }, { type: "bytes32" }], [BigInt(id), who as Hex, amount, salt]));

