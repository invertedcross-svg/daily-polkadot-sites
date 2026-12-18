// What a chair's rooms in Chats say and offer, worked out from the same ChairView the page reads.
// Pure functions only: bot.ts feeds in what it read from Paseo (or the demo chain) and posts what
// comes out. Nothing here touches the network, the clock or the host.
//
// Two rooms per chair: the barber's ("open-chair/chair-<id>") and each client's own
// ("open-chair/at-<id>"). Rules for both (RECIPE.md section 4c): post each change that alters
// someone's next move once, in plain words; every next step is a numbered option (Android build
// 1100 draws text only); a step that costs someone money or marks them gets a confirm first;
// a typed message always gets a short answer.

import { CHECK_IN_EARLY, DISPUTE_FOR, MAX_HELD, WINDOW, barberActions, cutoffAt, phase, slotEnd, turnAt, type Booking, type Chair } from "../domain/chair.ts";
import type { ChairView } from "../chain/types.ts";
import { dollars } from "../domain/money.ts";
import { TEST_ACCOUNTS, nameOf, type Names } from "../domain/names.ts";
import { addDays, clock, dayKey, dayLabel, decodeWeek, slotsOn } from "../domain/schedule.ts";

export interface Option { actionId: string; title: string }
export type RoomKind = "chair" | "at"; // the barber's room, a client's room
/** A notification to push: at a time (UTC seconds), or right away when at is null. */
export interface Notice { text: string; at: number | null }
export interface Post {
  room: RoomKind;
  chair: number;
  /** Memory keys this post covers (marked once it's sent, so it's never said again). */
  keys: string[];
  /** Empty for a post that only schedules its notification. */
  text: string;
  alt: string;
  actions: Option[];
  notify?: Notice;
}

/** What the worker remembers between restarts. */
export interface Memory {
  rooms: Record<string, string>; // roomIdSource -> roomId
  said: Record<string, number>; // event key -> when it was said (or silently passed over)
}
export const emptyMemory = (): Memory => ({ rooms: {}, said: {} });

/** Events older than this when first seen are passed over silently (no flood on a first run). */
export const RECENT = 3 * 86400;
/** Memory keys are kept this long; every post above is bounded well inside it. */
export const KEEP = 10 * 86400;

export function prune(mem: Memory, now: number): Memory {
  const said: Record<string, number> = {};
  for (const [k, t] of Object.entries(mem.said)) if (typeof t === "number" && t >= now - KEEP) said[k] = t;
  return { rooms: { ...mem.rooms }, said };
}

export const roomSource = (kind: RoomKind, chair: number) => `open-chair/${kind === "chair" ? "chair" : "at"}-${chair}`;
export function roomOf(source: string): { kind: RoomKind; chair: number } | null {
  const m = /^open-chair\/(chair|at)-(\d{1,9})$/.exec(source);
  return m ? { kind: m[1] as RoomKind, chair: Number(m[2]) } : null;
}
export const roomName = (c: Chair) => c.name.trim().slice(0, 60) || `Chair ${c.id}`;

/** The slots the worker reads for a chair: from a day ago, about nine days, at most 200 slots. */
export function viewWindow(c: Chair, now: number): { from: number; count: number } {
  const step = Math.max(1, c.terms.slotMins) * 60;
  const from = Math.floor((now - 86400) / step) * step;
  return { from, count: Math.min(200, Math.ceil((9 * 86400) / step)) };
}

// ---------------------------------------------------------------- words

/** "Fri 18 Dec, 2:00 PM" in the chair's time zone. */
export const when = (ts: number, tz: string) => `${dayLabel(dayKey(ts, tz))}, ${clock(ts, tz)}`;
/** "2:00 PM" when it's today for the chair, otherwise "Fri 18 Dec, 2:00 PM". */
export const whenRel = (ts: number, tz: string, now: number) => (dayKey(ts, tz) === dayKey(now, tz) ? clock(ts, tz) : when(ts, tz));
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const list = (xs: string[]) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);
const ordinal = (n: number) => `${n}${n % 10 === 1 && n % 100 !== 11 ? "st" : n % 10 === 2 && n % 100 !== 12 ? "nd" : n % 10 === 3 && n % 100 !== 13 ? "rd" : "th"}`;

