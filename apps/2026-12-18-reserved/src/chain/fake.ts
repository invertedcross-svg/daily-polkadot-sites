// The demo backend: Reserved.sol's rules in memory, with a clock the demo can move. Used by the
// demo (#demo) and the chat bot's tests. It answers what Paseo would, error names included, and
// never touches a network or a key. Money is CASH base units.

import { ARRIVE_EARLY, BOOK_AHEAD, CLAIM_AFTER, GRACE, MAX_ENTRIES, MAX_HELD, MAX_HELD_PEOPLE, MAX_LATE, MAX_NOTES, depositFor, endOf, holdsTable, type Booking, type Note, type Restaurant, type State } from "../domain/booking.ts";
import { decodeWeek } from "../domain/schedule.ts";
import { ChainError, ERROR_WORDS, type Backend, type Call, type Prepared, type SendStatus } from "./types.ts";

const fail = (name: string): never => { throw new ChainError(ERROR_WORDS[name] ?? name, name); };

export class FakeChain implements Backend {
  readonly kind = "demo" as const;
  list: Restaurant[] = [];
  bookings: Booking[] = [];
  noteMap = new Map<number, Note[]>();
  cash = new Map<string, bigint>();
  owedTo = new Map<string, bigint>();
  people = new Map<string, { status: number; alias: string }>();
  private held = new Map<string, number>();
  private blocked = new Set<string>();
  private block = 1000;
  who: string | null;
  clock: number;
  /** Seconds a send pretends to take, so the steps show. 0 in tests. */
  delay = 0;

  constructor(start: number, who: string | null = null) { this.clock = start; this.who = who; }

  me() { return this.who; }
  now() { return this.clock; }
  contract() { return "0x0000000000000000000000000000000000ab1e5e"; }
  as(who: string | null) { this.who = who; return this; }
  advance(secs: number) { this.clock += secs; }

  async restaurantCount() { return this.list.length; }
  async restaurant(id: number) { return structuredClone(this.at(id)); }
  async restaurants(n: number) { return this.list.slice(-n).reverse().map((r) => structuredClone(r)); }
  async myRestaurants(who: string) { return this.list.filter((r) => r.owner === who).map((r) => structuredClone(r)); }
  async plan(restaurant: number, from: number, span: number) {
    return this.bookings.filter((b) => b.restaurant === restaurant && holdsTable(b) && b.start >= from && b.start < from + Math.min(span, 2 * 86_400)).map((b) => ({ ...b }));
  }
  async restaurantBookings(restaurant: number, n: number) { return this.bookings.filter((b) => b.restaurant === restaurant).slice(-n).map((b) => ({ ...b })); }
  async myBookings(who: string) { return this.bookings.filter((b) => b.guest === who).slice(-30).map((b) => ({ ...b })); }
  async booking(id: number) { return { ...this.get(id) }; }
  async notes(id: number) { this.get(id); return (this.noteMap.get(id) ?? []).map((n) => ({ ...n })); }
  async personOf(who: string) { return this.people.get(who)?.status ?? 0; }
  async owed(who: string) { return this.owedTo.get(who) ?? 0n; }
  async balance() { return this.who ? this.cash.get(this.who) ?? 0n : null; }

