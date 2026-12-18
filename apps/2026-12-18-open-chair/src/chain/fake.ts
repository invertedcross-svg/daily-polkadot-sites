// The demo backend: OpenChair.sol's rules in memory, with a clock the demo can move. Used by the
// demo (#demo) and the chat bot's tests. It answers what Paseo would, error names included, and
// never touches a network or a key. Money is plain numbers in CASH base units.

import { CHECK_IN_EARLY, DISPUTE_FOR, MAX_HELD, MAX_WAITING, WINDOW, emptyRecord, queueFor, slotEnd, type Booking, type Chair, type ClientRecord, type Offer, type State, type Terms, type Waiter } from "../domain/chair.ts";
import { ChainError, ERROR_WORDS, type Backend, type Call, type ChairView, type Hex, type Prepared, type SendStatus } from "./types.ts";

const fail = (name: string): never => { throw new ChainError(ERROR_WORDS[name] ?? name, name); };

interface Live { waiter: Waiter; active: boolean }

export class FakeChain implements Backend {
  readonly kind = "demo" as const;
  chairs: Chair[] = [];
  bookings: Booking[] = [];
  cash = new Map<string, bigint>();
  owedTo = new Map<string, bigint>();
  clientRecords = new Map<string, ClientRecord>();
  private waiters = new Map<number, Live[]>();
  private offerMap = new Map<string, Offer>();
  private blocked = new Set<string>();
  private closedSlots = new Set<string>();
  private block = 1000;
  /** Who is signed in. */
  who: string | null;
  accountOf = new Map<string, Hex>();
  clock: number;
  /** Seconds a send pretends to take, so the sheet's steps show. 0 in tests. */
  delay = 0;

  constructor(start: number, who: string | null = null) { this.clock = start; this.who = who; }

  me() { return this.who; }
  account() { return this.who ? this.accountOf.get(this.who) ?? null : null; }
  now() { return this.clock; }
  contract() { return "0x0000000000000000000000000000000000c4a1e5"; }
  as(who: string | null) { this.who = who; return this; }
  advance(secs: number) { this.clock += secs; }

  async chairCount() { return this.chairs.length; }
  async chair(id: number) { return structuredClone(this.chairAt(id)); }

  async view(id: number, from: number, count: number): Promise<ChairView> {
    const chair = this.chairAt(id);
    const step = chair.terms.slotMins * 60;
    const taken = new Map<number, number>();
    for (let j = 0; j < count; j++) {
      const b = this.liveAt(id, from + j * step);
      if (b) taken.set(b.start, b.id);
    }
    const bookings = new Map(this.bookings.filter((b) => b.chair === id).slice(-100).map((b) => [b.id, { ...b }] as const));
    const closed = new Set([...this.closedSlots].filter((k) => k.startsWith(`${id}:`)).map((k) => Number(k.split(":")[1])));
    const offers = new Map<number, Offer>();
    for (const [k, o] of this.offerMap) if (k.startsWith(`${id}:`) && o.start > this.clock) offers.set(o.start, { ...o, who: [...o.who] });
    return { chair: structuredClone(chair), taken, closed, bookings, waitlist: this.active(id).map((l) => ({ ...l.waiter })), offers };
  }

  async myBookings(who: string) { return this.bookings.filter((b) => b.client === who).slice(-30).map((b) => ({ ...b })); }
  async clientRecord(chair: number, who: string) { return { ...this.rec(chair, who) }; }
  async personOf() { return 0; }
  async owed(who: string) { return this.owedTo.get(who) ?? 0n; }
  async balance() { return this.who ? this.cash.get(this.who) ?? 0n : null; }

  async prepare(call: Call): Promise<Prepared> {
    if (!this.who) throw new ChainError("Sign in first.", "NoAccount");
    // Run it on a copy, so a call that would fail fails here, as a dry run would.
    const copy = this.clone();
    copy.apply(call);
    const value = call.fn === "book" || call.fn === "take" ? call.deposit : call.fn === "checkIn" && call.pay ? call.pay.amount : 0n;
    return { call, value, deposit: 0n, token: null };
  }

