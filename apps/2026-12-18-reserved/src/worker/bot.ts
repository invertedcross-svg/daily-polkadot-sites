// The booking chat's engine: a room for each restaurant this person books at (theirs to text, the
// way they'd text the restaurant on WhatsApp) and one for each restaurant they own. It reads the
// chain on a timer, posts what changed, and answers what people type: "table for 4 sat 8pm",
// "make it 6", "running 15 late", "cancel", "reply 12 see you then". Everything it touches comes in
// through Deps, so logic.test.ts drives it with the in-memory chain and a fake chat.

import type { Backend, Call, Hex } from "../chain/types.ts";
import { ChainError } from "../chain/types.ts";
import {
  MAX_NOTE, ZERO32, canSayLate, depositFor, endOf, isEntry, seatingsOn, staysOf, type Booking, type Restaurant,
} from "../domain/booking.ts";
import { dollars as dollarsOf } from "../domain/money.ts";
import { langOf, parse, parseParty, resolveDay, type Lang } from "../domain/parse.ts";
import { addDays, dayKey, dayLabel, hoursText, local, weekdayOf } from "../domain/schedule.ts";
import {
  bookingTopic, detailsTopic, entryTopic, fromHex, isZero, open, packDetails, seal, sealedSize, threadKey, toHex, unpackDetails, type KeyPair,
} from "../domain/seal.ts";
import { bestTable, openStarts } from "../domain/tables.ts";
import {
  OWNER_HELP, OWNER_HELP_ACTIONS, cancelQuestion, cleanAlt, daySummary, depositLine, emptyMemory, guestHelp, guestPosts, ownerPosts, parseAction, prune,
  partyText, roomName, roomOf, roomSource, t, timeOf, when, type Ask, type Memory, type Option, type Post, type ReadNote, type RoomKind,
} from "./logic.ts";

export type Payload =
  | { tag: "Text"; value: { text: string } }
  | { tag: "Actions"; value: { text: string | undefined; actions: Option[]; layout: "Column" | "Grid" } };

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
  backend(): Promise<Backend>;
  store: KV;
  /** Where the bot keeps what it has said. Keyed by contract, since a new contract numbers bookings from 1 again. */
  memoryKey?: string;
  icon: string;
  /** This person's key for sealed messages (the same one the page uses), or null when there is none. */
  keys(): Promise<KeyPair | null>;
  /** Restaurants opened on this device's page with "Book by chat" (store key "chat-with"). */
  opened(): Promise<number[]>;
  random(n: number): Uint8Array;
  /** Whether a signature can be asked for from here; when not, the restaurant's page is opened instead. */
  canSign?(): boolean;
  openPage(restaurant: number): Promise<void>;
  notify?(n: { text: string; at: number | null; restaurant: number }): Promise<void>;
}

export const MAX_ROOMS = 12;
const okId = (x: unknown): x is number => typeof x === "number" && Number.isInteger(x) && x >= 0 && x < 1e9;

export class Bot {
  mem: Memory = emptyMemory();
  /** How many restaurants this person books at or owns, for the status room. */
  seen = 0;
  private saving: Promise<void> = Promise.resolve();
  private busy = new Set<string>();
  private cache = new Map<number, { r: Restaurant; at: number }>();

  constructor(private d: Deps) {}

  async start() {
    const saved = await this.d.store.get<Memory>(this.d.memoryKey ?? "chat-memory");
    if (saved && typeof saved === "object" && saved.said && saved.rooms) this.mem = { ...emptyMemory(), ...saved };
  }

  private save() {
    const snap = JSON.parse(JSON.stringify(this.mem)) as Memory;
    this.saving = this.saving.then(() => this.d.store.set(this.d.memoryKey ?? "chat-memory", snap)).catch(() => undefined);
    return this.saving;
  }

  private async restaurant(b: Backend, id: number, fresh = false): Promise<Restaurant> {
    const c = this.cache.get(id);
    if (c && !fresh && b.now() - c.at < 60) return c.r;
    const r = await b.restaurant(id);
    this.cache.set(id, { r, at: b.now() });
    return r;
  }

  async room(kind: RoomKind, r: Restaurant): Promise<string> {
    const src = roomSource(kind, r.id);
    const known = this.mem.rooms[src];
    if (known) return known;
    const got = await this.d.chat.registerRoom({ roomIdSource: src, name: roomName(r, kind), icon: this.d.icon, config: { productSource: false, reactionDetails: false, reportSeen: false } });
    this.mem.rooms[src] = got.roomId;
    await this.save();
    return got.roomId;
  }

  async post(roomId: string, p: Pick<Post, "text" | "alt" | "actions">) {
    const payload: Payload = p.actions.length
      ? { tag: "Actions", value: { text: p.text, actions: p.actions, layout: "Column" } }
      : { tag: "Text", value: { text: p.text } };
    await this.d.chat.sendMessage(roomId, payload, { alt: cleanAlt(p.alt) });
  }

