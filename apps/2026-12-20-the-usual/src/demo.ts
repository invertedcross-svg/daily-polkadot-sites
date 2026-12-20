// Demo mode: the scenario in PRODUCT.md, played on the in-memory club the same way every time.
// Small Hours Bakery (Ines, Somerville) has baked every Saturday since 7 November; 34 regulars hold
// usuals. The demo opens on Wednesday 23 December, 6 pm, the week of Saturday 26 December: Theo
// has added an olive loaf, June is skipping Christmas week, Sam (a neighbour) has bought two
// spare country loaves. "Skip ahead to Thursday" runs the cutoff: 31 usuals buy themselves,
// Leo's allowance has run out, and the bake list is final at 57 items and $736.

import { FakeClub } from "./chain/fake.ts";
import { bakeList, cutoff, pickupEnd, pickupStart, type Bakery } from "./domain/club.ts";
import { UNIT } from "./domain/money.ts";

const $ = (dollars: number) => BigInt(Math.round(dollars * 100)) * (UNIT / 100n);
const addr = (n: number) => `0x${(0xa11ce000 + n).toString(16).padStart(40, "0")}`;

export const INES = addr(0);
export const SAM = addr(99);
/** The week of Saturday 26 December: the bakery's eighth bake. */
export const DEMO_WEEK = 7;
/** Saturday 7 November 2026, 9 am in Somerville (UTC-5): the first pickup. */
const FIRST_PICKUP = Date.UTC(2026, 10, 7, 14, 0, 0) / 1000;
const CUTOFF_BEFORE = 37 * 3600; // Thursday 8 pm
const PICKUP = 2 * 3600; // 9 to 11 am
/** Somerville's clock for every time the demo shows. */
export const DEMO_CLOCK = { offsetMin: -300 };

export const MENU = [
  { name: "Country loaf", price: $(12), spares: 4 },
  { name: "Seeded rye", price: $(13), spares: 2 },
  { name: "Olive and rosemary", price: $(14), spares: 2 },
  { name: "Bun box", price: $(16), spares: 0 },
];

interface Regular { name: string; qty: number[]; every?: 1 | 2; cap?: number; weeksAllowed?: number }

// The six the scenario names, then 28 more whose orders make Monday's list: 30 country, 12 rye, 8 olive, 6 bun boxes.
const NAMED: Regular[] = [
  { name: "Mira", qty: [1, 0, 0, 0], cap: 12 },
  { name: "Theo", qty: [1, 1, 0, 0], cap: 25 },
  { name: "June", qty: [0, 0, 1, 0], cap: 14 },
  { name: "Leo", qty: [1, 0, 0, 0], cap: 12, weeksAllowed: 7 },
  { name: "Rosa", qty: [2, 0, 0, 0], every: 2, cap: 24 },
  { name: "Kofi", qty: [1, 0, 0, 0], cap: 12 },
];
const OTHERS = ["Ada", "Ben", "Cleo", "Dev", "Elsie", "Finn", "Gus", "Hana", "Ivo", "Jo", "Kit", "Lena", "Max", "Nell", "Omar", "Pia", "Quinn", "Ray", "Sol", "Tess", "Uma", "Vic", "Wren", "Xavi", "Yara", "Zed", "Ana", "Bo"];
const SHAPES: number[][] = [
  ...Array.from({ length: 4 }, () => [0, 0, 0, 1]),
  ...Array.from({ length: 2 }, () => [1, 0, 0, 1]),
  ...Array.from({ length: 7 }, () => [1, 0, 1, 0]),
  ...Array.from({ length: 9 }, () => [1, 1, 0, 0]),
  ...Array.from({ length: 2 }, () => [0, 1, 0, 0]),
  ...Array.from({ length: 4 }, () => [2, 0, 0, 0]),
];
export const REGULARS: Regular[] = [...NAMED, ...OTHERS.map((name, i) => ({ name, qty: SHAPES[i] }))];

export interface Demo {
  club: FakeClub;
  bakery: Bakery;
  /** Display names by address (the chain keeps none). */
  names: Map<string, string>;
  who: Record<"ines" | "mira" | "theo" | "june" | "leo" | "kofi" | "sam", string>;
  usualOf: Map<string, number>;
}

/** Runs a past week the way Ines does: buy the usuals at the cutoff, bake, hand over, collect. */
function playWeek(c: FakeClub, b: Bakery, w: number, everyone: string[]) {
  c.setNow(cutoff(b, w) + 60);
  const ids = Array.from({ length: REGULARS.length }, (_, i) => i + 1);
  c.as(INES).apply({ fn: "buyUsuals", bakery: b.id, week: w, ids }, INES);
  c.setNow(pickupStart(b, w) - 20 * 60);
  c.apply({ fn: "markBaked", bakery: b.id, week: w }, INES);
  c.setNow(pickupStart(b, w) + 30 * 60);
  c.apply({ fn: "handOver", bakery: b.id, week: w, who: everyone.slice(0, 30) }, INES);
  c.setNow(pickupEnd(b, w) + 60);
  c.apply({ fn: "collect", bakery: b.id, week: w }, INES);
}

