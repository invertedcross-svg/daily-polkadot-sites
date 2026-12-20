// The bread club's chat: its words and choices, with no SDK and no clock of its own. What each
// change in a bakery's week says in a regular's room or the baker's room, which numbered options
// apply, and what a typed message means. bot.ts runs it on a timer against the chain;
// logic.test.ts checks every line.
//
// Android build 1100 shows only Text messages, so options are written as numbered lines ("Reply
// with a number: 1. Skip this week 2. Add a spare") and a typed number picks one (RECIPE 4c). The
// options shown in a room are kept with the bot's memory, so a number means what the person saw.

import {
  bakeList, costOf, inSentence, cutoff, currentWeek, dateShort, dayName, clockTime, isDue, openWeek, orderWords, phaseOf, pickupEnd, pickupStart,
  plural, pluralName, sparesLeft, usualState, weeksCovered, windowWords, type Bakery, type Clock, type Usual, type UsualWeek, type WeekView,
} from "../domain/club.ts";
import { formatCash } from "../domain/money.ts";
import { HOME_KIT, doughPlan, formulaFor, weightWords, type Equipment } from "../domain/dough.ts";
import type { Call } from "../chain/types.ts";

// ------------------------------------------------------------------ rooms and memory

export const HOME_SOURCE = "the-usual/home";
export const HOME_NAME = "The Usual";
/** A regular's room for one bakery, and the baker's room for their own bakery. */
export const usualSource = (bakery: number) => `the-usual/usual/${bakery}`;
export const bakeSource = (bakery: number) => `the-usual/bake/${bakery}`;
export function roomOfSource(src: string): { kind: "usual" | "bake"; bakery: number } | null {
  const m = /^the-usual\/(usual|bake)\/(\d{1,9})$/.exec(src);
  return m ? { kind: m[1] as "usual" | "bake", bakery: Number(m[2]) } : null;
}
export const usualRoomName = (b: Pick<Bakery, "name">) => `${b.name.trim() || "The bakery"}, your usual`;
export const bakeRoomName = (b: Pick<Bakery, "name">) => `${b.name.trim() || "Your bakery"}, bake list`;

