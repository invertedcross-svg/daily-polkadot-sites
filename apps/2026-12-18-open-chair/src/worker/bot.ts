// The product chat's engine: a room for each chair this person runs (the barber's) and each chair
// they book at or wait for (theirs), a post whenever something changes what they should do, numbered
// options that sign in the Polkadot app, and an answer to anything typed. Everything it touches
// comes in through Deps, so logic.test.ts drives it with the demo chain and a fake chat.

import type { Backend, Call, ChairView } from "../chain/types.ts";
import { ChainError } from "../chain/types.ts";
import { CHECK_IN_EARLY, barberActions, clientActions, myTurn, phase, type Booking, type Chair } from "../domain/chair.ts";
import { dollars } from "../domain/money.ts";
import type { Names } from "../domain/names.ts";
import { clock } from "../domain/schedule.ts";
import {
  answer, barberName, confirmBarberCancel, confirmLateCancel, confirmWasnt, emptyMemory, freeSlots, parseAction, postsFor, prune,
  roomName, roomOf, roomSource, viewWindow, when, type Memory, type Post, type RoomKind,
} from "./logic.ts";

export type Payload =
  | { tag: "Text"; value: { text: string } }
  | { tag: "Actions"; value: { text: string | undefined; actions: { actionId: string; title: string }[]; layout: "Column" | "Grid" } };

export interface ChatLike {
  registerRoom(req: { roomIdSource: string; name: string; icon: string; config: { productSource: boolean; reactionDetails: boolean; reportSeen: boolean } }): Promise<{ roomId: string }>;
  sendMessage(roomId: string, payload: Payload, options?: { alt?: string }): Promise<{ messageId: string }>;
}

export interface Received {
  roomId: string;
  payload: { tag: "MessagePosted"; value: { tag: string; value?: { text?: string } } } | { tag: "ActionTriggered"; value: { messageId: string; actionId: string } } | { tag: "Command"; value: { command: string; payload: string } };
}

export interface KV { get<T>(k: string): Promise<T | null>; set(k: string, v: unknown): Promise<void> }

export interface Deps {
  chat: ChatLike;
  /** The chair contract (one for every chair). */
  backend(): Promise<Backend>;
  /** Chairs opened on this device's page (store key "chairs"). */
  chairs(): Promise<number[]>;
  store: KV;
  icon: string;
  names?(): Promise<Names> | Names;
  /** Whether a signature can be asked for from here; when not, the chair page is opened instead. */
  canSign?(): boolean;
  openPage(chair: number): Promise<void>;
  notify?(n: { text: string; at: number | null; chair: number }): Promise<void>;
  approveLine?: string;
}

export const MAX_CHAIRS = 12;

export class Bot {
  mem: Memory = emptyMemory();
  /** How many chairs this person is part of, for the status room. */
  seen = 0;
  private saving: Promise<void> = Promise.resolve();
  private busy = new Set<string>();
  private nameCache: Names = {};
  private chairCache = new Map<number, Chair>();

  constructor(private d: Deps) {}

  async start() {
    const saved = await this.d.store.get<Memory>("chat-memory");
    if (saved && typeof saved === "object" && saved.said && saved.rooms) this.mem = { ...emptyMemory(), ...saved };
  }

  private save() {
    const snap = JSON.parse(JSON.stringify(this.mem)) as Memory;
    this.saving = this.saving.then(() => this.d.store.set("chat-memory", snap)).catch(() => undefined);
    return this.saving;
  }

  private async names(): Promise<Names> {
    try { this.nameCache = (await this.d.names?.()) ?? {}; } catch { /* keep the last */ }
    return this.nameCache;
  }

  async room(kind: RoomKind, chair: number, name: string): Promise<string> {
    const src = roomSource(kind, chair);
    const known = this.mem.rooms[src];
    if (known) return known;
    const r = await this.d.chat.registerRoom({ roomIdSource: src, name, icon: this.d.icon, config: { productSource: false, reactionDetails: false, reportSeen: false } });
    this.mem.rooms[src] = r.roomId;
    await this.save();
    return r.roomId;
  }

  async post(roomId: string, p: Post) {
    const payload: Payload = p.actions.length
      ? { tag: "Actions", value: { text: p.text, actions: p.actions, layout: "Column" } }
      : { tag: "Text", value: { text: p.text } };
    await this.d.chat.sendMessage(roomId, payload, { alt: p.alt.slice(0, 80) });
  }

  private say(roomId: string, text: string) {
    return this.d.chat.sendMessage(roomId, { tag: "Text", value: { text } }, { alt: text.slice(0, 80) });
  }

  /** A chair with its window of slots, plus this person's own bookings there the chair's tail may have dropped. */
  private async viewOf(b: Backend, id: number, mine: Booking[]): Promise<ChairView> {
    const now = b.now();
    let c = this.chairCache.get(id);
    if (!c) { c = await b.chair(id); this.chairCache.set(id, c); } // the slot length never changes
    const { from, count } = viewWindow(c, now);
    const v = await b.view(id, from, count);
    for (const k of mine) if (k.chair === id && !v.bookings.has(k.id)) v.bookings.set(k.id, k);
    return v;
  }

