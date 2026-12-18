// What the booking chat says, worked out from what the chain shows and what was already said. Two
// kinds of room, like the two sides of a WhatsApp booking thread:
//
// - a guest's room for each restaurant they book at: the confirmation, any change, a reminder the
//   day before, the restaurant's messages, and how the evening ended (in the guest's language);
// - the owner's room for their restaurant: each new booking, changes, "running late", cancels,
//   guests' messages, a nudge when a table should have arrived, and the day's bookings at 10 AM.
//
// Pure: the bot hands in the restaurant, the bookings and the notes it could read, and gets back
// the posts to send plus the keys that say they were sent. logic.test.ts drives it with no chat.

import {
  canClaim, canNoShow, depositFor, endOf, freeCancel, isEntry, noShowFrom, tableName,
  type Booking, type Restaurant,
} from "../domain/booking.ts";
import { dollars } from "../domain/money.ts";
import type { Lang } from "../domain/parse.ts";
import { dayKey, local, minuteLabel } from "../domain/schedule.ts";

export type RoomKind = "guest" | "owner";
export interface Option { actionId: string; title: string }
export interface Post { room: RoomKind; text: string; alt: string; actions: Option[]; keys: string[]; notify?: { text: string; at: number | null } }
export interface ReadNote { fromRestaurant: boolean; at: number; text: string | null }

/** What the bot remembers between looks: what it said, which rooms it opened, each room's language. */
export interface Memory {
  said: Record<string, number>;
  rooms: Record<string, string>;
  lang: Record<string, Lang>;
  /** A booking being put together in a room: what's known so far and what was just asked. */
  ask: Record<string, Ask>;
  /** The restaurant tapped "Message guest" or "Reply" in its room: its next words go to this booking. */
  reply?: Record<string, { id: number; at: number }>;
}
export interface Ask { restaurant: number; party: number | null; day: string | null; minute: number | null; need: "party" | "name" | null; at: number }

