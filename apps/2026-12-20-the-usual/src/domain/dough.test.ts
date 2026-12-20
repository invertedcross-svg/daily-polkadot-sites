import { test } from "node:test";
import assert from "node:assert/strict";
import fc from "fast-check";
import { COUNTRY, OLIVE, RYE, doughFor, doughPlan, ingredients, mixesNeeded, planLine, split, weightWords, type Equipment, type Formula } from "./dough.ts";

// Small Hours Bakery: a 16 kg mixer, a deck oven that takes 12 loaves, 2% process loss.
const EQ: Equipment = { mixerGrams: 16_000, ovenSlots: 12, loss: 0.02 };

test("Saturday 26 December: 31 country, 12 rye, 8 olive and 6 bun boxes", () => {
  const plan = doughPlan([
    { name: "Country loaf", count: 31, formula: COUNTRY },
    { name: "Seeded rye", count: 12, formula: RYE },
    { name: "Olive and rosemary", count: 8, formula: OLIVE },
    { name: "Bun box", count: 6, formula: null },
  ], EQ);
  const country = plan[0];
  assert.deepEqual(country.mixes.map((m) => m.loaves), [16, 15]);
  assert.deepEqual(country.loads, [11, 10, 10]);
  assert.equal(country.mixes[0].grams, 14_688);
  assert.deepEqual(country.mixes[0].ingredients, [
    { name: "Flour", grams: 7344 }, { name: "Water", grams: 5729 }, { name: "Levain", grams: 1469 }, { name: "Salt", grams: 147 },
  ]);
  assert.equal(weightWords(country.grams), "28.5 kg");
  assert.deepEqual(plan[1].mixes.map((m) => m.loaves), [12]);
  assert.deepEqual(plan[2].loads, [8]);
  // Buns have no formula here: counted, not mixed or loaded with the bread.
  assert.deepEqual(plan[3].mixes, []);
  assert.deepEqual(plan[3].loads, []);
  const loads = plan.reduce((s, p) => s + p.loads.length, 0);
  assert.equal(loads, 5);
});

test("split: as even as possible, larger first, adds up", () => {
  assert.deepEqual(split(16, 3), [6, 5, 5]);
  assert.deepEqual(split(10, 2), [5, 5]);
  assert.deepEqual(split(1, 1), [1]);
  assert.deepEqual(split(0, 0), []);
  fc.assert(fc.property(fc.integer({ min: 0, max: 500 }), fc.integer({ min: 1, max: 60 }), (n, k) => {
    const parts = split(n, k);
    assert.equal(parts.length, k);
    assert.equal(parts.reduce((a, b) => a + b, 0), n);
    assert.ok(Math.max(...parts) - Math.min(...parts) <= 1);
  }));
});

test("edge cases: nothing to bake, a loaf too big for the mixer, one loaf", () => {
  assert.deepEqual(doughPlan([{ name: "Country loaf", count: 0, formula: COUNTRY }], EQ), []);
  const huge = planLine({ name: "Giant", count: 3, formula: { grams: 20_000, parts: [{ name: "Flour", pct: 100 }] } }, EQ);
  assert.equal(huge.tooBig, true);
  assert.deepEqual(huge.mixes, []);
  assert.equal(mixesNeeded(3, { grams: 20_000, parts: [{ name: "Flour", pct: 100 }] }, EQ), 0);
  const one = planLine({ name: "Country loaf", count: 1, formula: COUNTRY }, EQ);
  assert.deepEqual(one.mixes.map((m) => m.loaves), [1]);
  assert.deepEqual(one.loads, [1]);
  assert.deepEqual(ingredients(100, { grams: 1, parts: [] }), []);
  assert.equal(weightWords(860), "860 g");
  assert.equal(weightWords(12_000), "12 kg");
  assert.equal(weightWords(34_740), "34.7 kg");
});