  /** Which chairs to look at: the ones this person books at first, then the ones opened here. */
  private async chairList(b: Backend, me: string): Promise<{ ids: number[]; opened: Set<number>; mine: Booking[] }> {
    const okId = (x: unknown): x is number => typeof x === "number" && Number.isInteger(x) && x >= 0 && x < 1e9;
    const stored = (await this.d.chairs().catch(() => [] as number[])).filter(okId);
    const mine = await b.myBookings(me).catch(() => [] as Booking[]);
    const booked = [...mine].sort((x, y) => y.bookedAt - x.bookedAt).map((k) => k.chair);
    const ids = [...new Set([...[...stored].reverse(), ...booked])].slice(0, MAX_CHAIRS);
    return { ids, opened: new Set(stored), mine };
  }

  /** One look at every chair: post what changed since last time. */
  async tick() {
    const b = await this.d.backend();
    const me = b.me();
    if (!me) { this.seen = 0; return; }
    const names = await this.names();
    const { ids, opened, mine } = await this.chairList(b, me);
    let seen = 0;
    for (const id of ids) {
      try {
        if ((await this.chairTick(b, id, me, names, opened.has(id), mine)).involved) seen++;
      } catch (e) {
        if (e instanceof ChainError && e.code === "NotFound") continue; // a chair number that doesn't exist
        throw e;
      }
    }
    this.seen = seen;
    this.mem = prune(this.mem, b.now());
    await this.save();
  }

  /** Posts what's new at one chair: how many posts went out, and whether this person is part of it. */
  private async chairTick(b: Backend, id: number, me: string, names: Names, opened: boolean, mine: Booking[]): Promise<{ posted: number; involved: boolean }> {
    const view = await this.viewOf(b, id, mine);
    const now = b.now();
    const { posts, next } = postsFor(this.mem, view, me, now, names, opened);
    for (const p of posts) {
      if (p.text) {
        const roomId = await this.room(p.room, id, roomName(view.chair));
        await this.post(roomId, p);
      }
      for (const k of p.keys) this.mem.said[k] = now;
      await this.save();
      if (p.notify && this.d.notify) void this.d.notify({ ...p.notify, chair: id }).catch(() => undefined);
    }
    // Everything passed over silently (old events) is remembered too, once every post went out.
    this.mem.said = { ...next.said, ...this.mem.said };
    const m = me.toLowerCase();
    const c = view.chair;
    const involved = c.barber === m || [...view.bookings.values()].some((k) => k.client === m)
      || view.waitlist.some((w) => w.who === m) || [...view.offers.values()].some((o) => o.who.includes(m))
      || (opened && !!this.mem.rooms[roomSource("at", id)]);
    return { posted: posts.filter((p) => p.text).length, involved };
  }

  /** After acting: post what changed at that chair; returns how many posts went out. */
  private async refresh(b: Backend, id: number): Promise<number> {
    const me = b.me();
    if (!me) return 0;
    const names = await this.names();
    const mine = await b.myBookings(me).catch(() => [] as Booking[]);
    return (await this.chairTick(b, id, me, names, false, mine)).posted;
  }