  private say(roomId: string, text: string) {
    return this.post(roomId, { text, alt: text, actions: [] });
  }

  private langOf(roomId: string): Lang {
    const src = this.srcOf(roomId);
    return (src && this.mem.lang[src]) || "en";
  }

  private srcOf(roomId: string) {
    return Object.entries(this.mem.rooms).find(([, r]) => r === roomId)?.[0] ?? null;
  }

  // ------------------------------------------------------------ reading sealed things

  /** A note's text: the guest opens it against the restaurant's key, the restaurant against the guest's. */
  private readNote(keys: KeyPair | null, theirKey: string, id: number, body: string): string | null {
    if (!keys || isZero(theirKey)) return null;
    try { return open(threadKey(keys.secret, fromHex(theirKey), bookingTopic(id)), fromHex(body)); } catch { return null; }
  }

  private async notesOf(b: Backend, k: Booking, keys: KeyPair | null, theirKey: string): Promise<ReadNote[]> {
    const list = await b.notes(k.id).catch(() => []);
    return list.map((n) => ({ fromRestaurant: n.fromRestaurant, at: n.at, text: this.readNote(keys, theirKey, k.id, n.body) }));
  }

  /** What the guest wrote with a booking (name, request), as the restaurant reads it. */
  private details(r: Restaurant, k: Booking, keys: KeyPair | null) {
    if (!keys || isZero(k.details)) return null;
    try {
      const key = isEntry(k) ? threadKey(keys.secret, keys.public, entryTopic(r.id)) : isZero(k.guestKey) ? null : threadKey(keys.secret, fromHex(k.guestKey), detailsTopic(r.id));
      return key ? unpackDetails(open(key, fromHex(k.details))) : null;
    } catch { return null; }
  }

  // ------------------------------------------------------------ the look on a timer

  async tick() {
    const b = await this.d.backend();
    const me = b.me();
    if (!me) { this.seen = 0; return; }
    const now = b.now();
    const keys = await this.d.keys().catch(() => null);
    const mine = await b.myBookings(me).catch(() => [] as Booking[]);
    const owned = await b.myRestaurants(me).catch(() => [] as Restaurant[]);
    const opened = (await this.d.opened().catch(() => [] as number[])).filter(okId);
    const guestAt = [...new Set([...[...mine].sort((x, y) => y.bookedAt - x.bookedAt).map((k) => k.restaurant), ...opened.reverse()])].slice(0, MAX_ROOMS);
    for (const r of owned.slice(0, MAX_ROOMS)) await this.ownerTick(b, r, keys, now);
    for (const id of guestAt) {
      try { await this.guestTick(b, id, mine.filter((k) => k.restaurant === id), keys, now, opened.includes(id)); } catch (e) {
        if (e instanceof ChainError && e.code === "NotFound") continue;
        throw e;
      }
    }
    this.seen = new Set([...guestAt, ...owned.map((r) => r.id)]).size;
    this.mem = prune(this.mem, now);
    await this.save();
  }

  private async send(kind: RoomKind, r: Restaurant, posts: Post[], quiet: string[], now: number) {
    for (const p of posts) {
      const roomId = await this.room(kind, r);
      await this.post(roomId, p);
      for (const k of p.keys) this.mem.said[k] = now;
      await this.save();
      if (p.notify && this.d.notify) void this.d.notify({ ...p.notify, restaurant: r.id }).catch(() => undefined);
    }
    for (const k of quiet) this.mem.said[k] ??= now;
    return posts.length;
  }

  private async guestTick(b: Backend, id: number, mine: Booking[], keys: KeyPair | null, now: number, opened: boolean): Promise<number> {
    const r = await this.restaurant(b, id);
    const src = roomSource("guest", id);
    const lang = this.mem.lang[src] ?? "en";
    const hello = `g:hello:${id}`;
    if (opened && !(hello in this.mem.said) && !mine.length) {
      await this.send("guest", r, [{ room: "guest", text: guestHelp(r, lang), alt: `Book at ${r.name}`, actions: [], keys: [hello] }], [], now);
    }
    const notes = new Map<number, ReadNote[]>();
    for (const k of mine) if (k.start > now - 2 * 86_400 && k.state === "booked") notes.set(k.id, await this.notesOf(b, k, keys, r.sealKey));
    const { posts, quiet } = guestPosts(this.mem, r, mine, notes, now, lang);
    this.mem.said[hello] ??= now;
    return this.send("guest", r, posts, quiet, now);
  }

