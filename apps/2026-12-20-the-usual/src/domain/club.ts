// The bread club's rules, as the contract keeps them, with no SDK, no DOM and no clock of its own
// (time is always passed in, in unix seconds). The page, the chat worker and the tests share it.
//
// A bakery has a weekly schedule: week w's pickup starts at firstPickup + w * 7 days, lasts
// pickupLength, and its orders close cutoffBefore seconds earlier. A usual is a standing order:
// what to buy, every week or every other week from its start week, and a weekly cap. At each
// cutoff the standing orders run: each due, unskipped one buys inside its cap and leaves a result.

export type Hex = `0x${string}`;
export const WEEK = 7 * 86_400;
export const MAX_ITEMS = 6;
export const MAX_QTY = 12;
/** Standing orders run in one transaction (TheUsual.MAX_RUN). */
export const MAX_RUN = 60;

export interface Item { name: string; price: bigint; spares: number }

export interface Bakery {
  id: number;
  baker: string; // lower-case H160
  name: string;
  firstPickup: number;
  pickupLength: number;
  cutoffBefore: number;
  items: Item[];
  usualCount: number;
}

export type Result = "none" | "bought" | "over-cap" | "could-not-pay";
export const RESULTS: readonly Result[] = ["none", "bought", "over-cap", "could-not-pay"];

export interface Usual {
  id: number;
  regular: string; // lower-case H160
  bakery: number;
  qty: number[]; // one count per menu item
  every: 1 | 2;
  startWeek: number;
  weeklyCap: bigint;
  active: boolean;
}

export interface Week {
  index: number;
  cancelled: boolean;
  baked: boolean;
  paidOut: boolean;
  bought: number;
  held: bigint;
  refunded: bigint;
  spares: number[];
  sparesSold: number[];
}

/** A standing order as it stands for one week. */
export interface UsualWeek { usual: Usual; skipped: boolean; result: Result; paid: bigint }

/** Spares one person bought for one week. */
export interface SpareOrder { buyer: string; qty: number[]; paid: bigint }

/** Everything a screen or a room needs about one bakery's week. */
export interface WeekView {
  bakery: Bakery;
  week: Week;
  usuals: UsualWeek[]; // every standing order at the bakery, with this week's skip and result
  spares: SpareOrder[];
  handedOver: string[]; // lower-case H160s ticked off the pickup list
}

// ------------------------------------------------------------------ the schedule

export const pickupStart = (b: Pick<Bakery, "firstPickup">, w: number) => b.firstPickup + w * WEEK;
export const pickupEnd = (b: Pick<Bakery, "firstPickup" | "pickupLength">, w: number) => pickupStart(b, w) + b.pickupLength;
export const cutoff = (b: Pick<Bakery, "firstPickup" | "cutoffBefore">, w: number) => pickupStart(b, w) - b.cutoffBefore;

/** The first week whose orders are still open at `now` (as the contract's openWeek). */
export function openWeek(b: Pick<Bakery, "firstPickup" | "cutoffBefore">, now: number): number {
  const first = b.firstPickup - b.cutoffBefore;
  if (now < first) return 0;
  return Math.floor((now - first) / WEEK) + 1;
}

/** The week a screen should show: the one being picked up (from its cutoff to its pickup's end), else the open one. */
export function currentWeek(b: Pick<Bakery, "firstPickup" | "cutoffBefore" | "pickupLength">, now: number): number {
  const open = openWeek(b, now);
  if (open > 0 && now < pickupEnd(b, open - 1)) return open - 1;
  return open;
}

export type Phase = "open" | "closed" | "pickup" | "over";

/** Where a week stands at `now`: orders open, closed (before pickup), pickup running, or over. */
export function phaseOf(b: Pick<Bakery, "firstPickup" | "cutoffBefore" | "pickupLength">, w: number, now: number): Phase {
  if (now < cutoff(b, w)) return "open";
  if (now < pickupStart(b, w)) return "closed";
  if (now < pickupEnd(b, w)) return "pickup";
  return "over";
}

export function isDue(u: Pick<Usual, "startWeek" | "every">, w: number): boolean {
  if (w < u.startWeek) return false;
  return (w - u.startWeek) % u.every === 0;
}

// ------------------------------------------------------------------ money

/** What a list of counts costs at the menu's prices. */
export function costOf(items: readonly Item[], qty: readonly number[]): bigint {
  let total = 0n;
  for (let i = 0; i < items.length; i++) total += BigInt(qty[i] ?? 0) * items[i].price;
  return total;
}