/** A person in a sentence: "Marcus", "Alice", "0xa11d...0002", "You". */
export const who = (addr: string, me: string | null, names: Names) => nameOf(addr, me, names, true).replace(/ \(test account\)$/, "");

/** The barber in a client's sentence: "Andre", or "the barber" when we know no name. */
export function barberName(c: Chair, me: string | null, names: Names): string {
  const a = c.barber.toLowerCase();
  if (me && a === me.toLowerCase()) return "you";
  return names[a] ?? TEST_ACCOUNTS[a]?.replace(/ \(test account\)$/, "") ?? "the barber";
}

function cutoffWords(mins: number): string {
  if (mins <= 0) return "any time before it starts";
  if (mins % 60 === 0) return `${plural(mins / 60, "hour")} before`;
  return `${plural(mins, "minute")} before`;
}

const isHeld = (b: Booking) => b.state === "booked" || b.state === "checked-in";
const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/** Who has a freed slot now: "Sam has first pick until 3:19 PM, then Dee", or "". */
export function waitNote(view: ChairView, start: number, now: number, me: string | null, names: Names): string {
  if ([...view.bookings.values()].some((b) => b.start === start && isHeld(b))) return "";
  const o = view.offers.get(start) ?? null;
  const t = turnAt(o, now);
  const tz = view.chair.timeZone;
  if (t.kind === "turn" && o) {
    const rest = o.who.slice(t.index + 1).map((w) => who(w, me, names));
    return `${who(t.who, me, names)} ${t.who === me ? "have" : "has"} first pick until ${clock(t.closes, tz)}${rest.length ? `, then ${list(rest)}` : ""}`;
  }
  if (t.kind === "open") return "it's open to everyone";
  return "";
}

/** The next free times at a chair, for booking from the chat. */
export function freeSlots(view: ChairView, now: number, n: number): number[] {
  const c = view.chair;
  if (c.terms.paused || c.terms.slotMins <= 0) return [];
  const tz = c.timeZone;
  const week = decodeWeek(c.terms.week);
  const step = c.terms.slotMins * 60;
  const { from, count } = viewWindow(c, now);
  const end = from + count * step; // the view's taken map covers [from, end)
  const held = new Set([...view.bookings.values()].filter(isHeld).map((b) => b.start));
  const out: number[] = [];
  let day = dayKey(now, tz);
  for (let i = 0; i < 9 && out.length < n; i++, day = addDays(day, 1)) {
    for (const s of slotsOn(day, week, tz, c.terms.slotMins)) {
      if (s <= now + 60 || s >= end) continue;
      if (view.taken.get(s) || held.has(s) || view.closed.has(s)) continue;
      if (turnAt(view.offers.get(s) ?? null, now).kind === "turn") continue; // the waitlist's for now
      out.push(s);
      if (out.length >= n) break;
    }
  }
  return out;
}

const bookOption = (c: Chair, start: number, short = false): Option => ({
  actionId: `book:${c.id}:${start}`,
  title: short ? `Book it (${dollars(c.terms.deposit)} deposit)` : `Book ${when(start, c.timeZone)} (${dollars(c.terms.deposit)} deposit)`,
});

const PAGE: Option = { actionId: "page", title: "Open the chair page" };

// ---------------------------------------------------------------- options

/** What a client may do with one live booking now, as options. */
export function clientOptions(b: Booking, c: Chair, now: number, me: string | null, names: Names, withTime = false): Option[] {
  if (b.state !== "booked") return [];
  const dep = dollars(b.deposit);
  const at = withTime ? ` ${when(b.start, c.timeZone)}` : "";
  const barber = barberName(c, me, names);
  const p = phase(b, now);
  if (p === "free-cancel") return [{ actionId: `cancel:${b.id}:free`, title: `Cancel${at} (your ${dep} comes back)` }];
  if (p === "late") return [{ actionId: `cancel:${b.id}:late`, title: `Cancel${at} (your ${dep} goes to ${barber})` }];
  if (p === "check-in") {
    const out: Option[] = [{ actionId: `checkin:${b.id}`, title: `Check in${at} (your ${dep} comes back)` }];
    if (c.terms.price > 0n) out.push({ actionId: `checkinpay:${b.id}`, title: `Check in and pay ${barber} ${dollars(c.terms.price)}` });
    return out;
  }
  return [];
}