  private async ownerTick(b: Backend, r: Restaurant, keys: KeyPair | null, now: number): Promise<number> {
    this.cache.set(r.id, { r, at: now });
    const list = await b.restaurantBookings(r.id, 40);
    const names = new Map<number, string>();
    const extra = new Map<number, string>();
    const notes = new Map<number, ReadNote[]>();
    for (const k of list) {
      const d = this.details(r, k, keys);
      if (d?.name) names.set(k.id, d.name);
      if (d?.note) extra.set(k.id, d.note);
      if (!isEntry(k) && k.state === "booked" && k.start > now - 86_400 && k.start < now + 14 * 86_400) notes.set(k.id, await this.notesOf(b, k, keys, k.guestKey));
    }
    const hello = `o:hello:${r.id}`;
    const pre: Post[] = hello in this.mem.said ? [] : [{ room: "owner", text: `This is your bookings chat for ${r.name}. ${OWNER_HELP}`, alt: `Bookings at ${r.name}`, actions: OWNER_HELP_ACTIONS, keys: [hello] }];
    const { posts, quiet } = ownerPosts(this.mem, r, list, notes, names, extra, now);
    return this.send("owner", r, [...pre, ...posts], quiet, now);
  }

  /** After acting: post what changed in that room. */
  private async refresh(b: Backend, kind: RoomKind, id: number): Promise<number> {
    const me = b.me();
    if (!me) return 0;
    const now = b.now();
    const keys = await this.d.keys().catch(() => null);
    if (kind === "owner") return this.ownerTick(b, await this.restaurant(b, id, true), keys, now);
    const mine = (await b.myBookings(me).catch(() => [] as Booking[])).filter((k) => k.restaurant === id);
    return this.guestTick(b, id, mine, keys, now, false);
  }

  // ------------------------------------------------------------ what people type and tap

  async onAction(a: Received): Promise<void> {
    const src = this.srcOf(a.roomId);
    const where = src ? roomOf(src) : null;
    if (!src || !where) return;
    let b: Backend, r: Restaurant;
    try {
      b = await this.d.backend();
      r = await this.restaurant(b, where.restaurant);
    } catch { return this.say(a.roomId, "I can't reach Paseo just now. Try again in a minute."); }
    if (a.payload.tag === "MessagePosted") {
      const text = a.payload.value.value?.text ?? "";
      if (where.kind === "guest" && text.trim().split(/\s+/).length >= 2) {
        this.mem.lang[src] = langOf(text);
        await this.save();
      }
      return where.kind === "guest" ? this.guestText(a.roomId, b, r, text) : this.ownerText(a.roomId, b, r, text);
    }
    if (a.payload.tag !== "ActionTriggered") return;
    const p = parseAction(a.payload.value.actionId);
    if (!p) return;
    const lang = this.langOf(a.roomId);
    const me = b.me();
    const now = b.now();
    if (p.kind === "no") {
      if (this.mem.reply?.[src]) { delete this.mem.reply[src]; await this.save(); }
      return this.say(a.roomId, t(lang, "OK, nothing changed.", "Vale, no cambia nada."));
    }
    if (p.kind === "page") { await this.say(a.roomId, `Opening ${r.name}.`); return this.d.openPage(r.id); }
    if (!me) return this.say(a.roomId, t(lang, "Open Reserved once and sign in, then try again.", "Abre Reserved una vez e inicia sesión, y vuelve a intentarlo."));
    if (p.kind === "today") {
      if (where.kind !== "owner" || r.owner !== me) return;
      return this.ownerText(a.roomId, b, r, "today");
    }
    if (p.kind === "book") {
      if (p.restaurant !== r.id) return;
      return this.book(a.roomId, b, r, p.start, p.party);
    }
    const k = await b.booking(p.id).catch(() => null);
    if (!k || k.restaurant !== r.id) return this.say(a.roomId, t(lang, "I can't find that booking any more.", "No encuentro esa reserva."));
    const gone = t(lang, "That booking is already closed.", "Esa reserva ya está cerrada.");
    if (where.kind === "guest") {
      if (k.guest !== me) return;
      if (p.kind === "cancel") return k.state === "booked" ? this.post(a.roomId, cancelQuestion(r, k, now, lang)) : this.say(a.roomId, gone);
      if (p.kind === "cancelok") return k.state === "booked" ? this.run(a.roomId, b, "guest", r.id, { fn: "cancel", id: k.id }) : this.say(a.roomId, gone);
      if (p.kind === "coming") return k.state === "booked" ? this.run(a.roomId, b, "guest", r.id, { fn: "coming", id: k.id }, t(lang, `Thanks, ${r.name} knows you're coming.`, `Gracias, ${r.name} sabe que vienes.`)) : this.say(a.roomId, gone);
      if (p.kind === "claim") return this.run(a.roomId, b, "guest", r.id, { fn: "claim", id: k.id });
      if (p.kind === "late") return this.late(a.roomId, b, r, k, p.mins, lang);
      if (p.kind === "change") return this.change(a.roomId, b, r, k, p.start, p.party, lang);
      return;
    }
    if (r.owner !== me) return;
    if (p.kind === "msg") {
      if (k.state !== "booked") return this.say(a.roomId, gone);
      if (isEntry(k)) return this.say(a.roomId, `#${k.id} is one you added yourself, so the guest isn't on Reserved. Call them on the number you saved.`);
      const keys = await this.d.keys().catch(() => null);
      const name = this.details(r, k, keys)?.name || "the guest";
      (this.mem.reply ??= {})[src] = { id: k.id, at: now };
      await this.save();
      return this.post(a.roomId, { text: `Write your message to ${name} (#${k.id}) and I'll send it.`, alt: `Message to ${name}`, actions: [{ actionId: "no", title: "Never mind" }] });
    }
    if (p.kind === "arrived") return k.state === "booked" ? this.run(a.roomId, b, "owner", r.id, { fn: "arrived", id: k.id }, `#${k.id} marked as seated.`) : this.say(a.roomId, gone);
    if (p.kind === "noshow") {
      if (k.state !== "booked") return this.say(a.roomId, gone);
      if (now < k.start + 15 * 60 + k.late * 60) return this.say(a.roomId, `Too early: you can mark #${k.id} as a no-show from ${timeOf(k.start + 15 * 60 + k.late * 60, r.timeZone)}.`);
      return this.run(a.roomId, b, "owner", r.id, { fn: "noShow", id: k.id }, `#${k.id} marked as a no-show.${k.deposit > 0n ? " The deposit is yours to withdraw on the page." : ""}`);
    }
    if (p.kind === "rcancel") {
      if (k.state !== "booked") return this.say(a.roomId, gone);
      const text = `Cancel #${k.id}, ${when(k.start, r.timeZone, now)} for ${k.party}?${isEntry(k) ? "" : " The guest gets a message here, and any deposit back."}`;
      return this.post(a.roomId, { text, alt: text, actions: [{ actionId: `rcancelok:${k.id}`, title: "Yes, cancel it" }, { actionId: "no", title: "Keep it" }] });
    }
    if (p.kind === "rcancelok") return k.state === "booked" ? this.run(a.roomId, b, "owner", r.id, { fn: "restaurantCancel", id: k.id }, `#${k.id} cancelled.`) : this.say(a.roomId, gone);
  }