  async onAction(a: Received) {
    const src = Object.entries(this.mem.rooms).find(([, r]) => r === a.roomId)?.[0];
    const where = src ? roomOf(src) : null;
    if (!where) return;
    let b: Backend, view: ChairView;
    try {
      b = await this.d.backend();
      const me0 = b.me();
      view = await this.viewOf(b, where.chair, me0 ? await b.myBookings(me0).catch(() => [] as Booking[]) : []);
    } catch { return this.say(a.roomId, "I can't reach Paseo just now. Try again in a minute."); }
    const me = b.me();
    const names = await this.names();
    const now = b.now();
    const c = view.chair;
    if (a.payload.tag === "MessagePosted") return this.post(a.roomId, answer(view, me, now, where.kind, names));
    if (a.payload.tag !== "ActionTriggered") return;
    const p = parseAction(a.payload.value.actionId);
    if (!p) return;
    if (p.kind === "dismiss") return this.say(a.roomId, "OK, nothing changed.");
    if (p.kind === "status") return this.post(a.roomId, answer(view, me, now, where.kind, names));
    if (p.kind === "page") { await this.say(a.roomId, `Opening ${c.name}.`); return this.d.openPage(c.id); }
    if (!me) return this.post(a.roomId, answer(view, me, now, where.kind, names));
    const m = me.toLowerCase();
    const tz = c.timeZone;
    const stale = (why: string) => {
      const now2 = answer(view, me, now, where.kind, names);
      return this.post(a.roomId, { ...now2, text: `${why} ${now2.text}` });
    };

    if (p.kind === "pass") {
      if (p.chair !== c.id) return;
      const key = `at:c${c.id}:o${p.start}:${p.freedAt}:pass`;
      this.mem.said[key] = now;
      await this.save();
      const o = view.offers.get(p.start);
      const t = o && o.freedAt === p.freedAt ? myTurn(o, m, now) : null;
      return this.say(a.roomId, t ? `OK, I'll let ${when(p.start, tz)} go. It's still yours until ${clock(t.closes, tz)} if you change your mind, then it moves to the next person.` : `OK, I'll let ${when(p.start, tz)} go.`);
    }
    if (p.kind === "take") {
      if (p.chair !== c.id) return;
      const holder = [...view.bookings.values()].find((x) => x.start === p.start && (x.state === "booked" || x.state === "checked-in"));
      if (holder?.client === m) return this.say(a.roomId, `You already have ${when(p.start, tz)}.`);
      const o = view.offers.get(p.start);
      const t = o && o.freedAt === p.freedAt ? myTurn(o, m, now) : null;
      if (holder || !t || now < t.opens) return stale(`${when(p.start, tz)} isn't yours to take any more: your 15 minutes are over, or it was taken.`);
      const w = view.waitlist.find((x) => x.who === m);
      const from = w?.moveFrom ? view.bookings.get(w.moveFrom) : undefined;
      const moving = !!from && from.client === m && from.state === "booked" && from.start > p.start;
      return this.run(a.roomId, b, c.id, { fn: "take", chair: c.id, start: p.start, deposit: moving ? 0n : c.terms.deposit });
    }
    if (p.kind === "book") {
      if (p.chair !== c.id) return;
      if (!freeSlots(view, now, 400).includes(p.start)) return stale(`${when(p.start, tz)} isn't free any more.`);
      return this.run(a.roomId, b, c.id, { fn: "book", chair: c.id, start: p.start, deposit: c.terms.deposit });
    }

    const k = view.bookings.get(p.id);
    if (!k) return this.say(a.roomId, "I can't find that booking any more.");
    if (p.kind === "cancel") {
      if (k.client !== m) return;
      if (!clientActions(k, now).includes("cancel")) return stale(`${when(k.start, tz)} can't be cancelled any more.`);
      const late = phase(k, now) !== "free-cancel";
      if (late && !p.late) return this.post(a.roomId, confirmLateCancel(c, k, me, names));
      return this.run(a.roomId, b, c.id, { fn: "cancel", id: k.id });
    }
    if (p.kind === "checkin") {
      if (k.client !== m) return;
      if (!clientActions(k, now).includes("check-in")) {
        const why = k.state !== "booked" ? "That booking is already settled." : phase(k, now) === "ended" ? "Too late: that slot has ended." : `Check-in opens at ${clock(k.start - CHECK_IN_EARLY, tz)}, 15 minutes before your time.`;
        return stale(why);
      }
      const pay = p.pay && c.terms.price > 0n ? { to: c.barberAccount, amount: c.terms.price } : null;
      const extra = pay ? `You paid ${barberName(c, me, names)} ${dollars(pay.amount)} for the cut.` : undefined;
      return this.run(a.roomId, b, c.id, { fn: "checkIn", id: k.id, pay }, extra);
    }
    if (c.barber !== m) return;
    if (p.kind === "settle") {
      if (!barberActions(k, now).includes("settle")) return stale("That booking is already settled.");
      return this.run(a.roomId, b, c.id, { fn: "settleNoShow", id: k.id });
    }
    if (p.kind === "bcancel") {
      if (!barberActions(k, now).includes("cancel")) return stale("That booking can't be cancelled any more.");
      if (!p.confirmed) return this.post(a.roomId, confirmBarberCancel(c, k, me, names));
      return this.run(a.roomId, b, c.id, { fn: "barberCancel", id: k.id });
    }
    if (p.kind === "wasnt") {
      if (!barberActions(k, now).includes("wasnt-here")) return stale("That check-in can't be marked any more.");
      if (!p.confirmed) return this.post(a.roomId, confirmWasnt(c, k, me, names));
      return this.run(a.roomId, b, c.id, { fn: "wasntHere", id: k.id });
    }
  }

  private async run(roomId: string, b: Backend, chair: number, call: Call, extra?: string) {
    const busyKey = JSON.stringify(call, (_k, v) => (typeof v === "bigint" ? v.toString() : v));
    if (this.busy.has(busyKey)) return;
    if (this.d.canSign && !this.d.canSign()) {
      await this.say(roomId, "I can't sign from here yet. I'm opening the chair page: do it there, and I'll post here when it's done.");
      await this.d.openPage(chair);
      return;
    }
    this.busy.add(busyKey);
    try {
      const prepared = await b.prepare(call);
      await this.say(roomId, this.d.approveLine ?? "Check the Polkadot app to approve it.");
      await b.send(prepared);
      const n = await this.refresh(b, chair);
      if (extra) await this.say(roomId, extra);
      else if (!n) await this.say(roomId, "Done.");
    } catch (e) {
      const why = e instanceof ChainError ? e.message : "Something went wrong, so nothing changed.";
      const sent = e instanceof ChainError && !e.nothingSent ? "" : /nothing (was sent|changed)/i.test(why) ? "" : " Nothing was sent.";
      await this.say(roomId, `${why}${sent}`);
    } finally {
      this.busy.delete(busyKey);
    }
  }
}