// ---------------------------------------------------------------- the posts

interface Timed { t: number; post: Post }

/**
 * Everything new for `me` at one chair since `prev`, oldest first, and the memory once it's all
 * said. `opened`: the person opened this chair's page on this device, so they get a room with
 * its next free times even before they book.
 */
export function postsFor(prev: Memory, view: ChairView, me: string | null, now: number, names: Names = {}, opened = false): { posts: Post[]; next: Memory } {
  const next: Memory = { rooms: { ...prev.rooms }, said: { ...prev.said } };
  if (!me) return { posts: [], next };
  const m = me.toLowerCase();
  const c = view.chair;
  const tz = c.timeZone;
  const out: Timed[] = [];
  const seen = (k: string) => k in next.said;
  const mark = (...ks: string[]) => { for (const k of ks) if (!seen(k)) next.said[k] = now; };
  const emit = (t: number, post: Post) => { out.push({ t, post }); mark(...post.keys); };
  const bookings = [...view.bookings.values()].sort((a, b) => a.id - b.id);

  // ------------------------------------------------ the barber's room
  if (same(c.barber, m)) {
    for (const b of bookings) {
      const k = (e: string) => `chair:c${c.id}:b${b.id}:${e}`;
      const name = who(b.client, me, names);
      const dep = dollars(b.deposit);
      const at = when(b.start, tz);
      const post = (keys: string[], text: string, actions: Option[] = []): Post => ({ room: "chair", chair: c.id, keys: keys.map(k), text, alt: text, actions });
      if (b.state === "booked") {
        if (now >= slotEnd(b)) {
          mark(k("booked"));
          if (seen(k("ended"))) continue;
          if (slotEnd(b) < now - RECENT) { mark(k("ended")); continue; }
          emit(slotEnd(b), post(["ended"], `${name} didn't check in for ${at}. Settle the no-show and the ${dep} deposit is yours.`, [{ actionId: `settle:${b.id}`, title: `Settle the no-show (${dep} to you)` }]));
          continue;
        }
        if (seen(k("booked"))) continue;
        if (b.bookedAt < now - RECENT) { mark(k("booked")); continue; }
        let text: string;
        if (b.viaWaitlist) {
          const moved = bookings.find((x) => x.state === "moved" && same(x.client, b.client) && x.settledAt === b.bookedAt && x.start > b.start);
          text = `${name} took ${at} from the waitlist.`;
          if (moved) {
            const note = waitNote(view, moved.start, now, me, names);
            text += ` ${name}'s ${dep} deposit moved over from ${when(moved.start, tz)}, which is free again${note ? `: ${note}` : ""}.`;
          } else text += ` ${dep} deposit held.`;
        } else text = `${name} booked ${at}. ${dep} deposit held.`;
        const acts: Option[] = barberActions(b, now).includes("cancel") ? [{ actionId: `bcancel:${b.id}`, title: `Cancel it (${name} gets the ${dep} back)` }] : [];
        emit(b.bookedAt, post(["booked"], text, acts));
      } else if (b.state === "checked-in") {
        if (!seen(k("checked-in"))) {
          if (b.settledAt < now - RECENT) mark(k("booked"), k("checked-in"));
          else {
            const can = barberActions(b, now).includes("wasnt-here");
            const text = `${name} checked in for ${whenRel(b.start, tz, now)}; deposit back to ${name}.${can ? ` If ${name} wasn't really in the chair, you can mark it: it counts on ${name}'s record here, and no money moves.` : ""}`;
            emit(b.settledAt, post(["booked", "checked-in"], text, can ? [{ actionId: `wasnt:${b.id}`, title: `Mark ${name} as wasn't here` }] : []));
          }
        }
        if (b.disputed && !seen(k("disputed"))) {
          if (slotEnd(b) + DISPUTE_FOR < now - RECENT) mark(k("disputed"));
          else emit(Math.max(b.settledAt, now - 1), post(["disputed"], `You marked ${name}'s check-in for ${at} as "wasn't here". It counts on ${name}'s record at your chair; no money moved.`));
        }
      } else if (b.state === "moved") {
        mark(k("booked"), k("ended"));
      } else {
        if (seen(k(b.state))) continue;
        if (b.settledAt < now - RECENT) { mark(k("booked"), k("ended"), k(b.state)); continue; }
        let text: string;
        if (b.state === "cancelled" || b.state === "late-cancel") {
          const note = waitNote(view, b.start, now, me, names);
          text = b.state === "cancelled"
            ? `${name} cancelled ${at} in time; ${dep} deposit back to ${name}.`
            : `${name} cancelled ${at} after the cut-off, so the ${dep} deposit is yours.`;
          if (note) text += ` The slot is free again: ${note}.`;
        } else if (b.state === "barber-cancelled") text = `You cancelled ${name}'s ${at}. ${name} got the ${dep} deposit back.`;
        else text = `${name} was a no-show for ${at}. The ${dep} deposit is yours.`;
        emit(b.settledAt, post(["booked", "ended", b.state], text));
      }
    }
  }

  // ------------------------------------------------ the client's room
  const mine = bookings.filter((b) => same(b.client, m));
  const waiting = view.waitlist.some((w) => same(w.who, m));
  const offered = [...view.offers.values()].some((o) => o.who.some((w) => same(w, m)));
  const client = mine.length > 0 || waiting || offered;
  const barber = barberName(c, me, names);
  const Barber = cap(barber);
  if (client) mark(`at:c${c.id}:hello`);
  if (client) {
    for (const b of mine) {
      const k = (e: string) => `at:c${c.id}:b${b.id}:${e}`;
      const dep = dollars(b.deposit);
      const at = when(b.start, tz);
      const post = (keys: string[], text: string, actions: Option[] = [], notify?: Notice): Post => ({ room: "at", chair: c.id, keys: keys.map(k), text, alt: text.split("\n")[0], actions, ...(notify ? { notify } : {}) });
      if (b.state === "booked") {
        const p = phase(b, now);
        if (p === "ended") { mark(k("booked"), k("checkin")); continue; }
        if (p === "check-in") {
          if (seen(k("checkin"))) continue;
          const head = now < b.start ? `You're up at ${clock(b.start, tz)}.` : `Your ${clock(b.start, tz)} slot has started.`;
          emit(Math.max(b.start - CHECK_IN_EARLY, b.bookedAt), post(["booked", "checkin"], `${head} When you're in the chair:`, clientOptions(b, c, now, me, names)));
          continue;
        }
        if (seen(k("booked"))) continue;
        const remindAt = b.start - CHECK_IN_EARLY;
        const reminder: Notice = { text: `${c.name}: you're up at ${clock(b.start, tz)}. Check in when you're in the chair.`, at: remindAt };
        if (b.bookedAt < now - RECENT) {
          // An old booking seen for the first time (a new phone, a first run): no post, only its reminder.
          if (remindAt > now) emit(b.bookedAt, post(["booked"], "", [], reminder));
          else mark(k("booked"));
          continue;
        }
        let text: string;
        if (b.viaWaitlist) {
          const moved = mine.find((x) => x.state === "moved" && x.settledAt === b.bookedAt && x.start > b.start);
          text = `You took ${at} at ${c.name} from the waitlist.`;
          text += moved ? ` Your ${dep} deposit moved over from ${when(moved.start, tz)}, which is free for the next person.` : ` ${dep} deposit held.`;
        } else text = `You're booked at ${c.name} for ${at}. ${dep} deposit held.`;
        if (p === "free-cancel") text += ` Cancel free until ${when(cutoffAt(b), tz)}.`;
        else text += ` The free-cancel time has passed (${when(cutoffAt(b), tz)}), so if you cancel now the ${dep} goes to ${barber}.`;
        let notify: Notice | undefined;
        if (remindAt > now) {
          text += ` I'll remind you 15 minutes before.`;
          notify = reminder;
        }
        emit(b.bookedAt, post(["booked"], text, clientOptions(b, c, now, me, names), notify));
      } else if (b.state === "moved") {
        mark(k("booked"), k("checkin"));
      } else if (b.state === "checked-in") {
        if (!seen(k("checked-in"))) {
          if (b.settledAt < now - RECENT) mark(k("booked"), k("checkin"), k("checked-in"));
          else emit(b.settledAt, post(["booked", "checkin", "checked-in"], `Checked in for ${whenRel(b.start, tz, now)} at ${c.name}: your ${dep} deposit is back.`));
        }
        if (b.disputed && !seen(k("disputed"))) {
          if (slotEnd(b) + DISPUTE_FOR < now - RECENT) mark(k("disputed"));
          else emit(Math.max(b.settledAt, now - 1), post(["disputed"], `${Barber} marked your check-in for ${at} as "wasn't here". No money moved, but it counts on your record at ${c.name}.`));
        }
      } else {
        if (seen(k(b.state))) continue;
        if (b.settledAt < now - RECENT) { mark(k("booked"), k("checkin"), k(b.state)); continue; }
        const text =
          b.state === "cancelled" ? `Cancelled ${at} in time: your ${dep} deposit is back.`
          : b.state === "late-cancel" ? `Cancelled ${at} after the cut-off, so the ${dep} deposit went to ${barber}.`
          : b.state === "barber-cancelled" ? `${Barber} cancelled your ${at} at ${c.name}. Your ${dep} deposit is back.`
          : `No check-in for ${at}, so the ${dep} deposit went to ${barber}.`;
        emit(b.settledAt, post(["booked", "checkin", b.state], text));
      }
    }

    // Freed slots this person is in line for.
    const mineWaiting = view.waitlist.find((w) => same(w.who, m));
    for (const o of [...view.offers.values()].sort((a, b) => a.freedAt - b.freedAt || a.start - b.start)) {
      const place = o.who.findIndex((w) => same(w, m));
      if (place < 0 || !o.freedAt) continue;
      const base = `at:c${c.id}:o${o.start}:${o.freedAt}`;
      const opens = o.freedAt + WINDOW * place;
      const closes = opens + WINDOW;
      const at = when(o.start, tz);
      const post = (keys: string[], text: string, actions: Option[] = [], notify?: Notice): Post => ({ room: "at", chair: c.id, keys: keys.map((e) => `${base}:${e}`), text, alt: text.split("\n")[0], actions, ...(notify ? { notify } : {}) });
      if (mine.some((b) => b.start === o.start && b.bookedAt >= o.freedAt)) { mark(`${base}:next`, `${base}:turn`, `${base}:gone`); continue; }
      if (now < opens) {
        if (seen(`${base}:next`)) continue;
        const lead = place === 1 ? `You're next for ${at}` : `You're ${ordinal(place + 1)} in line for ${at}`;
        emit(o.freedAt, post(["next"], `${lead}: your 15 minutes start at ${clock(opens, tz)}. I'll tell you here when it's yours.`));
      } else if (now < closes) {
        if (seen(`${base}:turn`) || seen(`${base}:pass`)) continue;
        const leftSecs = closes - now;
        const left = leftSecs >= WINDOW - 30 ? "15 minutes" : `${plural(Math.max(1, Math.ceil(leftSecs / 60)), "minute")} left`;
        const from = mineWaiting?.moveFrom ? view.bookings.get(mineWaiting.moveFrom) : undefined;
        const moving = !!from && same(from.client, m) && from.state === "booked" && from.start > o.start;
        const head = `${at} just opened at ${c.name}. It's yours until ${clock(closes, tz)} (${left}).`;
        const tail = moving ? `Your ${dollars(from!.deposit)} deposit moves over from ${when(from!.start, tz)}, which then goes to the next person.` : `Taking it holds a ${dollars(c.terms.deposit)} deposit.`;
        emit(opens, post(["next", "turn"], `${head}\n\n${tail}`, [
          { actionId: `take:${c.id}:${o.start}:${o.freedAt}`, title: "Take it" },
          { actionId: `pass:${c.id}:${o.start}:${o.freedAt}`, title: "Pass" },
        ], { text: `${at} just opened at ${c.name}. It's yours until ${clock(closes, tz)}.`, at: null }));
      } else {
        if (!seen(`${base}:turn`) || seen(`${base}:pass`) || seen(`${base}:gone`)) continue;
        const last = place >= o.who.length - 1;
        const free = !view.taken.get(o.start) && ![...view.bookings.values()].some((b) => b.start === o.start && isHeld(b));
        if (last && free && o.start > now && !c.terms.paused) {
          emit(closes, post(["gone"], `Your 15 minutes for ${at} are over. It's open to everyone now, and it's still free.`, [bookOption(c, o.start, true)]));
        } else emit(closes, post(["gone"], `Your 15 minutes for ${at} are over, so it moved on to the next person in line.`));
      }
    }
  } else if (opened && !same(c.barber, m) && !seen(`at:c${c.id}:hello`)) {
    // Opened the chair's page here but hasn't booked: a room with the next free times.
    const dep = dollars(c.terms.deposit);
    const slots = freeSlots(view, now, 4);
    let text = `This is your room for ${c.name}${c.place ? ` (${c.place})` : ""}. Booking holds a ${dep} deposit: it comes back when you cancel by the cut-off (${cutoffWords(c.terms.cutoffMins)}) or check in at the chair.`;
    if (c.terms.paused) text += ` ${Barber} has paused new bookings for now.`;
    else text += slots.length ? " Next free times:" : " No free times in the next few days.";
    const post: Post = { room: "at", chair: c.id, keys: [`at:c${c.id}:hello`], text, alt: `This is your room for ${c.name}.`, actions: [...slots.map((s) => bookOption(c, s)), PAGE] };
    emit(now, post);
  }

  out.sort((a, b) => a.t - b.t);
  return { posts: out.map((x) => x.post), next };
}