  async send(p: Prepared, onStatus?: (s: SendStatus) => void) {
    for (const s of ["signing", "broadcasting", "in-block"] as const) {
      onStatus?.(s);
      if (this.delay) await new Promise((r) => setTimeout(r, this.delay * 1000));
    }
    const id = this.apply(p.call);
    onStatus?.("done");
    return { block: ++this.block, id };
  }

  // ---------------------------------------------------------------- the contract's rules

  apply(call: Call): number | undefined {
    const me = this.who ?? fail("NoAccount");
    switch (call.fn) {
      case "openChair": {
        const id = this.chairs.length;
        this.chairs.push({ id, barber: me, barberAccount: call.account, name: call.name, place: call.place, timeZone: call.timeZone, terms: { ...call.terms, paused: false }, createdAt: this.clock, record: emptyRecord() });
        this.accountOf.set(me, call.account);
        return id;
      }
      case "setTerms": {
        const c = this.barberChair(call.chair, me);
        c.terms = { ...call.terms, slotMins: c.terms.slotMins };
        return;
      }
      case "book": {
        const c = this.chairAt(call.chair);
        const o = this.offerMap.get(`${call.chair}:${call.start}`);
        if (o && this.clock < o.freedAt + WINDOW * o.who.length) fail("OffersOpen");
        this.checkSlot(c, call.start);
        this.admit(c, me, false);
        this.pull(me, c.terms.deposit);
        return this.record(c, me, call.start, c.terms.deposit, false);
      }
      case "take": {
        const c = this.chairAt(call.chair);
        const o = this.offerMap.get(`${call.chair}:${call.start}`);
        const k = o ? o.who.indexOf(me) : -1;
        const live = this.active(c.id).find((l) => l.waiter.who === me);
        if (!o || k < 0 || !live) fail("NotYourTurn");
        const opens = o!.freedAt + WINDOW * k;
        if (this.clock < opens || this.clock >= opens + WINDOW) fail("NotYourTurn");
        this.checkSlot(c, call.start);
        const from = live!.waiter.moveFrom ? this.bookings.find((b) => b.id === live!.waiter.moveFrom) : undefined;
        const moving = !!from && from.client === me && from.state === "booked" && from.start > call.start;
        this.admit(c, me, moving);
        live!.active = false;
        let deposit = c.terms.deposit;
        if (moving) {
          deposit = from!.deposit;
          this.settle(from!, "moved");
          this.free(c.id, from!.start, me);
        } else this.pull(me, deposit);
        c.record.fromWaitlist += 1;
        return this.record(c, me, call.start, deposit, true);
      }
      case "cancel": {
        const b = this.live(call.id);
        if (b.client !== me) fail("NotClient");
        if (this.clock >= b.start) fail("TooLate");
        const c = this.chairAt(b.chair);
        if (this.clock + b.cutoffMins * 60 <= b.start) {
          this.settle(b, "cancelled");
          c.record.onTime += 1;
          c.record.cashReturned += b.deposit;
          this.pay(me, b.deposit);
        } else {
          this.settle(b, "late-cancel");
          c.record.late += 1;
          c.record.cashKept += b.deposit;
          this.rec(c.id, me).late += 1;
          this.pay(c.barber, b.deposit);
        }
        this.free(c.id, b.start, me);
        return;
      }
      case "barberCancel": {
        const b = this.live(call.id);
        const c = this.chairAt(b.chair);
        if (c.barber !== me) fail("NotBarber");
        if (this.clock >= slotEnd(b)) fail("TooLate");
        this.settle(b, "barber-cancelled");
        this.closedSlots.add(`${c.id}:${b.start}`);
        c.record.barberCancels += 1;
        c.record.cashReturned += b.deposit;
        this.pay(b.client, b.deposit);
        return;
      }
      case "checkIn": {
        const b = this.live(call.id);
        if (b.client !== me) fail("NotClient");
        if (this.clock + CHECK_IN_EARLY < b.start) fail("TooEarly");
        if (this.clock >= slotEnd(b)) fail("TooLate");
        const c = this.chairAt(b.chair);
        if (call.pay && call.pay.amount > 0n && (this.cash.get(me) ?? 0n) < call.pay.amount) fail("NoCash");
        this.settle(b, "checked-in");
        c.record.kept += 1;
        c.record.cashReturned += b.deposit;
        this.rec(c.id, me).kept += 1;
        this.pay(me, b.deposit);
        if (call.pay && call.pay.amount > 0n) {
          this.cash.set(me, (this.cash.get(me) ?? 0n) - call.pay.amount);
          this.cash.set(c.barber, (this.cash.get(c.barber) ?? 0n) + call.pay.amount);
        }
        return;
      }
      case "settleNoShow": {
        const b = this.live(call.id);
        if (this.clock < slotEnd(b)) fail("TooEarly");
        const c = this.chairAt(b.chair);
        this.settle(b, "no-show");
        c.record.noShows += 1;
        c.record.cashKept += b.deposit;
        this.rec(c.id, b.client).noShows += 1;
        this.pay(c.barber, b.deposit);
        return;
      }
      case "wasntHere": {
        const b = this.bookings.find((x) => x.id === call.id) ?? fail("NotFound");
        const c = this.chairAt(b.chair);
        if (c.barber !== me) fail("NotBarber");
        if (b.state !== "checked-in" || b.disputed) fail("NotCheckedIn");
        if (this.clock > slotEnd(b) + DISPUTE_FOR) fail("TooLate");
        b.disputed = true;
        c.record.disputes += 1;
        this.rec(c.id, b.client).disputes += 1;
        return;
      }
      case "setBlocked": {
        this.barberChair(call.chair, me);
        const key = `${call.chair}:${call.who}`;
        if (call.on) {
          this.blocked.add(key);
          for (const l of this.active(call.chair)) if (l.waiter.who === call.who) l.active = false;
        } else this.blocked.delete(key);
        return;
      }
      case "joinWaitlist": {
        this.chairAt(call.chair);
        if (this.active(call.chair).some((l) => l.waiter.who === me)) fail("AlreadyWaiting");
        if (this.blocked.has(`${call.chair}:${me}`)) fail("IsBlocked");
        if (call.until < call.from || call.until > this.clock + 60 * 86400 || call.until - call.from > 14 * 86400 || call.until <= this.clock) fail("BadSlot");
        if (call.moveFrom) {
          const b = this.bookings.find((x) => x.id === call.moveFrom) ?? fail("NotFound");
          if (b.client !== me || b.state !== "booked" || b.chair !== call.chair) fail("NotClient");
        }
        if (this.active(call.chair).length >= MAX_WAITING) fail("WaitlistFull");
        const list = this.waiters.get(call.chair) ?? [];
        list.push({ waiter: { who: me, from: call.from, until: call.until, moveFrom: call.moveFrom, joinedAt: this.clock }, active: true });
        this.waiters.set(call.chair, list);
        return;
      }
      case "leaveWaitlist": {
        const l = this.active(call.chair).find((x) => x.waiter.who === me) ?? fail("NotWaiting");
        l.active = false;
        return;
      }
      case "withdraw": {
        const amount = this.owedTo.get(me) ?? 0n;
        if (!amount) fail("NothingOwed");
        this.owedTo.set(me, 0n);
        this.cash.set(me, (this.cash.get(me) ?? 0n) + amount);
        return;
      }
    }
  }