/** A line safe for the chat list: no control or direction characters, one line, short. */
export const cleanAlt = (s: string, n = 100) =>
  s.replace(/[\u0000-\u001f\u007f-\u009f\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, " ").replace(/\s+/g, " ").trim().slice(0, n);

export interface Option { id: string; title: string }

export interface Memory {
  v: 1;
  rooms: Record<string, string>; // room source -> room id
  offers: Record<string, Option[]>; // room id -> the options it last showed
  posted: Record<string, number>; // event key -> when it went out
  seen: Record<string, number>; // room source -> first seen
}

export const emptyMemory = (): Memory => ({ v: 1, rooms: {}, offers: {}, posted: {}, seen: {} });

export function loadMemory(x: unknown): Memory {
  const m = emptyMemory();
  if (typeof x !== "object" || x === null || (x as { v?: unknown }).v !== 1) return m;
  const o = x as Partial<Memory>;
  const rec = <T>(r: unknown, ok: (v: unknown) => v is T): Record<string, T> =>
    Object.fromEntries(Object.entries(typeof r === "object" && r !== null ? r : {}).filter(([, v]) => ok(v))) as Record<string, T>;
  m.rooms = rec(o.rooms, (v): v is string => typeof v === "string");
  m.posted = rec(o.posted, (v): v is number => typeof v === "number");
  m.seen = rec(o.seen, (v): v is number => typeof v === "number");
  m.offers = rec(o.offers, (v): v is Option[] => Array.isArray(v) && v.every((x) => typeof x?.id === "string" && typeof x?.title === "string"));
  return m;
}

/** Forgets what was posted more than five weeks ago, so memory stays small. */
export function prune(m: Memory, now: number): Memory {
  const keep = now - 35 * 86_400;
  return { ...m, posted: Object.fromEntries(Object.entries(m.posted).filter(([, t]) => t >= keep)) };
}

// ------------------------------------------------------------------ options

export const optionsText = (text: string, options: readonly Option[]) =>
  [text, options.length ? "Reply with a number:\n" + options.map((o, i) => `${i + 1}. ${o.title}`).join("\n") : ""].filter(Boolean).join("\n\n");

const plain = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();

/** What a typed message means in a room. */
export type Intent =
  | { kind: "option"; option: Option }
  | { kind: "noOption"; n: number }
  | { kind: "spare"; qty: number[] }
  | { kind: "help" }
  | { kind: "unknown" };

/**
 * "2" picks the second option shown; "skip" or "skip this week" names one; "spare 1 rye" or
 * "add 2 olive" asks for spares by the start of an item's name; anything else gets the help line.
 */
export function readMessage(text: string, options: readonly Option[], items: readonly { name: string }[]): Intent {
  const s = plain(text);
  if (/^\d{1,2}$/.test(s)) {
    const n = Number(s);
    const o = n >= 1 ? options[n - 1] : undefined;
    return o ? { kind: "option", option: o } : { kind: "noOption", n };
  }
  if (s === "" || s === "help" || s === "hi" || s === "hello" || s === "menu") return { kind: "help" };
  const spare = /^(?:spare|spares|add|extra)\s+(?:(\d{1,2})\s+)?(?:an?\s+)?([a-z][a-z ]*)$/.exec(s);
  if (spare && items.length) {
    const n = spare[1] ? Number(spare[1]) : 1;
    const word = spare[2].trim();
    const i = items.findIndex((it) => { const p = plain(it.name); return p.startsWith(word) || plain(pluralName(it.name)).startsWith(word) || p.split(" ").some((w) => w.length > 2 && word.startsWith(w)); });
    if (i >= 0 && n >= 1 && n <= 12) return { kind: "spare", qty: items.map((_, j) => (j === i ? n : 0)) };
  }
  if (s.length >= 4) {
    const o = options.find((x) => plain(x.title) === s) ?? options.find((x) => plain(x.title).startsWith(s));
    if (o) return { kind: "option", option: o };
  }
  return { kind: "unknown" };
}

// ------------------------------------------------------------------ a regular's room

export interface RegularCtx {
  v: WeekView; // the week the bakery is in now (currentWeek)
  u: Usual;
  allowance: bigint;
  now: number;
  clock: Clock;
}

const uwOf = (v: WeekView, u: Usual): UsualWeek =>
  v.usuals.find((x) => x.usual.id === u.id) ?? { usual: u, skipped: false, result: "none", paid: 0n };

const pickupWords = (b: Bakery, w: number, c: Clock) =>
  `${dayName(pickupStart(b, w), c)} ${dateShort(pickupStart(b, w), c)}, ${windowWords(pickupStart(b, w), pickupEnd(b, w), c)}`;
const cutoffWords = (b: Bakery, w: number, c: Clock) => `${dayName(cutoff(b, w), c)} at ${clockTime(cutoff(b, w), c)}`;

/** "2 Country loaves every week, up to $24". */
export function usualWords(b: Bakery, u: Usual): string {
  return `${orderWords(b.items, u.qty)} ${u.every === 2 ? "every other week" : "every week"}, up to ${formatCash(u.weeklyCap)}`;
}

export interface ChatEvent { key: string; text: string; notify?: string }

/** What a regular's room says about this week, newest state only (each line once, by key). */
export function regularEvents(x: RegularCtx): ChatEvent[] {
  const { v, u, allowance, now, clock } = x;
  const b = v.bakery;
  const w = v.week.index;
  const uw = uwOf(v, u);
  const st = usualState(uw, w);
  const phase = phaseOf(b, w, now);
  const weekly = costOf(b.items, u.qty);
  const out: ChatEvent[] = [];
  const k = (s: string) => `u${u.id}:${s}`;
  out.push({
    key: k("start"),
    text: `Your usual at ${b.name}: ${usualWords(b, u)}. Each week it buys itself at the cutoff, ${cutoffWords(b, openWeek(b, now), clock)}, and I post the receipt here. Skip any week before then.`,
  });
  if (v.week.cancelled) {
    const back = uw.paid + spentOn(v, u.regular);
    out.push({ key: k(`cancel:${w}`), text: `${b.name} cancelled the bake for ${pickupWords(b, w, clock)}.${back > 0n ? ` Your ${formatCash(back)} is yours to take back.` : ""}`, notify: `${b.name} cancelled this week's bake.` });
    return out;
  }
  if (st === "on" && phase === "open") {
    out.push({ key: k(`week:${w}`), text: `This week: ${orderWords(b.items, u.qty)} for ${formatCash(weekly)}, bought ${cutoffWords(b, w, clock)} unless you skip. Pickup ${pickupWords(b, w, clock)}.` });
  }
  if (st === "skipped") out.push({ key: k(`skip:${w}`), text: `You're skipping the week of ${dateShort(pickupStart(b, w), clock)}. Nothing will be bought.` });
  if (st === "bought") {
    out.push({
      key: k(`bought:${w}`),
      text: `Receipt: ${orderWords(b.items, u.qty)}, ${formatCash(uw.paid)}, bought at the cutoff. Pickup ${pickupWords(b, w, clock)}.${weeksCovered(allowance, weekly) <= 1 ? ` Your allowance covers ${weeksCovered(allowance, weekly) === 1 ? "one more week" : "no more weeks"}: top up to keep your usual.` : ""}`,
      notify: `Your usual is bought: ${orderWords(b.items, u.qty)}, ${formatCash(uw.paid)}.`,
    });
  }
  if (st === "over-cap") out.push({ key: k(`miss:${w}`), text: `Not bought this week: ${formatCash(weekly)} is over your ${formatCash(u.weeklyCap)} limit, since the prices changed. Change your usual to carry on.`, notify: "Your usual wasn't bought this week." });
  if (st === "could-not-pay") out.push({ key: k(`miss:${w}`), text: `Not bought this week: your allowance or your CASH couldn't cover ${formatCash(weekly)}. Top up to keep your usual.`, notify: "Your usual wasn't bought this week." });
  if (st === "on" && phase !== "open") out.push({ key: k(`wait:${w}`), text: `The cutoff has passed and your usual is waiting for the week's run. ${b.name} runs it before pickup.` });
  if (v.week.baked && (st === "bought" || spentOn(v, u.regular) > 0n) && (phase === "pickup" || phase === "closed")) {
    out.push({ key: k(`baked:${w}`), text: `Out of the oven. Pickup ${pickupWords(b, w, clock)}.`, notify: `${b.name}: out of the oven.` });
  }
  if (!v.week.baked && phase === "over" && (uw.paid > 0n || spentOn(v, u.regular) > 0n)) {
    out.push({ key: k(`unbaked:${w}`), text: `${b.name} didn't mark this week as baked before pickup ended, so your ${formatCash(uw.paid + spentOn(v, u.regular))} is yours to take back.` });
  }
  if (st === "on" && phase === "open" && weeksCovered(allowance, weekly) === 0) {
    out.push({ key: k(`low:${w}`), text: `Your allowance can't cover this week's ${formatCash(weekly)}. Top up before ${cutoffWords(b, w, clock)}.`, notify: "Top up to keep your usual this week." });
  }
  return out;
}

const spentOn = (v: WeekView, who: string) => v.spares.filter((s) => s.buyer === who).reduce((a, s) => a + s.paid, 0n);

/** Whether a regular can take money back this week (cancelled, or never baked by pickup's end). */
export function canRefund(v: WeekView, who: string, now: number): boolean {
  const mine = v.usuals.filter((x) => x.usual.regular === who).reduce((a, x) => a + x.paid, 0n) + spentOn(v, who);
  if (mine === 0n) return false;
  return v.week.cancelled || (!v.week.baked && now >= pickupEnd(v.bakery, v.week.index));
}

export function regularOptions(x: RegularCtx, refunded: boolean): Option[] {
  const { v, u, now } = x;
  const b = v.bakery;
  const w = v.week.index;
  const open = openWeek(b, now);
  const opts: Option[] = [];
  if (!u.active) return [{ id: "page", title: "Open the bakery page" }];
  if (canRefund(v, u.regular, now) && !refunded) opts.push({ id: `refund:${w}`, title: "Take my money back" });
  // The week a skip can still change: the open one, when this order is due in it.
  if (isDue(u, open)) {
    const skipped = open === w ? uwOf(v, u).skipped : false;
    opts.push(skipped ? { id: `unskip:${open}`, title: "Buy it this week after all" } : { id: `skip:${open}`, title: open === w ? "Skip this week" : "Skip next week" });
  }
  const phase = phaseOf(b, w, now);
  if (!v.week.cancelled && phase !== "over" && b.items.some((_, i) => sparesLeft(v.week, i) > 0)) opts.push({ id: "spares", title: "Add a spare loaf" });
  if (v.week.baked && phase === "pickup") opts.push({ id: `here:${w}`, title: "I'm at the door" });
  opts.push({ id: "page", title: "Change or top up on the page" });
  return opts;
}

/** The spares line: what's left this week, by name and price. */
export function sparesText(v: WeekView): string {
  const left = v.bakery.items.map((it, i) => ({ it, n: sparesLeft(v.week, i) })).filter((x) => x.n > 0);
  if (!left.length) return "No spares left this week.";
  return `Spares this week: ${left.map(({ it, n }) => `${n} ${inSentence(n === 1 ? it.name : pluralName(it.name))} at ${formatCash(it.price)}`).join(", ")}. Write what you'd like, like spare 1 ${left[0].it.name.split(" ")[0].toLowerCase()}. Spares are paid now.`;
}

// ------------------------------------------------------------------ the baker's room

export interface BakerCtx { v: WeekView; now: number; clock: Clock; equipment?: Equipment }

/** The bake list in a few lines: counts per item, who skipped, what's held. */
export function bakeSummary(v: WeekView): string {
  const l = bakeList(v);
  const per = v.bakery.items.map((it, i) => ({ it, n: l.total[i] })).filter((x) => x.n > 0).map(({ it, n }) => `${n} ${inSentence(n === 1 ? it.name : pluralName(it.name))}`);
  return `${plural(l.items, "item")} to bake: ${per.join(", ") || "nothing yet"}. ${formatCash(l.held)} held.`;
}

/** Dough for the loaves that have a formula, as one line per item. */
export function doughText(v: WeekView, eq: Equipment = HOME_KIT): string {
  const l = bakeList(v);
  const plan = doughPlan(v.bakery.items.map((it, i) => ({ name: it.name, count: l.total[i], formula: formulaFor(it.name) })), eq);
  const mixed = plan.filter((p) => p.mixes.length);
  if (!mixed.length) return "";
  const lines = mixed.map((p) => `${inSentence(p.name)}, ${weightWords(p.grams)} in ${p.mixes.length === 1 ? "one mix" : `${p.mixes.length} mixes (${p.mixes.map((m) => m.loaves).join(" and ")})`}`);
  const loads = mixed.reduce((a, p) => a + p.loads.length, 0);
  return `Dough: ${lines.join("; ")}. ${plural(loads, "oven load")}.`;
}

export function bakerEvents(x: BakerCtx): ChatEvent[] {
  const { v, now, clock } = x;
  const b = v.bakery;
  const w = v.week.index;
  const l = bakeList(v);
  const phase = phaseOf(b, w, now);
  const k = (s: string) => `b${b.id}:${s}`;
  const out: ChatEvent[] = [{
    key: k("start"),
    text: `${b.name}'s bake list. Orders close ${cutoffWords(b, openWeek(b, now), clock)}; then reply 1 and every usual buys itself in one go. Pickup ${windowWords(pickupStart(b, w), pickupEnd(b, w), clock)} on ${dayName(pickupStart(b, w), clock)}s.`,
  }];
  if (v.week.cancelled) return [...out, { key: k(`cancel:${w}`), text: `You cancelled the week of ${dateShort(pickupStart(b, w), clock)}. Everyone can take their money back.` }];
  if (phase === "open") out.push({ key: k(`open:${w}`), text: `Week of ${dateShort(pickupStart(b, w), clock)}: ${plural(l.due, "usual")} due, ${l.skipped} skipped so far.` });
  if (phase !== "open" && l.toRun > 0 && phase !== "over") {
    out.push({ key: k(`run:${w}`), text: `Orders closed. ${plural(l.toRun, "usual")} to buy, ${formatCash(l.expected)} in all${l.skipped ? `; ${l.skipped} skipped` : ""}. Reply 1 to run them.`, notify: `Orders closed: ${plural(l.toRun, "usual")} to buy.` });
  }
  if (phase !== "open" && l.toRun === 0 && l.due > 0) {
    const missed = l.missed.length ? ` ${plural(l.missed.length, "usual")} couldn't pay.` : "";
    out.push({ key: k(`list:${w}`), text: `Bought. ${bakeSummary(v)}${missed} ${doughText(v, x.equipment)}`.trim() });
  }
  if (phase === "over" && v.week.baked && !v.week.paidOut && l.held > 0n) {
    out.push({ key: k(`collect:${w}`), text: `Pickup's over. ${formatCash(l.held)} is ready to collect.`, notify: `${formatCash(l.held)} ready to collect.` });
  }
  if (phase === "over" && !v.week.baked && l.held > 0n) {
    out.push({ key: k(`late:${w}`), text: `Pickup ended before you marked the week as baked, so your regulars can take their ${formatCash(l.held)} back.` });
  }
  return out;
}

export function bakerOptions(x: BakerCtx): Option[] {
  const { v, now } = x;
  const b = v.bakery;
  const w = v.week.index;
  const l = bakeList(v);
  const phase = phaseOf(b, w, now);
  const opts: Option[] = [];
  if (v.week.cancelled) return [{ id: "page", title: "Open the bake list" }];
  if (phase !== "open" && phase !== "over" && l.toRun > 0) opts.push({ id: `run:${w}`, title: `Buy this week's usuals (${l.toRun})` });
  if (phase !== "open" && phase !== "over" && !v.week.baked && l.toRun === 0) opts.push({ id: `baked:${w}`, title: "Out of the oven" });
  if (phase !== "open" && l.toRun === 0) opts.push({ id: "list", title: "Show the bake list" });
  if (phase === "over" && v.week.baked && !v.week.paidOut && l.held > 0n) opts.push({ id: `collect:${w}`, title: `Collect ${formatCash(l.held)}` });
  opts.push({ id: "page", title: "Open the bake list" });
  return opts;
}

// ------------------------------------------------------------------ what an option does

export type Decision =
  | { kind: "say"; text: string }
  | { kind: "page" }
  | { kind: "signal"; week: number }
  | { kind: "call"; call: Call; asking: string; done: string };

/** An option picked in a regular's room, checked against the week as it is now. */
export function decideRegular(o: Option, x: RegularCtx): Decision {
  const { v, u, now, clock } = x;
  const b = v.bakery;
  const [id, arg] = o.id.split(":");
  const week = Number(arg);
  switch (id) {
    case "skip":
    case "unskip": {
      if (week !== openWeek(b, now)) return { kind: "say", text: "That week has closed, so it can't change now." };
      const on = id === "skip";
      return {
        kind: "call", call: { fn: "skip", usual: u.id, week, on },
        asking: "Approve it in the Polkadot app.",
        done: on ? `Skipped: nothing will be bought for ${pickupWords(b, week, clock)}.` : `Back on: your usual buys itself ${cutoffWords(b, week, clock)}.`,
      };
    }
    case "refund":
      if (!canRefund(v, u.regular, now)) return { kind: "say", text: "There's nothing to take back this week." };
      return { kind: "call", call: { fn: "refund", bakery: b.id, week: v.week.index }, asking: "Approve taking your money back in the Polkadot app.", done: "Done: your money is back in your account." };
    case "spares": return { kind: "say", text: sparesText(v) };
    case "here": return v.week.baked ? { kind: "signal", week: v.week.index } : { kind: "say", text: "The bake isn't out of the oven yet." };
    default: return { kind: "page" };
  }
}

/** Spares asked for in words, as a call (paid now, from the same allowance). */
export function decideSpares(qty: number[], x: RegularCtx): Decision {
  const { v, now } = x;
  const b = v.bakery;
  const w = openWeek(b, now) === v.week.index || phaseOf(b, v.week.index, now) !== "over" ? v.week.index : openWeek(b, now);
  const short = b.items.findIndex((_, i) => (qty[i] ?? 0) > sparesLeft(v.week, i));
  if (short >= 0) return { kind: "say", text: sparesLeft(v.week, short) ? `Only ${sparesLeft(v.week, short)} left of the ${b.items[short].name}.` : `The ${b.items[short].name} is sold out this week.` };
  const cost = costOf(b.items, qty);
  return { kind: "call", call: { fn: "buySpares", bakery: b.id, week: w, qty }, asking: `Approve ${formatCash(cost)} in the Polkadot app.`, done: `Added: ${orderWords(b.items, qty)} for ${formatCash(cost)}, with your usual.` };
}

export function decideBaker(o: Option, x: BakerCtx): Decision {
  const { v } = x;
  const b = v.bakery;
  const [id, arg] = o.id.split(":");
  const week = Number(arg);
  const l = bakeList(v);
  switch (id) {
    case "run":
      if (week !== v.week.index || l.pending.length === 0) return { kind: "say", text: "Every usual this week has already run." };
      return { kind: "call", call: { fn: "buyUsuals", bakery: b.id, week, ids: l.pending.slice(0, 60) }, asking: `Approve buying ${plural(Math.min(60, l.pending.length), "usual")} in the Polkadot app.`, done: "" };
    case "baked":
      return { kind: "call", call: { fn: "markBaked", bakery: b.id, week }, asking: "Approve it in the Polkadot app, and your regulars hear it's out.", done: "Marked as out of the oven. Your regulars have heard." };
    case "collect":
      return { kind: "call", call: { fn: "collect", bakery: b.id, week }, asking: "Approve collecting in the Polkadot app.", done: `Collected ${formatCash(l.held)}.` };
    case "list": return { kind: "say", text: `${bakeSummary(v)} ${doughText(v, x.equipment)}`.trim() };
    default: return { kind: "page" };
  }
}

export function helpText(kind: "usual" | "bake"): string {
  return kind === "usual"
    ? "Your usual buys itself each week at the cutoff. Reply with a number to skip a week or add a spare, or write spare 1 rye."
    : "Reply 1 after the cutoff to buy every usual at once. I post the bake list and the dough when it's done.";
}

/** The week a bakery's room should talk about now. */
export const weekNow = (b: Bakery, now: number) => currentWeek(b, now);