  /** The next booking here that's still ahead (or under way): what "make it 6" and "cancel" are about. */
  private nextBooking(list: Booking[], now: number) {
    return list.filter((k) => k.state === "booked" && now < endOf(k)).sort((x, y) => x.start - y.start)[0] ?? null;
  }

  private async guestText(roomId: string, b: Backend, r: Restaurant, text: string) {
    const src = roomSource("guest", r.id);
    const me = b.me();
    const lang = this.langOf(roomId);
    const now = b.now();
    const ask = this.mem.ask[src];
    const intent = parse(text);
    // Answers to the question just asked.
    if (ask?.need === "name" && intent.kind !== "cancel" && intent.kind !== "help" && text.trim().length >= 2 && text.trim().length <= 60) {
      await this.d.store.set("guest-name", text.trim()).catch(() => undefined);
      return this.continueBooking(roomId, b, r, { ...ask, need: null });
    }
    if (ask?.need === "party") {
      const n = /^\s*\d{1,2}\s*$/.test(text) ? Number(text) : parseParty(text);
      if (n) return this.continueBooking(roomId, b, r, { ...ask, party: n, need: null });
    }
    if (!me) return this.say(roomId, t(lang, "Open Reserved once and sign in, then write here again.", "Abre Reserved una vez e inicia sesión, y vuelve a escribir aquí."));
    const mine = (await b.myBookings(me).catch(() => [] as Booking[])).filter((k) => k.restaurant === r.id);
    const next = this.nextBooking(mine, now);
    const tz = r.timeZone;
    switch (intent.kind) {
      case "help": return this.say(roomId, guestHelp(r, lang));
      case "list": {
        const live = mine.filter((k) => k.state === "booked" && now < endOf(k)).sort((x, y) => x.start - y.start);
        if (!live.length) return this.say(roomId, t(lang, `You have no upcoming bookings at ${r.name}. Write a day, a time and how many of you to book.`, `No tienes reservas próximas en ${r.name}. Escribe el día, la hora y cuántos sois para reservar.`));
        return this.say(roomId, live.map((k) => `${when(k.start, tz, now, lang)}, ${t(lang, `table for ${k.party}`, `mesa para ${k.party}`)}`).join("\n"));
      }
      case "book": {
        const today = dayKey(now, tz);
        const day = intent.day ? resolveDay(intent.day, today, weekdayOf(today)) : null;
        const merged: Ask = { restaurant: r.id, party: intent.party ?? ask?.party ?? null, day: day ?? (intent.minute === null ? ask?.day ?? null : null), minute: intent.minute ?? ask?.minute ?? null, need: null, at: now };
        return this.continueBooking(roomId, b, r, merged);
      }
      case "party":
        if (!next) return this.continueBooking(roomId, b, r, { restaurant: r.id, party: intent.party, day: ask?.day ?? null, minute: ask?.minute ?? null, need: null, at: now });
        return this.offerChange(roomId, b, r, next, next.start, intent.party, lang);
      case "time": {
        if (!next) return this.continueBooking(roomId, b, r, { restaurant: r.id, party: ask?.party ?? null, day: null, minute: intent.minute, need: null, at: now });
        const key = intent.day ? resolveDay(intent.day, dayKey(now, tz), weekdayOf(dayKey(now, tz))) : dayKey(next.start, tz);
        const start = seatingsOn(r, key).find((s) => local(s, tz).minute === intent.minute);
        if (!start) return this.say(roomId, t(lang, `${r.name} doesn't take bookings at that time on ${dayLabel(key)}. Their hours: ${hoursText(r.week)}.`, `${r.name} no reserva a esa hora el ${dayLabel(key)}. Horario: ${hoursText(r.week, false)}.`));
        return this.offerChange(roomId, b, r, next, start, next.party, lang);
      }
      case "late":
        if (!next) return this.say(roomId, t(lang, `You have no booking at ${r.name} to be late for.`, `No tienes ninguna reserva en ${r.name}.`));
        return this.late(roomId, b, r, next, intent.mins, lang);
      case "cancel":
        if (ask && !next) { delete this.mem.ask[src]; await this.save(); return this.say(roomId, t(lang, "OK, I won't book anything.", "Vale, no reservo nada.")); }
        if (!next) return this.say(roomId, t(lang, `You have no upcoming booking at ${r.name}.`, `No tienes reservas próximas en ${r.name}.`));
        return this.post(roomId, cancelQuestion(r, next, now, lang));
      case "coming":
        if (!next) return this.say(roomId, guestHelp(r, lang));
        if (next.coming) return this.say(roomId, t(lang, `${r.name} already knows you're coming.`, `${r.name} ya sabe que vienes.`));
        return this.run(roomId, b, "guest", r.id, { fn: "coming", id: next.id }, t(lang, `Thanks, ${r.name} knows you're coming.`, `Gracias, ${r.name} sabe que vienes.`));
      case "pick":
        return this.say(roomId, t(lang, "I don't have a list open just now. Write what you need, like \"table for 2 tomorrow 8pm\".", "Ahora no hay ninguna lista abierta. Escribe lo que necesitas, por ejemplo \"mesa para 2 mañana a las 8\"."));
      default: {
        const text2 = intent.kind === "message" ? intent.text : text.trim();
        const target = next ?? mine.filter((k) => k.state !== "booked" && now - k.start < 86_400).sort((x, y) => y.start - x.start)[0] ?? null;
        if (!target) return this.say(roomId, t(lang, `To message ${r.name}, book a table first. ${guestHelp(r, lang)}`, `Para escribir a ${r.name}, primero reserva. ${guestHelp(r, lang)}`));
        return this.note(roomId, b, "guest", r, target, text2, r.sealKey, lang);
      }
    }
  }