// ---------------------------------------------------------------- answers and confirms

/** A short answer to anything typed in a chair's room, with what this person can do now. */
export function answer(view: ChairView, me: string | null, now: number, kind: RoomKind, names: Names = {}): Post {
  const c = view.chair;
  const tz = c.timeZone;
  const base = { room: kind, chair: c.id, keys: [] as string[] };
  if (!me) {
    const text = `${c.name}: I don't know your account yet. Open the chair page once and sign in.`;
    return { ...base, text, alt: text, actions: [PAGE] };
  }
  const all = [...view.bookings.values()].sort((a, b) => a.start - b.start);
  if (kind === "chair" && same(c.barber, me)) {
    const upcoming = all.filter((b) => b.state === "booked" && now < slotEnd(b));
    const ended = all.filter((b) => b.state === "booked" && now >= slotEnd(b));
    const parts = [`${c.name}: ${upcoming.length ? `${plural(upcoming.length, "booking")} coming up. Next: ${who(upcoming[0].client, me, names)} at ${whenRel(upcoming[0].start, tz, now)}.` : "no bookings coming up."}`];
    if (view.waitlist.length) parts.push(`${plural(view.waitlist.length, "person", "people")} on the waitlist.`);
    if (ended.length) parts.push(`${plural(ended.length, "slot")} ended with no check-in.`);
    if (c.terms.paused) parts.push("New bookings are paused.");
    const actions: Option[] = ended.slice(0, 3).map((b) => ({ actionId: `settle:${b.id}`, title: `Settle ${who(b.client, me, names)}'s no-show (${dollars(b.deposit)} to you)` }));
    const text = parts.join(" ");
    return { ...base, text, alt: parts[0], actions: [...actions, PAGE] };
  }
  const live = all.filter((b) => same(b.client, me) && b.state === "booked" && now < slotEnd(b));
  const actions: Option[] = [];
  const lines: string[] = [];
  for (const o of view.offers.values()) {
    const place = o.who.findIndex((w) => same(w, me));
    if (place < 0 || all.some((b) => b.start === o.start && isHeld(b))) continue;
    const opens = o.freedAt + WINDOW * place;
    if (now >= opens && now < opens + WINDOW) {
      lines.push(`${when(o.start, tz)} is yours to take until ${clock(opens + WINDOW, tz)}.`);
      actions.push({ actionId: `take:${c.id}:${o.start}:${o.freedAt}`, title: `Take ${when(o.start, tz)}` });
    }
  }
  for (const b of live) {
    const p = phase(b, now);
    const state = p === "free-cancel" ? `cancel free until ${when(cutoffAt(b), tz)}` : p === "late" ? `cancelling now gives the ${dollars(b.deposit)} to ${barberName(c, me, names)}` : "check-in is open";
    lines.push(`${when(b.start, tz)}: ${state}.`);
  }
  for (const b of live.slice(0, 2)) actions.push(...clientOptions(b, c, now, me, names, true));
  let head = live.length ? `Your bookings at ${c.name}:` : `You have no bookings at ${c.name}.`;
  if (view.waitlist.some((w) => same(w.who, me))) lines.push("You're on the waitlist here.");
  if (live.length < MAX_HELD && !c.terms.paused) {
    const slots = freeSlots(view, now, 3);
    if (slots.length) { lines.push(live.length ? "Or book another time:" : "Next free times:"); actions.push(...slots.map((s) => bookOption(c, s))); }
  } else if (c.terms.paused) lines.push(`${cap(barberName(c, me, names))} has paused new bookings.`);
  actions.push(PAGE);
  if (!live.length && !lines.length) head += " Open the chair page to book.";
  const text = [head, ...lines].join("\n");
  return { ...base, text, alt: head, actions: actions.slice(0, 8) };
}

