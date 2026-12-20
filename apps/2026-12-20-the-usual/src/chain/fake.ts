// The in-memory club: the same rules as TheUsual.sol, for demo mode, the screens' tests and the chat
// worker's tests. It keeps its own clock (set by the demo) and its own CASH balances and allowances,
// and acts as whichever account `as()` names. Errors carry the contract's error names, so the
// screens show the same words either way.

import { costOf, cutoff, isDue, openWeek, pickupEnd, type Bakery, type Result, type Usual, type Week, type WeekView } from "../domain/club.ts";
import { ChainError, ERROR_WORDS, type Backend, type Call, type Prepared, type SendStatus, type Signal } from "./types.ts";

const MAX_ITEMS = 6, MAX_QTY = 12, MAX_RUN = 60, MAX_EACH = 20;
const MIN_CUTOFF = 300, MAX_CUTOFF = 6 * 86_400, MAX_PICKUP = 12 * 3600, WEEK = 7 * 86_400;

interface WeekState extends Week { buyers: string[]; boughtBy: Map<string, number[]>; paidBy: Map<string, bigint>; handed: Set<string>; refundedTo: Set<string>; sparesSet: boolean }

const fail = (name: string): never => { throw new ChainError(ERROR_WORDS[name] ?? name, name); };

export class FakeClub implements Backend {
  readonly kind = "demo" as const;
  private bakeries: Bakery[] = [];
  private usuals: Usual[] = [];
  private weeks = new Map<string, WeekState>();
  private skips = new Map<string, boolean>(); // usual:week
  private results = new Map<string, Result>();
  private paid = new Map<string, bigint>();
  readonly cash = new Map<string, bigint>();
  readonly allowances = new Map<string, bigint>();
  private signals: { s: Signal; at: number }[] = [];
  private listeners = new Set<{ bakery: number; week: number; on: (s: Signal, at: number) => void }>();
  private block = 1;
  private who: string | null = null;
  /** Called after every write, so screens and the worker can redraw. */
  onChange: (() => void) | null = null;

  constructor(private clock: number) {}

  as(who: string | null) { this.who = who?.toLowerCase() ?? null; return this; }
  me() { return this.who; }
  now() { return this.clock; }
  setNow(t: number) { this.clock = t; this.onChange?.(); }
  mint(who: string, units: bigint) { this.cash.set(who.toLowerCase(), (this.cash.get(who.toLowerCase()) ?? 0n) + units); }
  allow(who: string, units: bigint) { this.allowances.set(who.toLowerCase(), units); }

  // ------------------------------------------------------------ reads

  async bakeryCount() { return this.bakeries.length; }

  async bakery(id: number): Promise<Bakery> {
    const b = this.bakeries[id - 1];
    if (!b) fail("NoBakery");
    return structuredClone(b);
  }

  private wk(bakery: number, week: number): WeekState {
    const k = `${bakery}:${week}`;
    let w = this.weeks.get(k);
    if (!w) {
      const b = this.bakeries[bakery - 1];
      w = {
        index: week, cancelled: false, baked: false, paidOut: false, bought: 0, held: 0n, refunded: 0n,
        spares: b ? b.items.map((it) => it.spares) : [], sparesSold: b ? b.items.map(() => 0) : [], sparesSet: false,
        buyers: [], boughtBy: new Map(), paidBy: new Map(), handed: new Set(), refundedTo: new Set(),
      };
      this.weeks.set(k, w);
    }
    // Spares follow the menu until the baker sets this week's.
    if (!w.sparesSet) { const b = this.bakeries[bakery - 1]; if (b) w.spares = b.items.map((it) => it.spares); }
    while (w.sparesSold.length < w.spares.length) w.sparesSold.push(0);
    return w;
  }

  async week(bakery: number, week: number): Promise<WeekView> {
    const b = await this.bakery(bakery);
    const w = this.wk(bakery, week);
    const usuals = this.usuals.filter((u) => u.bakery === bakery).map((u) => ({
      usual: structuredClone(u),
      skipped: this.skips.get(`${u.id}:${week}`) ?? false,
      result: this.results.get(`${u.id}:${week}`) ?? ("none" as Result),
      paid: this.paid.get(`${u.id}:${week}`) ?? 0n,
    }));
    return {
      bakery: b,
      week: { index: week, cancelled: w.cancelled, baked: w.baked, paidOut: w.paidOut, bought: w.bought, held: w.held, refunded: w.refunded, spares: [...w.spares], sparesSold: [...w.sparesSold] },
      usuals,
      spares: w.buyers.map((buyer) => ({ buyer, qty: [...(w.boughtBy.get(buyer) ?? [])], paid: w.paidBy.get(buyer) ?? 0n })),
      handedOver: [...w.handed],
    };
  }