/** How many more weeks an allowance covers at a weekly cost (0 when it can't cover one). */
export function weeksCovered(allowance: bigint, weekly: bigint): number {
  if (weekly <= 0n) return 0;
  const n = allowance / weekly;
  return n > 1000n ? 1000 : Number(n);
}

// ------------------------------------------------------------------ a standing order's week

export type UsualState =
  | "not-due" // ended, not started, or an off week of an every-other-week order
  | "skipped"
  | "on" // due and not yet run
  | "bought"
  | "over-cap"
  | "could-not-pay";

export function usualState(uw: UsualWeek, w: number): UsualState {
  if (uw.result === "bought") return "bought";
  if (uw.result === "over-cap") return "over-cap";
  if (uw.result === "could-not-pay") return "could-not-pay";
  if (!uw.usual.active || !isDue(uw.usual, w)) return "not-due";
  return uw.skipped ? "skipped" : "on";
}

// ------------------------------------------------------------------ the bake list

export interface ListLine {
  who: string; // H160
  usual: number | null; // the standing order, or null for spares only
  qty: number[];
  paid: bigint;
  state: UsualState | "spares";
  handedOver: boolean;
}

export interface BakeList {
  /** Per item: loaves from standing orders still on or bought, and spares sold. */
  fromUsuals: number[];
  fromSpares: number[];
  total: number[];
  items: number; // everything to bake
  /** Standing orders: due this week, skipped, still to run, bought, not bought. */
  due: number;
  skipped: number;
  toRun: number;
  bought: number;
  notBought: number;
  /** CASH: held (bought and spares paid), and still to come from orders that haven't run. */
  held: bigint;
  expected: bigint;
  /** The pickup list: everyone with something to collect. */
  lines: ListLine[];
  /** Standing orders that didn't buy (over their cap, or short of CASH or allowance). */
  missed: ListLine[];
  /** Ids of the standing orders still to run, in order. */
  pending: number[];
}

export function bakeList(v: WeekView): BakeList {
  const n = v.bakery.items.length;
  const zero = () => Array.from({ length: n }, () => 0);
  const fromUsuals = zero();
  const fromSpares = zero();
  const lines: ListLine[] = [];
  const missed: ListLine[] = [];
  const pending: number[] = [];
  const over = new Set(v.handedOver.map((x) => x.toLowerCase()));
  let due = 0, skipped = 0, toRun = 0, bought = 0, notBought = 0;
  let held = 0n, expected = 0n;
  for (const uw of v.usuals) {
    const st = usualState(uw, v.week.index);
    if (st === "not-due") continue;
    due++;
    const qty = v.bakery.items.map((_, i) => uw.usual.qty[i] ?? 0);
    const line: ListLine = { who: uw.usual.regular, usual: uw.usual.id, qty, paid: uw.paid, state: st, handedOver: over.has(uw.usual.regular) };
    if (st === "skipped") { skipped++; continue; }
    if (st === "over-cap" || st === "could-not-pay") { notBought++; missed.push(line); continue; }
    for (let i = 0; i < n; i++) fromUsuals[i] += qty[i];
    if (st === "bought") { bought++; held += uw.paid; }
    else { toRun++; pending.push(uw.usual.id); expected += costOf(v.bakery.items, qty); }
    lines.push(line);
  }
  for (const s of v.spares) {
    const qty = v.bakery.items.map((_, i) => s.qty[i] ?? 0);
    if (qty.every((q) => q === 0)) continue;
    for (let i = 0; i < n; i++) fromSpares[i] += qty[i];
    held += s.paid;
    const mine = lines.find((l) => l.who === s.buyer);
    if (mine) {
      for (let i = 0; i < n; i++) mine.qty[i] += qty[i];
      mine.paid += s.paid;
    } else {
      lines.push({ who: s.buyer, usual: null, qty, paid: s.paid, state: "spares", handedOver: over.has(s.buyer) });
    }
  }
  const total = fromUsuals.map((x, i) => x + fromSpares[i]);
  return {
    fromUsuals, fromSpares, total, items: total.reduce((a, b) => a + b, 0),
    due, skipped, toRun, bought, notBought, held, expected, lines, missed, pending,
  };
}

/** Spares still for sale of one item this week. */
export const sparesLeft = (w: Week, i: number) => Math.max(0, (w.spares[i] ?? 0) - (w.sparesSold[i] ?? 0));

// ------------------------------------------------------------------ the punch card

export type SlotState = "bought" | "skipped" | "missed" | "off" | "next" | "ahead" | "ended";

export interface Slot { week: number; at: number; state: SlotState }