export function confirmBarberCancel(c: Chair, b: Booking, me: string | null, names: Names): Post {
  const name = who(b.client, me, names);
  const text = `Cancel ${name}'s ${when(b.start, c.timeZone)}? ${name} gets the ${dollars(b.deposit)} deposit back, and the slot stays closed.`;
  return { room: "chair", chair: c.id, keys: [], text, alt: text, actions: [{ actionId: `ok:bcancel:${b.id}`, title: "Yes, cancel it" }, { actionId: "no", title: "Not now" }] };
}

export function confirmWasnt(c: Chair, b: Booking, me: string | null, names: Names): Post {
  const name = who(b.client, me, names);
  const text = `Mark ${name}'s check-in for ${when(b.start, c.timeZone)} as "wasn't here"? It counts on ${name}'s record at your chair. No money moves.`;
  return { room: "chair", chair: c.id, keys: [], text, alt: text, actions: [{ actionId: `ok:wasnt:${b.id}`, title: "Yes, mark it" }, { actionId: "no", title: "Not now" }] };
}

export function confirmLateCancel(c: Chair, b: Booking, me: string | null, names: Names): Post {
  const barber = barberName(c, me, names);
  const dep = dollars(b.deposit);
  const text = `The free-cancel time for ${when(b.start, c.timeZone)} has passed, so cancelling now gives your ${dep} deposit to ${barber}.`;
  return { room: "at", chair: c.id, keys: [], text, alt: text, actions: [{ actionId: `cancel:${b.id}:late`, title: `Cancel anyway (${dep} to ${barber})` }, { actionId: "no", title: "Keep the booking" }] };
}