  async usualsOf(who: string) { return structuredClone(this.usuals.filter((u) => u.regular === who.toLowerCase())); }

  async history(usual: number, weeks: number[]) {
    return new Map(weeks.map((w) => [w, {
      skipped: this.skips.get(`${usual}:${w}`) ?? false,
      result: this.results.get(`${usual}:${w}`) ?? ("none" as Result),
      paid: this.paid.get(`${usual}:${w}`) ?? 0n,
    }]));
  }

  async bakeriesOf(who: string) { return structuredClone(this.bakeries.filter((b) => b.baker === who.toLowerCase())); }
  async allowance(who: string) { return this.allowances.get(who.toLowerCase()) ?? 0n; }
  async balance() { return this.who ? this.cash.get(this.who) ?? 0n : null; }

  // ------------------------------------------------------------ writes

  async prepare(call: Call): Promise<Prepared> {
    if (!this.who) fail("NoAccount");
    // Run it on a copy to find the contract's error before anything is signed.
    const probe = this.copy();
    probe.apply(call, this.who!);
    const value = call.fn === "buySpares" ? costOf((await this.bakery(call.bakery)).items, call.qty) : 0n;
    const allows = call.fn === "join" || call.fn === "change" || call.fn === "topUp" ? call.allowance : 0n;
    return { call, value, allows, deposit: 0n, token: null };
  }

  async send(p: Prepared, onStatus?: (s: SendStatus) => void): Promise<{ block: number; id?: number }> {
    if (!this.who) fail("NoAccount");
    onStatus?.("signing");
    const id = this.apply(p.call, this.who!);
    onStatus?.("in-block");
    const block = ++this.block;
    onStatus?.("done");
    this.onChange?.();
    return id === undefined ? { block } : { block, id };
  }

  private copy(): FakeClub {
    const c = new FakeClub(this.clock);
    c.bakeries = structuredClone(this.bakeries);
    c.usuals = structuredClone(this.usuals);
    c.weeks = new Map([...this.weeks].map(([k, w]) => [k, { ...w, spares: [...w.spares], sparesSold: [...w.sparesSold], buyers: [...w.buyers], boughtBy: new Map([...w.boughtBy].map(([a, q]) => [a, [...q]])), paidBy: new Map(w.paidBy), handed: new Set(w.handed), refundedTo: new Set(w.refundedTo) }]));
    c.skips = new Map(this.skips);
    c.results = new Map(this.results);
    c.paid = new Map(this.paid);
    for (const [k, v] of this.cash) c.cash.set(k, v);
    for (const [k, v] of this.allowances) c.allowances.set(k, v);
    return c;
  }

  private pull(from: string, value: bigint): boolean {
    const have = this.cash.get(from) ?? 0n, allowed = this.allowances.get(from) ?? 0n;
    if (have < value || allowed < value) return false;
    this.cash.set(from, have - value);
    this.allowances.set(from, allowed - value);
    return true;
  }

  private pay(to: string, value: bigint) { this.cash.set(to, (this.cash.get(to) ?? 0n) + value); }

  private order(b: Bakery, qty: number[], every: number): number[] {
    if (qty.length === 0 || qty.length > b.items.length || (every !== 1 && every !== 2)) fail("BadOrder");
    if (qty.some((x) => !Number.isInteger(x) || x < 0 || x > MAX_QTY) || qty.every((x) => x === 0)) fail("BadOrder");
    return b.items.map((_, i) => qty[i] ?? 0);
  }

  private mine(id: number, who: string): Usual {
    const u = this.usuals[id - 1];
    if (!u) fail("NoUsual");
    if (u.regular !== who) fail("NotYours");
    if (!u.active) fail("Ended");
    return u;
  }

