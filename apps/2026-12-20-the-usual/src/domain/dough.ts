// The dough plan: Thursday night's bake list turned into what to mix and how to load the oven.
//
// Baker's percentages (the Bread Bakers Guild of America's formula convention): every ingredient
// is a percentage of the flour's weight, flour being 100%. A loaf of `grams` of dough with a
// formula summing to S% needs grams * 100 / S of flour. The plan scales each loaf's dough by the
// count and a process loss (dough left in the bowl and on the bench), splits it into the fewest
// mixes that fit the mixer, with loaf counts per mix as even as possible (no mix differs from
// another of the same dough by more than one loaf), and loads the oven the same way: the fewest
// loads that fit its deck, as even as possible, one dough per load because each bakes at its own
// heat and time. Every gram is rounded up, so the plan never comes out short.
//
// Guarantees, each a property in dough.test.ts:
// - every loaf is in exactly one mix and one oven load;
// - no mix is heavier than the mixer takes, and no load holds more than the oven;
// - no plan with one mix (or load) fewer would fit;
// - within a dough, mix sizes and load sizes differ by at most one loaf;
// - each mix's ingredients add up to at least its dough, and never more than 1 g per ingredient over.

export interface Formula {
  /** Dough per piece, in grams (a loaf, or a tray's worth). */
  grams: number;
  /** Baker's percentages, flour first at 100. */
  parts: { name: string; pct: number }[];
}

export interface PlanLine { name: string; count: number; formula: Formula | null }

export interface Equipment {
  /** The most dough one mix can hold, in grams (a 20-quart mixer holds about 12 kg of bread dough). */
  mixerGrams: number;
  /** Loaves per oven load. */
  ovenSlots: number;
  /** Extra dough for what stays in the bowl and on the bench, e.g. 0.02. */
  loss: number;
}

export interface Mix { loaves: number; grams: number; ingredients: { name: string; grams: number }[] }
export interface DoughPlan {
  name: string;
  count: number;
  /** Dough needed in total, loss included, in grams (rounded up). */
  grams: number;
  mixes: Mix[];
  loads: number[];
  /** A single loaf heavier than the mixer: nothing can be planned. */
  tooBig: boolean;
}

/** n split into k parts as evenly as possible, larger parts first: split(16, 3) = [6, 5, 5]. */
export function split(n: number, k: number): number[] {
  if (k <= 0) return [];
  const base = Math.floor(n / k), extra = n % k;
  return Array.from({ length: k }, (_, i) => base + (i < extra ? 1 : 0));
}

/** The dough for `loaves` pieces, loss included, rounded up to the gram. */
export const doughFor = (loaves: number, f: Formula, loss: number) => Math.ceil(loaves * f.grams * (1 + loss) - 1e-9);

/** Ingredients for `grams` of dough by baker's percentages, each rounded up to the gram. */
export function ingredients(grams: number, f: Formula): { name: string; grams: number }[] {
  const sum = f.parts.reduce((s, p) => s + p.pct, 0);
  if (sum <= 0) return [];
  return f.parts.map((p) => ({ name: p.name, grams: Math.ceil((grams * p.pct) / sum - 1e-9) }));
}

/** The fewest mixes whose largest (most loaves) still fits the mixer, or 0 when one loaf doesn't fit. */
export function mixesNeeded(count: number, f: Formula, eq: Equipment): number {
  if (count <= 0) return 0;
  if (doughFor(1, f, eq.loss) > eq.mixerGrams) return 0;
  // Start from the weight bound and step up until the largest part fits (at most a step or two).
  let k = Math.max(1, Math.ceil(doughFor(count, f, eq.loss) / eq.mixerGrams));
  while (doughFor(Math.ceil(count / k), f, eq.loss) > eq.mixerGrams) k++;
  return k;
}

export function planLine(line: PlanLine, eq: Equipment): DoughPlan {
  const { name, count, formula } = line;
  if (!formula || count <= 0) return { name, count, grams: 0, mixes: [], loads: [], tooBig: false };
  const loads = split(count, Math.ceil(count / Math.max(1, eq.ovenSlots)));
  const k = mixesNeeded(count, formula, eq);
  if (k === 0) return { name, count, grams: doughFor(count, formula, eq.loss), mixes: [], loads, tooBig: true };
  const mixes = split(count, k).map((loaves) => {
    const grams = doughFor(loaves, formula, eq.loss);
    return { loaves, grams, ingredients: ingredients(grams, formula) };
  });
  return { name, count, grams: mixes.reduce((s, m) => s + m.grams, 0), mixes, loads, tooBig: false };
}

export function doughPlan(lines: readonly PlanLine[], eq: Equipment): DoughPlan[] {
  return lines.filter((l) => l.count > 0).map((l) => planLine(l, eq));
}

/** "34.7 kg", "860 g". */
export function weightWords(grams: number): string {
  if (grams < 1000) return `${Math.round(grams)} g`;
  const kg = Math.round(grams / 100) / 10;
  return `${kg.toFixed(kg % 1 === 0 ? 0 : 1)} kg`;
}

/** A country sourdough, the sample bakery's: 78% water, 20% levain, 2% salt. */
export const COUNTRY: Formula = { grams: 900, parts: [{ name: "Flour", pct: 100 }, { name: "Water", pct: 78 }, { name: "Levain", pct: 20 }, { name: "Salt", pct: 2 }] };
export const RYE: Formula = { grams: 950, parts: [{ name: "Flour", pct: 100 }, { name: "Water", pct: 85 }, { name: "Levain", pct: 25 }, { name: "Seeds", pct: 30 }, { name: "Salt", pct: 2.2 }] };
export const OLIVE: Formula = { grams: 900, parts: [{ name: "Flour", pct: 100 }, { name: "Water", pct: 75 }, { name: "Levain", pct: 20 }, { name: "Olives", pct: 25 }, { name: "Salt", pct: 2 }] };

/** A home microbakery's kit: a 16 kg spiral mixer and a deck oven that takes 12 loaves. */
export const HOME_KIT: Equipment = { mixerGrams: 16_000, ovenSlots: 12, loss: 0.02 };

/** The formula a menu item's name points to, or null for things that aren't a loaf (buns, cookies). */
export function formulaFor(name: string): Formula | null {
  const n = name.toLowerCase();
  if (/\brye\b/.test(n)) return RYE;
  if (/\bolive/.test(n)) return OLIVE;
  if (/\b(country|sourdough|loaf|boule|batard|bread|wheat|miche)\b/.test(n)) return COUNTRY;
  return null;
}