// ---------------------------------------------------------------- option ids

export type Parsed =
  | { kind: "cancel"; id: number; late: boolean }
  | { kind: "checkin"; id: number; pay: boolean }
  | { kind: "take"; chair: number; start: number; freedAt: number }
  | { kind: "pass"; chair: number; start: number; freedAt: number }
  | { kind: "book"; chair: number; start: number }
  | { kind: "bcancel"; id: number; confirmed: boolean }
  | { kind: "wasnt"; id: number; confirmed: boolean }
  | { kind: "settle"; id: number }
  | { kind: "page" }
  | { kind: "status" }
  | { kind: "dismiss" };

/** Option ids carry what they act on (and a cancel what it was offered as), so an old option can't do something else. */
export function parseAction(id: string): Parsed | null {
  if (id === "no") return { kind: "dismiss" };
  if (id === "status") return { kind: "status" };
  if (id === "page") return { kind: "page" };
  const p = id.split(":");
  const int = (s: string | undefined) => (s !== undefined && /^\d{1,12}$/.test(s) ? Number(s) : NaN);
  const ok = (...xs: number[]) => xs.every((x) => Number.isSafeInteger(x));
  const confirmed = p[0] === "ok";
  const r = confirmed ? p.slice(1) : p;
  if ((r[0] === "bcancel" || r[0] === "wasnt") && r.length === 2 && ok(int(r[1]))) return r[0] === "bcancel" ? { kind: "bcancel", id: int(r[1]), confirmed } : { kind: "wasnt", id: int(r[1]), confirmed };
  if (confirmed) return null;
  if (r[0] === "cancel" && r.length === 3 && ok(int(r[1])) && (r[2] === "free" || r[2] === "late")) return { kind: "cancel", id: int(r[1]), late: r[2] === "late" };
  if ((r[0] === "checkin" || r[0] === "checkinpay") && r.length === 2 && ok(int(r[1]))) return { kind: "checkin", id: int(r[1]), pay: r[0] === "checkinpay" };
  if (r[0] === "settle" && r.length === 2 && ok(int(r[1]))) return { kind: "settle", id: int(r[1]) };
  if ((r[0] === "take" || r[0] === "pass") && r.length === 4 && ok(int(r[1]), int(r[2]), int(r[3]))) {
    const at = { chair: int(r[1]), start: int(r[2]), freedAt: int(r[3]) };
    return r[0] === "take" ? { kind: "take", ...at } : { kind: "pass", ...at };
  }
  if (r[0] === "book" && r.length === 3 && ok(int(r[1]), int(r[2]))) return { kind: "book", chair: int(r[1]), start: int(r[2]) };
  return null;
}