  private baker(id: number, who: string): Bakery {
    const b = this.bakeries[id - 1];
    if (!b) fail("NoBakery");
    if (b.baker !== who) fail("NotBaker");
    return b;
  }

  private checkItem(name: string, price: bigint, spares: number) {
    if (!name.trim() || price <= 0n || spares < 0 || spares > 999) fail("BadMenu");
  }

  /** The contract's rules for one call, as `who`. Returns a new bakery's or standing order's id. */
  apply(call: Call, who: string): number | undefined {
    const now = this.clock;
    switch (call.fn) {
      case "openBakery": {
        const n = call.items.length;
        if (!call.name.trim() || n === 0 || n > MAX_ITEMS) fail("BadMenu");
        call.items.forEach((it) => this.checkItem(it.name, it.price, it.spares));
        if (call.pickupLength <= 0 || call.pickupLength > MAX_PICKUP || call.cutoffBefore < MIN_CUTOFF || call.cutoffBefore > MAX_CUTOFF) fail("BadTimes");
        if (call.firstPickup <= now + call.cutoffBefore || call.firstPickup > now + 5 * WEEK) fail("BadTimes");
        const id = this.bakeries.length + 1;
        this.bakeries.push({ id, baker: who, name: call.name.trim(), firstPickup: call.firstPickup, pickupLength: call.pickupLength, cutoffBefore: call.cutoffBefore, items: call.items.map((it) => ({ ...it })), usualCount: 0 });
        return id;
      }
      case "setItem": {
        const b = this.baker(call.bakery, who);
        if (call.item > b.items.length || call.item >= MAX_ITEMS) fail("BadMenu");
        this.checkItem(call.name, call.price, call.spares);
        b.items[call.item] = { name: call.name, price: call.price, spares: call.spares };
        return undefined;
      }
      case "join": {
        const b = this.bakeries[call.bakery - 1] ?? fail("NoBakery");
        const q = this.order(b, call.qty, call.every);
        if (costOf(b.items, q) > call.weeklyCap) fail("OverCap");
        if (this.usuals.filter((u) => u.regular === who).length >= MAX_EACH) fail("BadOrder");
        this.allowances.set(who, (this.allowances.get(who) ?? 0n) + call.allowance);
        const id = this.usuals.length + 1;
        this.usuals.push({ id, regular: who, bakery: b.id, qty: q, every: call.every, startWeek: openWeek(b, now), weeklyCap: call.weeklyCap, active: true });
        b.usualCount++;
        return id;
      }
      case "change": {
        const u = this.mine(call.usual, who);
        const b = this.bakeries[u.bakery - 1];
        const q = this.order(b, call.qty, call.every);
        if (costOf(b.items, q) > call.weeklyCap) fail("OverCap");
        this.allowances.set(who, (this.allowances.get(who) ?? 0n) + call.allowance);
        u.qty = q;
        if (u.every !== call.every) u.startWeek = openWeek(b, now);
        u.every = call.every;
        u.weeklyCap = call.weeklyCap;
        return undefined;
      }
      case "topUp":
        this.allowances.set(who, (this.allowances.get(who) ?? 0n) + call.allowance);
        return undefined;
      case "leave":
        this.mine(call.usual, who).active = false;
        return undefined;
      case "skip": {
        const u = this.mine(call.usual, who);
        const b = this.bakeries[u.bakery - 1];
        if (now >= cutoff(b, call.week)) fail("TooLate");
        if (!isDue(u, call.week)) fail("NotDue");
        this.skips.set(`${u.id}:${call.week}`, call.on);
        return undefined;
      }
      case "buyUsuals": {
        const b = this.bakeries[call.bakery - 1] ?? fail("NoBakery");
        if (now < cutoff(b, call.week)) fail("TooEarly");
        if (now >= pickupEnd(b, call.week)) fail("PastWeek");
        const w = this.wk(b.id, call.week);
        if (w.cancelled) fail("WeekOff");
        if (call.ids.length > MAX_RUN) fail("BadOrder");
        for (const id of call.ids) {
          const u = this.usuals[id - 1];
          const k = `${id}:${call.week}`;
          if (!u || u.bakery !== b.id || !u.active || !isDue(u, call.week) || this.skips.get(k)) continue;
          if (this.results.get(k) === "bought") continue;
          const cost = costOf(b.items, u.qty);
          if (cost > u.weeklyCap) { this.results.set(k, "over-cap"); continue; }
          if (!this.pull(u.regular, cost)) { this.results.set(k, "could-not-pay"); continue; }
          this.results.set(k, "bought");
          this.paid.set(k, cost);
          w.held += cost;
          w.bought++;
        }
        return undefined;
      }
      case "buySpares": {
        const b = this.bakeries[call.bakery - 1] ?? fail("NoBakery");
        if (now >= pickupEnd(b, call.week)) fail("PastWeek");
        const w = this.wk(b.id, call.week);
        if (w.cancelled) fail("WeekOff");
        const q = this.order(b, call.qty, 1);
        const cost = costOf(b.items, q);
        if (!w.paidBy.get(who)) { if (w.buyers.length >= 200) fail("SoldOut"); w.buyers.push(who); }
        const mine = w.boughtBy.get(who) ?? b.items.map(() => 0);
        q.forEach((n, i) => {
          if (n === 0) return;
          if (w.sparesSold[i] + n > w.spares[i]) fail("SoldOut");
          w.sparesSold[i] += n;
          mine[i] += n;
        });
        if (!this.pull(who, cost)) fail("NoCash");
        w.boughtBy.set(who, mine);
        w.paidBy.set(who, (w.paidBy.get(who) ?? 0n) + cost);
        w.held += cost;
        return undefined;
      }
      case "markBaked": {
        const b = this.baker(call.bakery, who);
        const w = this.wk(b.id, call.week);
        if (w.cancelled) fail("WeekOff");
        if (w.baked) fail("AlreadyBaked");
        if (now < cutoff(b, call.week)) fail("TooEarly");
        if (now >= pickupEnd(b, call.week)) fail("PastWeek");
        w.baked = true;
        this.emit({ kind: "out", bakery: b.id, week: call.week });
        return undefined;
      }
      case "cancelWeek": {
        const b = this.baker(call.bakery, who);
        const w = this.wk(b.id, call.week);
        if (w.baked) fail("AlreadyBaked");
        if (w.cancelled) fail("WeekOff");
        if (now >= pickupEnd(b, call.week)) fail("PastWeek");
        w.cancelled = true;
        return undefined;
      }
      case "handOver": {
        const b = this.baker(call.bakery, who);
        if (call.who.length > MAX_RUN) fail("BadOrder");
        const w = this.wk(b.id, call.week);
        call.who.forEach((a) => w.handed.add(a.toLowerCase()));
        return undefined;
      }
      case "collect": {
        const b = this.baker(call.bakery, who);
        const w = this.wk(b.id, call.week);
        if (!w.baked) fail("NotBaked");
        if (now < pickupEnd(b, call.week)) fail("NotYet");
        if (w.paidOut) fail("AlreadyPaidOut");
        w.paidOut = true;
        this.pay(who, w.held);
        return undefined;
      }
      case "refund": {
        const b = this.bakeries[call.bakery - 1] ?? fail("NoBakery");
        const w = this.wk(b.id, call.week);
        const off = w.cancelled || (!w.baked && now >= pickupEnd(b, call.week));
        if (!off) fail("NotYet");
        if (w.refundedTo.has(who)) fail("NothingToRefund");
        let amount = w.paidBy.get(who) ?? 0n;
        for (const u of this.usuals) if (u.regular === who && u.bakery === b.id) amount += this.paid.get(`${u.id}:${call.week}`) ?? 0n;
        if (amount === 0n) fail("NothingToRefund");
        w.refundedTo.add(who);
        w.refunded += amount;
        this.pay(who, amount);
        return undefined;
      }
    }
  }

  // ------------------------------------------------------------ live signals

  private emit(s: Signal) {
    const at = this.clock;
    this.signals.push({ s, at });
    for (const l of this.listeners) if (l.bakery === s.bakery && l.week === s.week) l.on(s, at);
  }

  listen(bakery: number, week: number, on: (s: Signal, at: number) => void): () => void {
    const l = { bakery, week, on };
    this.listeners.add(l);
    for (const x of this.signals) if (x.s.bakery === bakery && x.s.week === week) on(x.s, x.at);
    return () => { this.listeners.delete(l); };
  }

  async signal(s: Signal) { this.emit(s); return true; }
  live() { return true; }
}