  private async continueBooking(roomId: string, b: Backend, r: Restaurant, ask: Ask): Promise<void> {
    const src = roomSource("guest", r.id);
    const lang = this.langOf(roomId);
    const now = b.now();
    const tz = r.timeZone;
    const keep = async (a: Ask | null) => { if (a) this.mem.ask[src] = { ...a, at: now }; else delete this.mem.ask[src]; await this.save(); };
    if (r.rules.paused) { await keep(null); return this.say(roomId, t(lang, `${r.name} isn't taking online bookings right now. Call them for a table.`, `${r.name} no acepta reservas online ahora mismo. Llámales para pedir mesa.`)); }
    if (ask.party === null) { await keep({ ...ask, need: "party" }); return this.say(roomId, t(lang, "How many people?", "¿Cuántas personas?")); }
    if (ask.party < 1 || ask.party > r.rules.maxParty) {
      await keep(null);
      return this.say(roomId, t(lang, `${r.name} takes online bookings for up to ${r.rules.maxParty}. For a bigger group, call them.`, `${r.name} acepta reservas online de hasta ${r.rules.maxParty}. Para grupos más grandes, llámales.`));
    }
    const name = await this.d.store.get<string>("guest-name").catch(() => null);
    if (!name) { await keep({ ...ask, need: "name" }); return this.say(roomId, t(lang, "What name should the table be under?", "¿A nombre de quién?")); }
    // Which day: the one asked for, else today if the time is still ahead, else the next day with times.
    const today = dayKey(now, tz);
    let day = ask.day;
    if (!day) {
      for (let i = 0; i < 8 && !day; i++) {
        const key = addDays(today, i);
        const s = seatingsOn(r, key).filter((x) => x > now && (ask.minute === null || local(x, tz).minute >= ask.minute - 60));
        if (s.length) day = key;
      }
    }
    if (!day) { await keep(null); return this.say(roomId, t(lang, `${r.name} has no times open this week. Their hours: ${hoursText(r.week)}.`, `${r.name} no tiene horas libres esta semana.`)); }
    const seatings = seatingsOn(r, day).filter((s) => s > now);
    if (!seatings.length) { await keep({ ...ask, day: null }); return this.say(roomId, t(lang, `${r.name} isn't open for bookings on ${dayLabel(day)}. Their hours: ${hoursText(r.week)}.`, `${r.name} no abre para reservas el ${dayLabel(day)}. Horario: ${hoursText(r.week, false)}.`)); }
    const held = staysOf(await b.plan(r.id, seatings[0] - 6 * 3600, seatings[seatings.length - 1] - seatings[0] + 12 * 3600));
    const free = openStarts(r.tables, held, seatings, ask.party, r.rules.tableMins);
    await keep({ ...ask, day });
    const party = ask.party;
    const dayWords = when(seatings[0], tz, now, lang).replace(/ (at|a las) .*$/, "");
    if (!free.length) return this.say(roomId, t(lang, `No table for ${party} is free ${dayWords}. Try another day or time.`, `No queda mesa para ${party} ${dayWords}. Prueba otro día u hora.`));
    const target = ask.minute ?? 19 * 60 + 30;
    const near = [...free].sort((x, y) => Math.abs(local(x, tz).minute - target) - Math.abs(local(y, tz).minute - target) || x - y).slice(0, 4).sort((x, y) => x - y);
    const exact = ask.minute !== null && free.find((s) => local(s, tz).minute === ask.minute);
    const head = exact
      ? t(lang, `${timeOf(exact, tz)} ${dayWords} is free for ${party}.`, `${timeOf(exact, tz, "es")} ${dayWords} hay mesa para ${party}.`)
      : ask.minute !== null
        ? t(lang, `Nothing for ${party} at that time ${dayWords}. The closest free times:`, `No hay mesa para ${party} a esa hora ${dayWords}. Las horas libres más cercanas:`)
        : t(lang, `Free times for ${party} ${dayWords}:`, `Horas libres para ${party} ${dayWords}:`);
    // The time asked for comes first, so "1" or "yes" takes it; the others follow in order.
    const times = exact ? [exact, ...near.filter((s) => s !== exact).slice(0, 3)] : near;
    const actions = times.map((s) => ({ actionId: `book:${r.id}:${s}:${party}`, title: t(lang, `Book ${timeOf(s, tz)}`, `Reservar ${timeOf(s, tz, "es")}`) }));
    const text = [head, depositLine(r, party, lang)].filter(Boolean).join("\n\n");
    return this.post(roomId, { text, alt: text, actions });
  }