  private chairAt(id: number): Chair { return this.chairs[id] ?? fail("NotFound"); }
  private barberChair(id: number, me: string) { const c = this.chairAt(id); if (c.barber !== me) fail("NotBarber"); return c; }
  private live(id: number): Booking {
    const b = this.bookings.find((x) => x.id === id) ?? fail("NotFound");
    if (b.state !== "booked") fail("NotBooked");
    return b;
  }
  private liveAt(chair: number, start: number) { return this.bookings.find((b) => b.chair === chair && b.start === start && (b.state === "booked" || b.state === "checked-in")); }
  private active(chair: number) { return (this.waiters.get(chair) ?? []).filter((l) => l.active); }
  private rec(chair: number, who: string): ClientRecord {
    const k = `${chair}:${who}`;
    let r = this.clientRecords.get(k);
    if (!r) { r = { kept: 0, late: 0, noShows: 0, disputes: 0 }; this.clientRecords.set(k, r); }
    return r;
  }
  private held(chair: number, who: string) { return this.bookings.filter((b) => b.chair === chair && b.client === who && b.state === "booked").length; }

  private checkSlot(c: Chair, start: number) {
    if (c.terms.paused) fail("Paused");
    const step = c.terms.slotMins * 60;
    if (start % step !== 0 || start <= this.clock || start > this.clock + 60 * 86400) fail("BadSlot");
    if (this.closedSlots.has(`${c.id}:${start}`)) fail("BadSlot");
    if (this.liveAt(c.id, start)) fail("SlotTaken");
  }

