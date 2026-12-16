import { test } from "node:test";
import assert from "node:assert/strict";
import fc from "fast-check";
import { parsePas, toUnits, toPlanck, money, PLANCK_PER_PAS } from "./money.ts";

test("parsing whole and decimal PAS is exact", () => {
  assert.equal(parsePas("6"), 6n * PLANCK_PER_PAS);
  assert.equal(parsePas("6.5"), 65_000_000_000n);
  assert.equal(parsePas("0,25"), 2_500_000_000n);
  assert.equal(parsePas("0.0000000001"), 1n);
  for (const bad of ["", "-1", "1.00000000001", "abc", "1e3", "1.2.3"]) assert.equal(parsePas(bad), null, bad);
});

test("contract units round-trip to planck", () => {
  fc.assert(fc.property(fc.bigInt({ min: 0n, max: 10n ** 22n }), (p) => assert.equal(toPlanck(toUnits(p)), p)));
});

test("money reads back what was typed", () => {
  fc.assert(fc.property(fc.integer({ min: 0, max: 99_999 }), fc.integer({ min: 0, max: 9999 }), (w, f) => {
    const typed = `${w}.${String(f).padStart(4, "0")}`;
    const shown = money(parsePas(typed)!).replace(/,/g, "").replace(" PAS", "");
    assert.equal(parsePas(shown), parsePas(typed));
  }));
  assert.equal(money(60_000_000_000n), "6 PAS");
  assert.equal(money(65_000_000_000n, "EUR"), "€6.50");
  assert.equal(money(60_000_000_000n, "EUR"), "€6");
});