  private async book(roomId: string, b: Backend, r: Restaurant, start: number, party: number) {
    const lang = this.langOf(roomId);
    const now = b.now();
    if (start <= now) return this.say(roomId, t(lang, "That time has passed. Write another time.", "Esa hora ya pasó. Escribe otra."));
    const held = staysOf(await b.plan(r.id, start - 6 * 3600, 12 * 3600));
    const table = bestTable(r.tables, held, { start, mins: r.rules.tableMins, party });
    if (table === null) return this.say(roomId, t(lang, `Someone just took the last table for ${party} at ${timeOf(start, r.timeZone)}. Write another time.`, `Alguien acaba de coger la última mesa para ${party} a las ${timeOf(start, r.timeZone, "es")}. Escribe otra hora.`));
    const keys = await this.d.keys().catch(() => null);
    const name = (await this.d.store.get<string>("guest-name").catch(() => null)) ?? "";
    let details: Hex = "0x";
    if (keys && !isZero(r.sealKey) && name) details = toHex(seal(threadKey(keys.secret, fromHex(r.sealKey), detailsTopic(r.id)), packDetails({ name }), this.d.random(24))) as Hex;
    delete this.mem.ask[roomSource("guest", r.id)];
    await this.save();
    return this.run(roomId, b, "guest", r.id, { fn: "book", restaurant: r.id, start, party, table, guestKey: (keys ? toHex(keys.public) : ZERO32) as Hex, details, deposit: depositFor(r.rules, party) });
  }