const formula = fc.record({
  grams: fc.integer({ min: 80, max: 2_000 }),
  parts: fc.tuple(
    fc.integer({ min: 50, max: 100 }), fc.integer({ min: 0, max: 30 }), fc.integer({ min: 1, max: 40 }),
  ).map(([water, levain, salt10]) => [
    { name: "Flour", pct: 100 }, { name: "Water", pct: water }, { name: "Levain", pct: levain }, { name: "Salt", pct: salt10 / 10 },
  ]),
}) as fc.Arbitrary<Formula>;
const equipment = fc.record({
  mixerGrams: fc.integer({ min: 2_000, max: 60_000 }),
  ovenSlots: fc.integer({ min: 1, max: 40 }),
  loss: fc.integer({ min: 0, max: 8 }).map((x) => x / 100),
});

test("property: every loaf mixed once and loaded once, nothing over the mixer or the oven, balanced", () => {
  fc.assert(fc.property(fc.integer({ min: 1, max: 400 }), formula, equipment, (count, f, eq) => {
    const p = planLine({ name: "Dough", count, formula: f }, eq);
    if (p.tooBig) {
      assert.ok(doughFor(1, f, eq.loss) > eq.mixerGrams);
      return;
    }
    assert.equal(p.mixes.reduce((s, m) => s + m.loaves, 0), count);
    assert.equal(p.loads.reduce((s, n) => s + n, 0), count);
    for (const m of p.mixes) assert.ok(m.grams <= eq.mixerGrams, `mix ${m.grams} g over ${eq.mixerGrams} g`);
    for (const n of p.loads) assert.ok(n <= eq.ovenSlots);
    const sizes = p.mixes.map((m) => m.loaves);
    assert.ok(Math.max(...sizes) - Math.min(...sizes) <= 1);
    assert.ok(Math.max(...p.loads) - Math.min(...p.loads) <= 1);
  }), { numRuns: 400 });
});

test("property: the fewest mixes and loads that fit", () => {
  fc.assert(fc.property(fc.integer({ min: 1, max: 400 }), formula, equipment, (count, f, eq) => {
    const p = planLine({ name: "Dough", count, formula: f }, eq);
    if (p.tooBig) return;
    const k = p.mixes.length;
    if (k > 1) {
      // With one mix fewer, the largest mix would be over the mixer.
      assert.ok(doughFor(Math.ceil(count / (k - 1)), f, eq.loss) > eq.mixerGrams);
    }
    assert.equal(p.loads.length, Math.ceil(count / eq.ovenSlots));
  }), { numRuns: 400 });
});

test("property: each mix's ingredients cover its dough, at most 1 g over per ingredient", () => {
  fc.assert(fc.property(fc.integer({ min: 1, max: 200 }), formula, equipment, (count, f, eq) => {
    const p = planLine({ name: "Dough", count, formula: f }, eq);
    for (const m of p.mixes) {
      const sum = m.ingredients.reduce((s, i) => s + i.grams, 0);
      assert.ok(sum >= m.grams, `ingredients ${sum} g under dough ${m.grams} g`);
      assert.ok(sum <= m.grams + m.ingredients.length);
      // Flour is 100 parts: the other ingredients keep their baker's percentage to within a gram.
      const flour = m.ingredients[0].grams;
      const total = f.parts.reduce((s, x) => s + x.pct, 0);
      assert.ok(Math.abs(flour - (m.grams * 100) / total) <= 1);
    }
    assert.ok(p.grams >= count * f.grams, "the plan never comes out short of the loaves themselves");
  }), { numRuns: 300 });
});

test("the largest real bake: 700 loaves in one go", () => {
  const p = planLine({ name: "Country loaf", count: 700, formula: COUNTRY }, EQ);
  assert.equal(p.mixes.reduce((s, m) => s + m.loaves, 0), 700);
  assert.ok(p.mixes.every((m) => m.grams <= EQ.mixerGrams));
  assert.equal(p.loads.length, 59);
});