  private admit(c: Chair, me: string, moving: boolean) {
    if (this.blocked.has(`${c.id}:${me}`)) fail("IsBlocked");
    if (!moving && this.held(c.id, me) >= MAX_HELD) fail("TooMany");
    if (c.terms.peopleOnly) fail("NotAPerson");
  }

  private pull(me: string, amount: bigint) {
    const have = this.cash.get(me) ?? 0n;
    if (have < amount) fail("NoCash");
    this.cash.set(me, have - amount);
  }

  private pay(to: string, amount: bigint) { this.cash.set(to, (this.cash.get(to) ?? 0n) + amount); }

  private settle(b: Booking, s: State) { b.state = s; b.settledAt = this.clock; }

  private record(c: Chair, me: string, start: number, deposit: bigint, viaWaitlist: boolean) {
    const id = this.bookings.length + 1;
    this.bookings.push({ id, chair: c.id, client: me, start, deposit, slotMins: c.terms.slotMins, cutoffMins: c.terms.cutoffMins, state: "booked", viaWaitlist, disputed: false, bookedAt: this.clock, settledAt: 0 });
    c.record.bookings += 1;
    return id;
  }

  private free(chair: number, start: number, freedBy: string) {
    const who = queueFor(this.active(chair).map((l) => l.waiter), start, freedBy, (id) => this.bookings.find((b) => b.id === id), (w) => this.blocked.has(`${chair}:${w}`));
    this.offerMap.set(`${chair}:${start}`, { start, freedAt: this.clock, who });
  }

  private clone(): FakeChain {
    const c = new FakeChain(this.clock, this.who);
    c.chairs = structuredClone(this.chairs);
    c.bookings = structuredClone(this.bookings);
    c.cash = new Map(this.cash);
    c.owedTo = new Map(this.owedTo);
    c.clientRecords = structuredClone(this.clientRecords);
    c.waiters = new Map([...this.waiters].map(([k, v]) => [k, v.map((l) => ({ waiter: { ...l.waiter }, active: l.active }))]));
    c.offerMap = structuredClone(this.offerMap);
    c.blocked = new Set(this.blocked);
    c.closedSlots = new Set(this.closedSlots);
    c.accountOf = new Map(this.accountOf);
    return c;
  }

  /** For tests and the demo: give an account CASH. */
  fund(who: string, amount: bigint) { this.cash.set(who, (this.cash.get(who) ?? 0n) + amount); }
  termsOf(id: number): Terms { return { ...this.chairAt(id).terms }; }
}