  async prepare(call: Call): Promise<Prepared> {
    if (!this.who) throw new ChainError("Sign in first.", "NoAccount");
    this.clone().apply(call); // a call that would fail fails here, as a dry run would
    const value = call.fn === "book" ? call.deposit : call.fn === "change" ? call.extra : 0n;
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

  clone(): FakeChain {
    const c = new FakeChain(this.clock, this.who);
    c.list = structuredClone(this.list);
    c.bookings = this.bookings.map((b) => ({ ...b }));
    c.noteMap = new Map([...this.noteMap].map(([k, v]) => [k, v.map((n) => ({ ...n }))]));
    c.cash = new Map(this.cash);
    c.owedTo = new Map(this.owedTo);
    c.people = new Map(this.people);
    c.held = new Map(this.held);
    c.blocked = new Set(this.blocked);
    return c;
  }

  // ---------------------------------------------------------------- the contract's rules

  apply(call: Call): number | undefined {
    const me = this.who ?? fail("NoAccount");
    switch (call.fn) {
      case "openRestaurant": {
        if (!call.name || call.name.length > 48 || call.place.length > 80 || !call.tables.length) fail("BadRestaurant");
        if (call.tables.some((t) => t < 1 || t > 20) || call.tables.length > 40) fail("BadTable");
        const id = this.list.length;
        this.list.push({ id, owner: me, sealKey: call.sealKey, name: call.name, place: call.place, timeZone: call.timeZone, week: decodeWeek(call.week), rules: { ...call.rules }, tables: [...call.tables], createdAt: this.clock });
        return id;
      }
      case "setRules": {
        const r = this.owned(call.restaurant, me);
        r.rules = { ...call.rules, slotMins: r.rules.slotMins };
        return;
      }
      case "setDetails": {
        const r = this.owned(call.restaurant, me);
        Object.assign(r, { name: call.name, place: call.place, week: decodeWeek(call.week), sealKey: call.sealKey });
        return;
      }
      case "addTables": {
        const r = this.owned(call.restaurant, me);
        if (r.tables.length + call.tables.length > 40) fail("BadTable");
        r.tables.push(...call.tables);
        return;
      }
      case "book": {
        const r = this.at(call.restaurant);
        if (r.rules.paused) fail("Paused");
        if (call.party < 1 || call.party > r.rules.maxParty) fail("BadParty");
        this.checkTime(r, call.start);
        this.checkTable(r, call.start, r.rules.tableMins, call.party, call.table, 0);
        const p = this.people.get(me);
        if (r.rules.peopleOnly && !(p && p.status > 0 && p.status < 3)) fail("NotAPerson");
        const key = `${r.id}:${p?.alias || me}`;
        if (this.blocked.has(key) || this.blocked.has(`${r.id}:${me}`)) fail("IsBlocked");
        if ((this.held.get(key) ?? 0) >= (r.rules.peopleOnly ? MAX_HELD_PEOPLE : MAX_HELD)) fail("TooMany");
        const deposit = depositFor(r.rules, call.party);
        if (deposit > 0n) this.pull(me, deposit);
        this.held.set(key, (this.held.get(key) ?? 0) + 1);
        return this.record(r, me, call.start, call.party, call.table, deposit, p?.alias ?? "", call.guestKey, call.details);
      }
      case "addBookings": {
        const r = this.owned(call.restaurant, me);
        if (!call.entries.length || call.entries.length > MAX_ENTRIES) fail("TooMany");
        let first = this.bookings.length + 1;
        for (const e of call.entries) {
          if (e.party < 1 || e.party > 40) fail("BadParty");
          if (e.start % (r.rules.slotMins * 60) !== 0 || e.start + r.rules.tableMins * 60 <= this.clock || e.start > this.clock + BOOK_AHEAD) fail("BadTime");
          this.checkTable(r, e.start, r.rules.tableMins, e.party, e.table, 0);
          this.record(r, "", e.start, e.party, e.table, 0n, "", "0x" + "00".repeat(32), e.details);
        }
        return first;
      }
      case "change": {
        const b = this.live(call.id);
        const r = this.at(b.restaurant);
        const owner = r.owner === me && b.guest !== me; // an owner who booked as a guest changes it as the guest
        if (!owner && (b.guest !== me || !b.guest)) fail("NotGuest");
        if (this.clock >= b.start) fail("TooLate");
        if (call.party < 1 || call.party > (owner ? 40 : r.rules.maxParty)) fail("BadParty");
        if (owner && b.guest && call.party !== b.party) fail("BadParty");
        if (call.start !== b.start) this.checkTime(r, call.start);
        this.checkTable(r, call.start, b.tableMins, call.party, call.table, b.id);
        if (b.guest && !owner) {
          const due = depositFor(r.rules, call.party);
          if (due > b.deposit) this.pull(me, due - b.deposit);
          if (due < b.deposit) this.pay(b.guest, b.deposit - due);
          b.deposit = due;
        }
        Object.assign(b, { start: call.start, party: call.party, table: call.table, late: 0 });
        return;
      }
      case "late": {
        const b = this.live(call.id);
        if (b.guest !== me || !b.guest) fail("NotGuest");
        if (call.mins < 1 || call.mins > MAX_LATE) fail("TooLong");
        if (this.clock + 3 * 3600 < b.start) fail("TooEarly");
        if (this.clock > b.start + GRACE + b.late * 60) fail("TooLate");
        b.late = call.mins;
        return;
      }
      case "coming": {
        const b = this.live(call.id);
        if (b.guest !== me || !b.guest) fail("NotGuest");
        b.coming = true;
        return;
      }
      case "note": {
        const b = this.get(call.id);
        const fromRestaurant = call.fromRestaurant;
        if (fromRestaurant ? this.at(b.restaurant).owner !== me : b.guest !== me || !b.guest) fail("NotGuest");
        const len = (call.body.length - 2) / 2;
        if (len < 1 || len > 600) fail("TooLong");
        if (this.clock > b.start + CLAIM_AFTER) fail("TooLate");
        const list = this.noteMap.get(b.id) ?? [];
        if (list.length >= MAX_NOTES) fail("TooMany");
        list.push({ fromRestaurant, at: this.clock, body: call.body });
        this.noteMap.set(b.id, list);
        return list.length - 1;
      }
      case "cancel": {
        const b = this.live(call.id);
        if (b.guest !== me || !b.guest) fail("NotGuest");
        if (this.clock >= b.start) fail("TooLate");
        if (this.clock + b.cutoffMins * 60 <= b.start) this.close(b, "cancelled", true);
        else this.close(b, "late-cancel", false);
        return;
      }
      case "restaurantCancel": {
        const b = this.ownedBooking(call.id, me);
        if (this.clock >= endOf(b)) fail("TooLate");
        this.close(b, "restaurant-cancelled", true);
        return;
      }
      case "arrived": {
        const b = this.ownedBooking(call.id, me);
        if (this.clock + ARRIVE_EARLY < b.start) fail("TooEarly");
        if (this.clock >= endOf(b) + CLAIM_AFTER) fail("TooLate");
        this.close(b, "arrived", true);
        return;
      }
      case "noShow": {
        const b = this.ownedBooking(call.id, me);
        if (this.clock < b.start + GRACE + b.late * 60) fail("TooEarly");
        if (this.clock >= endOf(b) + CLAIM_AFTER) fail("TooLate");
        this.close(b, "no-show", false);
        return;
      }
      case "claim": {
        const b = this.live(call.id);
        if (b.guest !== me || !b.guest) fail("NotGuest");
        if (this.clock < endOf(b) + CLAIM_AFTER) fail("TooEarly");
        this.close(b, "claimed", true);
        return;
      }
      case "setBlocked": {
        const b = this.get(call.id);
        if (this.at(b.restaurant).owner !== me) fail("NotOwner");
        if (!b.guest) fail("NotGuest");
        for (const k of [`${b.restaurant}:${b.alias || b.guest}`, `${b.restaurant}:${b.guest}`]) {
          if (call.on) this.blocked.add(k); else this.blocked.delete(k);
        }
        return;
      }
      case "withdraw": {
        const owed = this.owedTo.get(me) ?? 0n;
        if (!owed) fail("NothingOwed");
        this.owedTo.delete(me);
        this.cash.set(me, (this.cash.get(me) ?? 0n) + owed);
        return;
      }
    }
  }

  private record(r: Restaurant, guest: string, start: number, party: number, table: number, deposit: bigint, alias: string, guestKey: string, details: string): number {
    const id = this.bookings.length + 1;
    this.bookings.push({ id, restaurant: r.id, guest, start, party, table, state: "booked", late: 0, coming: false, tableMins: r.rules.tableMins, cutoffMins: r.rules.cutoffMins, deposit, bookedAt: this.clock, settledAt: 0, alias, guestKey, details });
    return id;
  }

  private close(b: Booking, s: State, toGuest: boolean) {
    b.state = s;
    b.settledAt = this.clock;
    if (b.guest) {
      const key = `${b.restaurant}:${b.alias || b.guest}`;
      this.held.set(key, Math.max(0, (this.held.get(key) ?? 0) - 1));
    }
    if (b.deposit > 0n) this.pay(toGuest ? b.guest : this.at(b.restaurant).owner, b.deposit);
  }

  private checkTime(r: Restaurant, start: number) {
    if (start % (r.rules.slotMins * 60) !== 0 || start <= this.clock || start > this.clock + BOOK_AHEAD) fail("BadTime");
  }

  private checkTable(r: Restaurant, start: number, mins: number, party: number, table: number, self: number) {
    if (table < 0 || table >= r.tables.length || r.tables[table] < party) fail("BadTable");
    const end = start + mins * 60;
    for (const o of this.bookings) {
      if (o.id === self || o.restaurant !== r.id || o.table !== table || !holdsTable(o)) continue;
      if (o.start < end && start < endOf(o)) fail("TableTaken");
    }
  }

  private pull(who: string, amount: bigint) {
    const have = this.cash.get(who) ?? 0n;
    if (have < amount) fail("NoCash");
    this.cash.set(who, have - amount);
  }

  private pay(to: string, amount: bigint) { this.cash.set(to, (this.cash.get(to) ?? 0n) + amount); }

  private at(id: number): Restaurant { return this.list[id] ?? fail("NotFound"); }
  private get(id: number): Booking { return this.bookings[id - 1] ?? fail("NotFound"); }
  private live(id: number): Booking { const b = this.get(id); if (b.state !== "booked") fail("NotBooked"); return b; }
  private owned(id: number, me: string): Restaurant { const r = this.at(id); if (r.owner !== me) fail("NotOwner"); return r; }
  private ownedBooking(id: number, me: string): Booking { const b = this.live(id); if (this.at(b.restaurant).owner !== me) fail("NotOwner"); return b; }
}