  private async offerChange(roomId: string, b: Backend, r: Restaurant, k: Booking, start: number, party: number, lang: Lang) {
    const now = b.now();
    if (start === k.start && party === k.party) return this.say(roomId, t(lang, "That's what you already have.", "Eso es lo que ya tienes."));
    if (party > r.rules.maxParty) return this.say(roomId, t(lang, `${r.name} takes online bookings for up to ${r.rules.maxParty}. For a bigger group, call them.`, `${r.name} acepta reservas online de hasta ${r.rules.maxParty}. Para grupos más grandes, llámales.`));
    const extra = depositFor(r.rules, party) > k.deposit ? depositFor(r.rules, party) - k.deposit : 0n;
    const text = t(lang,
      `Change your booking to ${when(start, r.timeZone, now)}, ${partyText(party, "en")}?${extra > 0n ? ` That adds ${dollarsOf(extra)} to your deposit.` : ""}`,
      `¿Cambiar tu reserva a ${when(start, r.timeZone, now, "es")}, mesa para ${party}?${extra > 0n ? ` Eso suma ${dollarsOf(extra)} a tu depósito.` : ""}`);
    return this.post(roomId, { text, alt: text, actions: [{ actionId: `change:${k.id}:${start}:${party}`, title: t(lang, "Yes, change it", "Sí, cambiarla") }, { actionId: "no", title: t(lang, "Keep it as it is", "Dejarla como está") }] });
  }

  private async change(roomId: string, b: Backend, r: Restaurant, k: Booking, start: number, party: number, lang: Lang) {
    if (k.state !== "booked") return this.say(roomId, t(lang, "That booking is already closed.", "Esa reserva ya está cerrada."));
    const held = staysOf(await b.plan(r.id, start - 6 * 3600, 12 * 3600), k.id);
    const want = { start, mins: r.rules.tableMins, party };
    const stays = r.tables[k.table] >= party && !held.some((s) => s.table === k.table && s.start < start + want.mins * 60 && start < s.end);
    const table = stays ? k.table : bestTable(r.tables, held, want);
    if (table === null) return this.say(roomId, t(lang, `No table for ${party} is free at ${timeOf(start, r.timeZone)}. Your booking stays as it was.`, `No hay mesa para ${party} a las ${timeOf(start, r.timeZone, "es")}. Tu reserva sigue igual.`));
    const need = depositFor(r.rules, party);
    return this.run(roomId, b, "guest", r.id, { fn: "change", id: k.id, start, party, table, extra: need > k.deposit ? need - k.deposit : 0n });
  }

  private async late(roomId: string, b: Backend, r: Restaurant, k: Booking, mins: number, lang: Lang) {
    const now = b.now();
    if (!canSayLate(k, now)) {
      return this.say(roomId, now < k.start - 3 * 3600
        ? t(lang, `You can tell ${r.name} you're running late from 3 hours before (${timeOf(k.start - 3 * 3600, r.timeZone)}).`, `Puedes avisar de que llegas tarde desde 3 horas antes (${timeOf(k.start - 3 * 3600, r.timeZone, "es")}).`)
        : t(lang, `It's too late to change that now. Write to ${r.name} here instead.`, `Ya es tarde para eso. Escribe a ${r.name} aquí.`));
    }
    return this.run(roomId, b, "guest", r.id, { fn: "late", id: k.id, mins },
      t(lang, `${r.name} knows you're running ${mins} minutes late. They'll hold your table until ${timeOf(k.start + 15 * 60 + mins * 60, r.timeZone)}.`, `${r.name} sabe que llegas ${mins} minutos tarde. Te guardan la mesa hasta las ${timeOf(k.start + 15 * 60 + mins * 60, r.timeZone, "es")}.`));
  }

  private async note(roomId: string, b: Backend, kind: RoomKind, r: Restaurant, k: Booking, text: string, theirKey: string, lang: Lang) {
    const keys = await this.d.keys().catch(() => null);
    const name = kind === "guest" ? r.name : "the guest";
    if (!keys || isZero(theirKey)) {
      return this.say(roomId, kind === "guest"
        ? t(lang, `${r.name} hasn't turned on messages yet. Call them for anything that can't wait.`, `${r.name} aún no tiene mensajes activados. Llámales si es urgente.`)
        : "This guest booked without a message key, so they can't get messages here. Call them on the number they left.");
    }
    if (kind === "guest" && k.guestKey.toLowerCase() !== toHex(keys.public)) {
      return this.say(roomId, t(lang, "That booking was made on another device, so messages for it can only be sent from there.", "Esa reserva se hizo en otro dispositivo, así que los mensajes solo se pueden enviar desde allí."));
    }
    let body = text.trim().slice(0, 500);
    while (sealedSize(body) > MAX_NOTE) body = body.slice(0, -10);
    const sealed = toHex(seal(threadKey(keys.secret, fromHex(theirKey), bookingTopic(k.id)), body, this.d.random(24))) as Hex;
    return this.run(roomId, b, kind, r.id, { fn: "note", id: k.id, fromRestaurant: kind === "owner", body: sealed }, t(lang, `Sent to ${name}.`, `Enviado a ${name}.`));
  }