/** The scenario as it stands on Wednesday 23 December, 6 pm in Somerville. */
export function buildDemo(): Demo {
  const c = new FakeClub(FIRST_PICKUP - 6 * 86_400); // Sunday 1 November: Ines writes the bakery
  c.mint(INES, 0n);
  const id = c.apply({ fn: "openBakery", name: "Small Hours Bakery", items: MENU, firstPickup: FIRST_PICKUP, pickupLength: PICKUP, cutoffBefore: CUTOFF_BEFORE }, INES)!;
  const names = new Map<string, string>([[INES, "Ines"], [SAM, "Sam"]]);
  const usualOf = new Map<string, number>();
  const everyone: string[] = [];
  REGULARS.forEach((r, i) => {
    const who = addr(i + 1);
    names.set(who, r.name);
    everyone.push(who);
    c.mint(who, $(600));
    const weekly = MENU.reduce((s, it, j) => s + it.price * BigInt(r.qty[j]), 0n);
    const cap = r.cap ? $(r.cap) : weekly;
    const allowance = r.weeksAllowed ? weekly * BigInt(r.weeksAllowed) : weekly * 12n;
    const u = c.apply({ fn: "join", bakery: id, qty: r.qty, every: r.every ?? 1, weeklyCap: cap, allowance }, who)!;
    usualOf.set(who, u);
  });
  const who = { ines: INES, mira: addr(1), theo: addr(2), june: addr(3), leo: addr(4), kofi: addr(6), sam: SAM };
  c.mint(SAM, $(60));
  c.allow(SAM, $(60));
  const b0: Bakery = { id, baker: INES, name: "Small Hours Bakery", firstPickup: FIRST_PICKUP, pickupLength: PICKUP, cutoffBefore: CUTOFF_BEFORE, items: MENU.map((m) => ({ ...m })), usualCount: REGULARS.length };
  // Thanksgiving week (28 November): Mira and June were away.
  const skips = new Map<string, number[]>([[who.mira, [3]], [who.june, [3]]]);
  for (const [w2, weeks] of skips) for (const w of weeks) {
    c.setNow(cutoff(b0, w) - 3 * 86_400);
    c.apply({ fn: "skip", usual: usualOf.get(w2)!, week: w, on: true }, w2);
  }
  for (let w = 0; w < DEMO_WEEK; w++) playWeek(c, b0, w, everyone);
  // This week, by Wednesday evening.
  c.setNow(cutoff(b0, DEMO_WEEK) - 2 * 86_400); // Tuesday 8 pm
  c.apply({ fn: "buySpares", bakery: id, week: DEMO_WEEK, qty: [0, 0, 1, 0] }, who.theo);
  c.apply({ fn: "skip", usual: usualOf.get(who.june)!, week: DEMO_WEEK, on: true }, who.june);
  c.apply({ fn: "buySpares", bakery: id, week: DEMO_WEEK, qty: [2, 0, 0, 0] }, SAM);
  c.setNow(cutoff(b0, DEMO_WEEK) - 26 * 3600); // Wednesday 6 pm
  c.as(who.mira);
  return { club: c, bakery: b0, names, who, usualOf };
}

/** Thursday 8 pm: Ines taps "Buy this week's usuals". */
export async function demoThursday(d: Demo) {
  const c = d.club;
  const me = c.me();
  c.setNow(cutoff(d.bakery, DEMO_WEEK) + 90);
  const list = bakeList(await c.week(d.bakery.id, DEMO_WEEK));
  for (let i = 0; i < list.pending.length; i += 60) c.apply({ fn: "buyUsuals", bakery: d.bakery.id, week: DEMO_WEEK, ids: list.pending.slice(i, i + 60) }, INES);
  c.as(me);
  c.onChange?.();
}

/** Saturday 8:40 am: out of the oven. 9:12, Mira says she's here and Ines hands her bag over. */
export async function demoSaturday(d: Demo) {
  const c = d.club;
  const me = c.me();
  c.setNow(pickupStart(d.bakery, DEMO_WEEK) - 20 * 60);
  c.apply({ fn: "markBaked", bakery: d.bakery.id, week: DEMO_WEEK }, INES);
  c.setNow(pickupStart(d.bakery, DEMO_WEEK) + 12 * 60);
  await c.signal({ kind: "here", bakery: d.bakery.id, week: DEMO_WEEK, who: d.who.mira, name: "Mira" });
  c.apply({ fn: "handOver", bakery: d.bakery.id, week: DEMO_WEEK, who: [d.who.mira] }, INES);
  c.as(me);
  c.onChange?.();
}

/** 11 am: the window closes with Kofi's bag on the shelf, and Ines collects the morning's money. */
export async function demoClose(d: Demo) {
  const c = d.club;
  const me = c.me();
  const v = await c.week(d.bakery.id, DEMO_WEEK);
  const came = bakeList(v).lines.map((l) => l.who).filter((w) => w !== d.who.kofi);
  c.setNow(pickupEnd(d.bakery, DEMO_WEEK) - 10 * 60);
  for (let i = 0; i < came.length; i += 60) c.apply({ fn: "handOver", bakery: d.bakery.id, week: DEMO_WEEK, who: came.slice(i, i + 60) }, INES);
  c.setNow(pickupEnd(d.bakery, DEMO_WEEK) + 60);
  c.apply({ fn: "collect", bakery: d.bakery.id, week: DEMO_WEEK }, INES);
  c.as(me);
  c.onChange?.();
}