// ---------------------------------------------------------------- numbered options (Android build 1100)

export const optionsText = (text: string, actions: Option[]) =>
  [text, actions.length ? "Reply with a number:\n" + actions.map((a, i) => `${i + 1}. ${a.title}`).join("\n") : ""].filter(Boolean).join("\n\n");

/** Which offered option a typed reply picks: "2", "2.", "take it", "Pass". */
export function pick(typed: string, actions: Option[]): Option | null {
  const t = typed.trim().toLowerCase().replace(/[.)!]+$/, "");
  if (/^\d{1,2}$/.test(t)) return actions[Number(t) - 1] ?? null;
  if (t.length < 3) return null;
  return actions.find((a) => a.title.toLowerCase() === t) ?? actions.find((a) => a.title.toLowerCase().startsWith(t)) ?? null;
}

/** The short words people use at the chair ("here", "pay", "take", "cancel"), for the options on offer. */
const WORDS: [RegExp, string][] = [
  [/^(here|i'?m here|in the chair|check ?in)$/, "checkin:"],
  [/^(pay|check ?in and pay)$/, "checkinpay:"],
  [/^(take|take it|yes)$/, "take:"],
  [/^(pass|skip)$/, "pass:"],
  [/^cancel( it)?$/, "cancel:"],
  [/^settle$/, "settle:"],
];

/** pick(), then the short words: "here" checks in, "pay" checks in and pays. */
export function pickReply(typed: string, actions: Option[]): Option | null {
  const byPick = pick(typed, actions);
  if (byPick) return byPick;
  const t = typed.trim().toLowerCase().replace(/[.)!]+$/, "");
  for (const [re, prefix] of WORDS) if (re.test(t)) return actions.find((a) => a.actionId.startsWith(prefix)) ?? null;
  return null;
}