// The app refuses a message whose preview text (alt) holds a line break or any other control or
// direction-changing character, so every preview is flattened to one plain line here.
export const cleanAlt = (s: string, n = 80) =>
  s.replace(/[\u0000-\u001f\u007f-\u009f\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, " ").replace(/\s+/g, " ").trim().slice(0, n);

export const emptyMemory = (): Memory => ({ said: {}, rooms: {}, lang: {}, ask: {} });

export const roomSource = (kind: RoomKind, r: number) => `reserved/${kind}/${r}`;
export function roomOf(src: string): { kind: RoomKind; restaurant: number } | null {
  const m = /^reserved\/(guest|owner)\/(\d{1,9})$/.exec(src);
  return m ? { kind: m[1] as RoomKind, restaurant: Number(m[2]) } : null;
}
export const roomName = (r: Restaurant, kind: RoomKind) => (kind === "owner" ? `${r.name} · bookings` : r.name);

/** English or Spanish, picked by the room's language. */
export const t = (lang: Lang, en: string, es: string) => (lang === "es" ? es : en);

const DIAS = ["lun", "mar", "mié", "jue", "vie", "sáb", "dom"];
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export const timeOf = (ts: number, tz: string, lang: Lang = "en") => minuteLabel(local(ts, tz).minute, lang === "en");

/** "tonight at 8:00 PM", "tomorrow at 8:00 PM", "Sat 19 Dec at 8:00 PM" (or the Spanish). */
export function when(ts: number, tz: string, now: number, lang: Lang = "en"): string {
  const l = local(ts, tz);
  const time = minuteLabel(l.minute, lang === "en");
  const today = dayKey(now, tz);
  const key = dayKey(ts, tz);
  const tomorrow = dayKey(now + 86_400, tz);
  if (key === today) return l.minute >= 17 * 60 ? t(lang, `tonight at ${time}`, `esta noche a las ${time}`) : t(lang, `today at ${time}`, `hoy a las ${time}`);
  if (key === tomorrow) return t(lang, `tomorrow at ${time}`, `mañana a las ${time}`);
  return t(lang, `${DAYS[l.weekday]} ${l.d} ${MONTHS[l.m - 1]} at ${time}`, `el ${DIAS[l.weekday]} ${l.d} de ${MESES[l.m - 1]} a las ${time}`);
}

export const partyText = (n: number, lang: Lang) => t(lang, n === 1 ? "table for 1" : `table for ${n}`, n === 1 ? "mesa para 1" : `mesa para ${n}`);
const people = (n: number) => `${n} ${n === 1 ? "person" : "people"}`;
const hoursOf = (mins: number) => (mins % 60 ? `${mins} minutes` : `${mins / 60} hour${mins === 60 ? "" : "s"}`);
const horas = (mins: number) => (mins % 60 ? `${mins} minutos` : `${mins / 60} hora${mins === 60 ? "" : "s"}`);

/** How the guest's message to the restaurant can be answered: the options under each guest post. */
function guestOptions(b: Booking, now: number, lang: Lang): Option[] {
  if (b.state !== "booked" || now >= endOf(b)) return [];
  return [{ actionId: `cancel:${b.id}`, title: t(lang, "Cancel booking", "Cancelar reserva") }];
}

/** Everything new for a guest at one restaurant. `mine` is their bookings there. */
export function guestPosts(mem: Memory, r: Restaurant, mine: Booking[], notes: Map<number, ReadNote[]>, now: number, lang: Lang): { posts: Post[]; quiet: string[] } {
  const posts: Post[] = [];
  const quiet: string[] = [];
  const tz = r.timeZone;
  const said = (k: string) => k in mem.said;
  const post = (text: string, keys: string[], actions: Option[] = [], notify?: Post["notify"]) =>
    posts.push({ room: "guest", text, alt: text.slice(0, 80), actions, keys, notify });
  for (const b of [...mine].sort((x, y) => x.bookedAt - y.bookedAt)) {
    const k = `g${b.id}`;
    const at = `${k}:at:${b.start}:${b.party}`;
    const dep = b.deposit > 0n ? dollars(b.deposit) : "";
    const fresh = now - b.bookedAt < 2 * 86_400;
    // The confirmation, once, while the booking is still ahead.
    if (!said(`${k}:new`)) {
      if (b.state === "booked" && b.start > now && fresh) {
        const cutoff = b.start - b.cutoffMins * 60;
        const lines = [
          t(lang, `You're booked at ${r.name}: ${when(b.start, tz, now)}, ${partyText(b.party, lang)}.`, `Tienes reserva en ${r.name}: ${when(b.start, tz, now, "es")}, ${partyText(b.party, "es")}.`),
          dep ? t(lang, `Your ${dep} deposit is held and comes back when you arrive, or if you cancel before ${when(cutoff, tz, now)}.`, `Tu depósito de ${dep} queda retenido y te lo devolvemos al llegar, o si cancelas antes de ${when(cutoff, tz, now, "es")}.`) : "",
          t(lang, "Write here anytime to change the time or the number of people, say you're running late, or ask the restaurant something.", "Escribe aquí cuando quieras para cambiar la hora o el número de personas, avisar si llegas tarde o preguntar algo al restaurante."),
        ];
        post(lines.filter(Boolean).join("\n\n"), [`${k}:new`, at], guestOptions(b, now, lang));
      } else quiet.push(`${k}:new`, at);
      continue;
    }
    // A change of time or party.
    if (!said(at)) {
      if (b.state === "booked") post(t(lang, `Updated: ${r.name}, ${when(b.start, tz, now)}, ${partyText(b.party, lang)}.`, `Cambiado: ${r.name}, ${when(b.start, tz, now, "es")}, ${partyText(b.party, "es")}.`), [at], guestOptions(b, now, lang));
      else quiet.push(at);
    }
    // How it ended.
    const end = `${k}:s:${b.state}`;
    if (b.state !== "booked" && !said(end)) {
      const recent = now - b.settledAt < 2 * 86_400;
      const lines: Record<string, string> = {
        arrived: t(lang, `You're checked in at ${r.name}. Enjoy your meal.${dep ? ` Your ${dep} deposit is back in your account.` : ""}`, `Ya estás en ${r.name}. Buen provecho.${dep ? ` Tu depósito de ${dep} ya está de vuelta en tu cuenta.` : ""}`),
        cancelled: t(lang, `Cancelled: ${r.name}, ${when(b.start, tz, now)}.${dep ? ` Your ${dep} deposit is back in your account.` : ""}`, `Cancelada: ${r.name}, ${when(b.start, tz, now, "es")}.${dep ? ` Tu depósito de ${dep} ya está de vuelta.` : ""}`),
        "late-cancel": t(lang, `Cancelled: ${r.name}, ${when(b.start, tz, now)}.${dep ? ` It was less than ${hoursOf(b.cutoffMins)} before, so the restaurant keeps the ${dep} deposit.` : ""}`, `Cancelada: ${r.name}, ${when(b.start, tz, now, "es")}.${dep ? ` Faltaban menos de ${horas(b.cutoffMins)}, así que el restaurante se queda el depósito de ${dep}.` : ""}`),
        "restaurant-cancelled": t(lang, `${r.name} cancelled your booking for ${when(b.start, tz, now)}.${dep ? ` Your ${dep} deposit is back in your account.` : ""} Write here if you'd like another time.`, `${r.name} canceló tu reserva de ${when(b.start, tz, now, "es")}.${dep ? ` Tu depósito de ${dep} ya está de vuelta.` : ""} Escribe aquí si quieres otra hora.`),
        "no-show": t(lang, `${r.name} marked ${when(b.start, tz, now)} as a no-show.${dep ? ` They keep the ${dep} deposit.` : ""} If that's wrong, write to them here.`, `${r.name} marcó la reserva de ${when(b.start, tz, now, "es")} como no presentada.${dep ? ` Se quedan el depósito de ${dep}.` : ""} Si es un error, escríbeles aquí.`),
        claimed: t(lang, `Your ${dep} deposit for ${r.name} is back: the restaurant never marked that booking.`, `Tu depósito de ${dep} de ${r.name} ha vuelto: el restaurante no marcó esa reserva.`),
      };
      if (recent && lines[b.state]) post(lines[b.state], [end]);
      else quiet.push(end);
    }
    // The day before (or the morning of a booking made late): still coming?
    const rem = `${k}:remind`;
    if (b.state === "booked" && !b.coming && !said(rem) && b.start > now && b.start - now <= 24 * 3600) {
      if (b.start - b.bookedAt > 26 * 3600) {
        const text = t(lang, `See you ${when(b.start, tz, now)} at ${r.name}, ${partyText(b.party, lang)}. Still coming?`, `Te esperamos ${when(b.start, tz, now, "es")} en ${r.name}, ${partyText(b.party, "es")}. ¿Sigues viniendo?`);
        post(text, [rem], [
          { actionId: `coming:${b.id}`, title: t(lang, "Yes, we're coming", "Sí, allí estaremos") },
          { actionId: `cancel:${b.id}`, title: t(lang, "Cancel booking", "Cancelar reserva") },
        ], { text, at: null });
      } else quiet.push(rem);
    }
    // A deposit the restaurant never settled.
    const cl = `${k}:claim`;
    if (b.deposit > 0n && canClaim(b, now) && !said(cl)) {
      post(t(lang, `${r.name} never marked ${when(b.start, tz, now)} as arrived or a no-show, so you can take your ${dep} deposit back.`, `${r.name} no marcó la reserva de ${when(b.start, tz, now, "es")}, así que puedes recuperar tu depósito de ${dep}.`), [cl],
        [{ actionId: `claim:${b.id}`, title: t(lang, "Get my deposit back", "Recuperar mi depósito") }]);
    }
    // The restaurant's messages.
    (notes.get(b.id) ?? []).forEach((n, i) => {
      const nk = `${k}:n${i}`;
      if (said(nk)) return;
      if (n.fromRestaurant && n.text && now - n.at < 3 * 86_400) post(`${r.name}: ${n.text}`, [nk], [], { text: `${r.name}: ${n.text}`.slice(0, 120), at: null });
      else quiet.push(nk);
    });
  }
  return { posts, quiet };
}

/** A booking's guest, as the restaurant sees it: the name sealed with the booking, else the account. */
export const guestLabel = (b: Booking, names: Map<number, string>) =>
  names.get(b.id) || (isEntry(b) ? "Your entry" : `Guest ${b.guest.slice(0, 6)}…${b.guest.slice(-4)}`);

/** Everything new for the owner of one restaurant. `list` is the restaurant's newest bookings. */
export function ownerPosts(mem: Memory, r: Restaurant, list: Booking[], notes: Map<number, ReadNote[]>, names: Map<number, string>, extra: Map<number, string>, now: number): { posts: Post[]; quiet: string[] } {
  const posts: Post[] = [];
  const quiet: string[] = [];
  const tz = r.timeZone;
  const said = (k: string) => k in mem.said;
  const post = (text: string, keys: string[], actions: Option[] = [], notify?: Post["notify"]) =>
    posts.push({ room: "owner", text, alt: text.slice(0, 80), actions, keys, notify });
  for (const b of [...list].sort((x, y) => x.bookedAt - y.bookedAt)) {
    const k = `o${b.id}`;
    const at = `${k}:at:${b.start}:${b.party}:${b.table}`;
    const who = guestLabel(b, names);
    const dep = b.deposit > 0n ? dollars(b.deposit) : "";
    const fresh = now - b.bookedAt < 2 * 86_400;
    const head = `#${b.id} ${who}`;
    if (!said(`${k}:new`)) {
      // The restaurant's own entries were typed in on the page: no need to hear about them again.
      if (!isEntry(b) && b.state === "booked" && b.start > now && fresh) {
        const lines = [
          `New booking ${head}: ${people(b.party)}, ${when(b.start, tz, now)}, ${tableName(b.table)}.`,
          dep ? `${dep} deposit held.` : "",
          extra.get(b.id) ? `They wrote: "${extra.get(b.id)}"` : "",
        ];
        post(lines.filter(Boolean).join(" "), [`${k}:new`, at], [
          ...(isEntry(b) ? [] : [{ actionId: `msg:${b.id}`, title: "Message guest" }]),
          { actionId: `rcancel:${b.id}`, title: "Cancel" },
        ]);
      } else quiet.push(`${k}:new`, at);
      continue;
    }
    if (!said(at)) {
      if (b.state === "booked") post(`${head} changed to ${when(b.start, tz, now)}, ${people(b.party)}, ${tableName(b.table)}.`, [at]);
      else quiet.push(at);
    }
    const lt = `${k}:late:${b.late}`;
    if (b.late > 0 && !said(lt)) {
      if (b.state === "booked" && now < noShowFrom(b)) post(`${head} is running ${b.late} minutes late for ${timeOf(b.start, tz)}. ${cap(tableName(b.table))} is held until ${timeOf(noShowFrom(b), tz)}.`, [lt]);
      else quiet.push(lt);
    }
    const cm = `${k}:coming`;
    if (b.coming && !said(cm)) {
      if (b.state === "booked" && b.start > now) post(`${head} confirmed for ${when(b.start, tz, now)}.`, [cm]);
      else quiet.push(cm);
    }
    const end = `${k}:s:${b.state}`;
    if ((b.state === "cancelled" || b.state === "late-cancel") && !said(end)) {
      if (now - b.settledAt < 2 * 86_400) {
        const kept = b.state === "late-cancel" && dep ? ` It was inside your ${hoursOf(b.cutoffMins)} cutoff, so the ${dep} deposit is yours to withdraw on the page.` : "";
        post(`${head} cancelled ${when(b.start, tz, now)} (${people(b.party)}). ${cap(tableName(b.table))} is free again.${kept}`, [end]);
      } else quiet.push(end);
    } else if (b.state !== "booked" && !said(end)) quiet.push(end);
    (notes.get(b.id) ?? []).forEach((n, i) => {
      const nk = `${k}:n${i}`;
      if (said(nk)) return;
      if (!n.fromRestaurant && now - n.at < 3 * 86_400) {
        const text = n.text ?? "(a message this phone can't open)";
        post(`${head} (${when(b.start, tz, now)}): ${text}`, [nk], [{ actionId: `msg:${b.id}`, title: "Reply" }], { text: `${who}: ${text}`.slice(0, 120), at: null });
      } else quiet.push(nk);
    });
    const due = `${k}:due`;
    if (canNoShow(b, now) && !said(due)) {
      if (now - noShowFrom(b) < 6 * 3600) {
        post(`${head} (${people(b.party)}, ${timeOf(b.start, tz)}, ${tableName(b.table)}) isn't marked as seated yet.`, [due], [
          { actionId: `arrived:${b.id}`, title: "They're seated" },
          { actionId: `noshow:${b.id}`, title: "No-show" },
        ]);
      } else quiet.push(due);
    }
  }
  // The day's bookings, once a day from 10 AM.
  const today = dayKey(now, tz);
  const dk = `o:day:${r.id}:${today}`;
  if (!said(dk) && local(now, tz).minute >= 600) post(daySummary(r, list, names, now), [dk]);
  return { posts, quiet };
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** "Today at Cevichería Marisol: 7 bookings, 24 guests." and one line a booking. */
export function daySummary(r: Restaurant, list: Booking[], names: Map<number, string>, now: number): string {
  const tz = r.timeZone;
  const today = dayKey(now, tz);
  const day = list.filter((b) => (b.state === "booked" || b.state === "arrived") && dayKey(b.start, tz) === today).sort((a, b) => a.start - b.start);
  if (!day.length) return `No bookings at ${r.name} today yet.`;
  const guests = day.reduce((n, b) => n + b.party, 0);
  const lines = day.map((b) => `${timeOf(b.start, tz)}  ${guestLabel(b, names)}, ${b.party}, ${tableName(b.table)}${b.state === "arrived" ? " (seated)" : ""}  #${b.id}`);
  return [`Today at ${r.name}: ${day.length} booking${day.length === 1 ? "" : "s"}, ${guests} guests.`, lines.join("\n")].join("\n\n");
}

/** The guest's room, when asked "help" or sent something it can't place. */
export function guestHelp(r: Restaurant, lang: Lang): string {
  return t(lang,
    `This is your chat with ${r.name}. Write what you need, the way you'd text them:\n\n"Table for 4 Saturday 8pm"\n"Make it 6"\n"Can we do 9 instead?"\n"Running 15 min late"\n"Cancel"\n\nAnything else goes to the restaurant as a message.`,
    `Este es tu chat con ${r.name}. Escribe lo que necesites, como si les mandaras un mensaje:\n\n"Mesa para 4 el sábado a las 8"\n"Somos 6"\n"¿Mejor a las 9?"\n"Llegamos 15 min tarde"\n"Cancelar"\n\nTodo lo demás le llega al restaurante como mensaje.`);
}

export const OWNER_HELP = "New bookings, changes, late guests and guests' messages come in here as they happen. Each one has buttons to message the guest, mark them seated or cancel. Write \"today\" any time for today's list.";
export const OWNER_HELP_ACTIONS: Option[] = [{ actionId: "today", title: "Today's bookings" }];

/** The deposit line under a set of times, for a party that pays one. */
export function depositLine(r: Restaurant, party: number, lang: Lang): string {
  const d = depositFor(r.rules, party);
  if (d === 0n) return "";
  return t(lang,
    `${r.name} holds a deposit of ${dollars(r.rules.depositPerGuest)} a guest (${dollars(d)}) for parties of ${r.rules.depositFrom} or more. You get it back when you arrive, or if you cancel at least ${hoursOf(r.rules.cutoffMins)} before.`,
    `${r.name} pide un depósito de ${dollars(r.rules.depositPerGuest)} por persona (${dollars(d)}) para grupos de ${r.rules.depositFrom} o más. Te lo devolvemos al llegar, o si cancelas con ${horas(r.rules.cutoffMins)} de antelación.`);
}

/** The confirm question before a guest cancels; it says when the deposit is lost. */
export function cancelQuestion(r: Restaurant, b: Booking, now: number, lang: Lang): Post {
  const dep = b.deposit > 0n && !freeCancel(b, now) ? dollars(b.deposit) : "";
  const text = dep
    ? t(lang, `Cancel ${when(b.start, r.timeZone, now)}? It's less than ${hoursOf(b.cutoffMins)} away, so the restaurant keeps your ${dep} deposit.`, `¿Cancelar ${when(b.start, r.timeZone, now, "es")}? Faltan menos de ${horas(b.cutoffMins)}, así que el restaurante se queda tu depósito de ${dep}.`)
    : t(lang, `Cancel your booking for ${when(b.start, r.timeZone, now)}, ${partyText(b.party, lang)}?`, `¿Cancelar tu reserva de ${when(b.start, r.timeZone, now, "es")}, ${partyText(b.party, "es")}?`);
  return { room: "guest", text, alt: text.slice(0, 80), keys: [], actions: [
    { actionId: `cancelok:${b.id}`, title: t(lang, "Yes, cancel it", "Sí, cancelar") },
    { actionId: "no", title: t(lang, "Keep it", "Mantenerla") },
  ] };
}

export type Action =
  | { kind: "book"; restaurant: number; start: number; party: number }
  | { kind: "change"; id: number; start: number; party: number }
  | { kind: "cancel" | "cancelok" | "coming" | "claim" | "arrived" | "noshow" | "rcancel" | "rcancelok" | "msg"; id: number }
  | { kind: "today" }
  | { kind: "late"; id: number; mins: number }
  | { kind: "page"; restaurant: number }
  | { kind: "no" };

const n9 = (s: string) => (/^\d{1,12}$/.test(s) ? Number(s) : NaN);

export function parseAction(id: string): Action | null {
  const p = id.split(":");
  const nums = p.slice(1).map(n9);
  if (nums.some((x) => !Number.isSafeInteger(x))) return null;
  switch (p[0]) {
    case "book": return p.length === 4 ? { kind: "book", restaurant: nums[0], start: nums[1], party: nums[2] } : null;
    case "change": return p.length === 4 ? { kind: "change", id: nums[0], start: nums[1], party: nums[2] } : null;
    case "late": return p.length === 3 ? { kind: "late", id: nums[0], mins: nums[1] } : null;
    case "page": return p.length === 2 ? { kind: "page", restaurant: nums[0] } : null;
    case "no": return p.length === 1 ? { kind: "no" } : null;
    case "today": return p.length === 1 ? { kind: "today" } : null;
    case "cancel": case "cancelok": case "coming": case "claim": case "arrived": case "noshow": case "rcancel": case "rcancelok": case "msg":
      return p.length === 2 ? { kind: p[0], id: nums[0] } : null;
    default: return null;
  }
}

/** Old keys go after a month, so memory stays small. */
export function prune(mem: Memory, now: number): Memory {
  const said: Record<string, number> = {};
  for (const [k, v] of Object.entries(mem.said)) if (now - v < 30 * 86_400) said[k] = v;
  const ask: Record<string, Ask> = {};
  for (const [k, v] of Object.entries(mem.ask)) if (now - v.at < 3600) ask[k] = v;
  return { ...mem, said, ask };
}

/** Android build 1100 shows only text, so options are sent as numbered lines. */
export const optionsText = (text: string, actions: Option[], lang: Lang = "en") =>
  [text, actions.length ? t(lang, "Reply with a number:", "Responde con un número:") + "\n" + actions.map((a, i) => `${i + 1}. ${a.title}`).join("\n") : ""].filter(Boolean).join("\n\n");

/** Which offered option a typed reply picks: "2", "2.", an option's words, or "yes"/"no". */
export function pickReply(typed: string, actions: Option[]): Option | null {
  const s = typed.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[.)!\u00a1\u00bf?]+/g, "").trim();
  if (/^\d{1,2}$/.test(s)) return actions[Number(s) - 1] ?? null;
  if (s.length < 2) return null;
  const plain = (a: Option) => a.title.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const exact = actions.find((a) => plain(a) === s);
  if (exact) return exact;
  if (/^(yes|yep|yeah|si|vale|ok|okay|sure|claro)$/.test(s)) return actions.find((a) => /^(cancelok|coming|change|rcancelok|book):/.test(a.actionId)) ?? null;
  if (/^(no|nope|keep it|mantenerla)$/.test(s)) return actions.find((a) => a.actionId === "no") ?? null;
  // Times offered as "8:30 PM": "8:30" or "830" picks it.
  const time = /^(\d{1,2}):?(\d{2})$/.exec(s);
  if (time) {
    const hm = new RegExp(`(^|\\s)${Number(time[1])}:${time[2]}\\b`);
    return actions.find((a) => a.actionId.startsWith("book:") && hm.test(plain(a))) ?? null;
  }
  return null;
}