/**
 * A standing order's card: `size` slots, one per week from the card's first week, each with its
 * pickup time and what happened or will happen. Past and present weeks come from the results;
 * later weeks are "ahead" while the allowance covers them. The card shown is the one holding the
 * current week (cards turn over every `size` weeks from the order's start).
 */
export function card(
  b: Pick<Bakery, "firstPickup" | "cutoffBefore" | "pickupLength">,
  u: Usual,
  weeks: ReadonlyMap<number, { skipped: boolean; result: Result }>,
  now: number,
  size = 8,
): Slot[] {
  const cur = currentWeek(b, now);
  const from = u.startWeek + Math.floor(Math.max(0, cur - u.startWeek) / size) * size;
  const slots: Slot[] = [];
  for (let w = from; w < from + size; w++) {
    const at = pickupStart(b, w);
    const r = weeks.get(w);
    let state: SlotState;
    if (r?.result === "bought") state = "bought";
    else if (r?.result === "over-cap" || r?.result === "could-not-pay") state = "missed";
    else if (!isDue(u, w)) state = "off";
    else if (r?.skipped) state = "skipped";
    else if (!u.active) state = "ended";
    else if (w < cur || (w === cur && now >= cutoff(b, w))) state = "missed"; // closed without buying
    else if (w === cur || w === openWeek(b, now)) state = "next";
    else state = "ahead";
    slots.push({ week: w, at, state });
  }
  return slots;
}

/** The next week this standing order will buy in (skips and off weeks passed over), or null. */
export function nextBuy(b: Pick<Bakery, "firstPickup" | "cutoffBefore">, u: Usual, skippedWeeks: ReadonlySet<number>, now: number): number | null {
  if (!u.active) return null;
  for (let w = Math.max(openWeek(b, now), u.startWeek); w < Math.max(openWeek(b, now), u.startWeek) + 60; w++) {
    if (isDue(u, w) && !skippedWeeks.has(w)) return w;
  }
  return null;
}

// ------------------------------------------------------------------ words

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Times are shown in the bakery's own clock: its offset from UTC in minutes (Somerville is -300). */
export interface Clock { offsetMin: number }

const shift = (t: number, c: Clock) => new Date((t + c.offsetMin * 60) * 1000);

export function dayName(t: number, c: Clock) { return DAYS[shift(t, c).getUTCDay()]; }
export function dateShort(t: number, c: Clock) { const d = shift(t, c); return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`; }
/** "9 am", "8 pm", "9:30 am", "noon". */
export function clockTime(t: number, c: Clock) {
  const d = shift(t, c);
  const h = d.getUTCHours(), m = d.getUTCMinutes();
  if (h === 12 && m === 0) return "noon";
  const hh = h % 12 === 0 ? 12 : h % 12;
  return `${hh}${m ? `:${String(m).padStart(2, "0")}` : ""} ${h < 12 ? "am" : "pm"}`;
}
/** "9 to 11 am", "11 am to 1 pm". */
export function windowWords(start: number, end: number, c: Clock) {
  const a = clockTime(start, c), z = clockTime(end, c);
  const sameHalf = (a.endsWith("am") && z.endsWith("am")) || (a.endsWith("pm") && z.endsWith("pm"));
  return sameHalf ? `${a.replace(/ (am|pm)$/, "")} to ${z}` : `${a} to ${z}`;
}

/** A menu name inside a sentence: "Country loaf" -> "country loaf" (a name in capitals, like "BLT", stays). */
export const inSentence = (name: string) => (/^[A-Z][a-z]/.test(name) ? name[0].toLowerCase() + name.slice(1) : name);

/** "1 country loaf", "2 country loaves and 1 seeded rye", "nothing". */
export function orderWords(items: readonly Item[], qty: readonly number[]): string {
  const parts = items.map((it, i) => ({ it, n: qty[i] ?? 0 })).filter((x) => x.n > 0).map(({ it, n }) => `${n} ${inSentence(n === 1 ? it.name : pluralName(it.name))}`);
  if (parts.length === 0) return "nothing";
  return parts.length === 1 ? parts[0] : `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`;
}

/** "Country loaf" -> "Country loaves", "Morning buns" stays, "Seeded rye" and "Olive and rosemary" stay (loaf names). */
export function pluralName(name: string): string {
  if (/loaf$/i.test(name)) return name.replace(/loaf$/i, (m) => (m[0] === "L" ? "Loaves" : "loaves"));
  if (/ (and|with|&) /i.test(name) || /(s|rye|bread|focaccia|sourdough|challah|rosemary)$/i.test(name)) return name;
  if (/(x|ch|sh)$/i.test(name)) return name + "es";
  return /[^aeiou]y$/i.test(name) ? name.slice(0, -1) + "ies" : name + "s";
}

export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