  private async ownerText(roomId: string, b: Backend, r: Restaurant, text: string): Promise<void> {
    const me = b.me();
    if (!me || r.owner !== me) return this.say(roomId, "Only the restaurant's own account can use this room.");
    const intent = parse(text, true);
    const now = b.now();
    const src = roomSource("owner", r.id);
    const pending = this.mem.reply?.[src];
    if (pending && this.mem.reply) {
      delete this.mem.reply[src];
      await this.save();
      const command = intent.kind === "today" || intent.kind === "arrived" || intent.kind === "no-show" || intent.kind === "restaurant-cancel" || intent.kind === "reply";
      if (!command && now - pending.at < 1800) {
        if (/^\s*(never ?mind|stop|no)\s*[.!]?\s*$/i.test(text)) return this.say(roomId, "OK, nothing sent.");
        const k = await b.booking(pending.id).catch(() => null);
        if (!k || k.restaurant !== r.id || k.state !== "booked") return this.say(roomId, "That booking is already closed, so nothing was sent.");
        return this.note(roomId, b, "owner", r, k, text.trim(), k.guestKey, "en");
      }
    }
    if (intent.kind === "today") {
      const keys = await this.d.keys().catch(() => null);
      const list = await b.restaurantBookings(r.id, 40);
      const names = new Map<number, string>();
      for (const k of list) { const d = this.details(r, k, keys); if (d?.name) names.set(k.id, d.name); }
      return this.say(roomId, daySummary(r, list, names, now));
    }
    if (intent.kind === "arrived" || intent.kind === "no-show" || intent.kind === "restaurant-cancel" || intent.kind === "reply") {
      const k = await b.booking(intent.id).catch(() => null);
      if (!k || k.restaurant !== r.id) return this.say(roomId, `There's no booking #${intent.id} at ${r.name}.`);
      const tap = (actionId: string): Promise<void> => this.onAction({ roomId, payload: { tag: "ActionTriggered", value: { messageId: "", actionId } } });
      if (intent.kind === "arrived") return tap(`arrived:${k.id}`);
      if (intent.kind === "no-show") return tap(`noshow:${k.id}`);
      if (intent.kind === "restaurant-cancel") return tap(`rcancel:${k.id}`);
      if (isEntry(k)) return this.say(roomId, `#${k.id} is one you added yourself, so the guest isn't on Reserved. Call them on the number you saved.`);
      return this.note(roomId, b, "owner", r, k, intent.text, k.guestKey, "en");
    }
    return this.post(roomId, { text: OWNER_HELP, alt: OWNER_HELP.slice(0, 80), actions: OWNER_HELP_ACTIONS });
  }

  private async run(roomId: string, b: Backend, kind: RoomKind, restaurant: number, call: Call, extra?: string) {
    const lang = this.langOf(roomId);
    const busyKey = JSON.stringify(call, (_k, v) => (typeof v === "bigint" ? v.toString() : v));
    if (this.busy.has(busyKey)) return;
    if (this.d.canSign && !this.d.canSign()) {
      await this.say(roomId, t(lang, "I can't ask for your approval from here yet, so I'm opening Reserved. Do it there and I'll post here when it's done.", "Desde aquí aún no puedo pedir tu aprobación, así que abro Reserved. Hazlo allí y te aviso aquí."));
      await this.d.openPage(restaurant);
      return;
    }
    this.busy.add(busyKey);
    try {
      const prepared = await b.prepare(call);
      await this.say(roomId, t(lang, "Approve it in the Polkadot app.", "Apruébalo en la app de Polkadot."));
      await b.send(prepared);
      const n = await this.refresh(b, kind, restaurant);
      if (extra) await this.say(roomId, extra);
      else if (!n) await this.say(roomId, t(lang, "Done.", "Hecho."));
    } catch (e) {
      const why = e instanceof ChainError ? e.message : t(lang, "Something went wrong, so nothing changed.", "Algo salió mal, así que no cambió nada.");
      const sent = e instanceof ChainError && !e.nothingSent ? "" : /nothing (was sent|changed)|no cambi\u00f3/i.test(why) ? "" : t(lang, " Nothing was sent.", " No se envió nada.");
      await this.say(roomId, `${why}${sent}`);
    } finally {
      this.busy.delete(busyKey);
    }
  }
}
