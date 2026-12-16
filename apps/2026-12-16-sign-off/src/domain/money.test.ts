import { test } from "node:test";
import assert from "node:assert/strict";
import fc from "fast-check";
import { euros, kickoffOf, MAX_PLANCK, parseEuros, pas, PLANCK_PER_PAS, split } from "./money.ts";

test("parses the amounts people type", () => {
  assert.equal(parseEuros("600"), 600n * PLANCK_PER_PAS);
  assert.equal(parseEuros("€ 1,250"), 1250n * PLANCK_PER_PAS);
  assert.equal(parseEuros("12.5"), 1250n * PLANCK_PER_PAS / 100n);
  assert.equal(parseEuros("12,50"), 1250n * PLANCK_PER_PAS / 100n);
  for (const bad of ["", "0", "-5", "1.234", "abc", "1e5", "12.", "€"]) assert.equal(parseEuros(bad), null, bad);
});

test("formats euros and PAS", () => {
  assert.equal(euros(600n * PLANCK_PER_PAS), "€600");
  assert.equal(euros(1250n * PLANCK_PER_PAS), "€1,250");
  assert.equal(euros(1250n * PLANCK_PER_PAS / 100n), "€12.50");
  assert.equal(pas(600n * PLANCK_PER_PAS), "600 PAS");
  assert.equal(pas(1n), "0.0000000001 PAS");
});

test("euros round-trip through parseEuros for any cent amount", () => {
  fc.assert(fc.property(fc.integer({ min: 1, max: 99_999_999 }), (cents) => {
    const p = BigInt(cents) * (PLANCK_PER_PAS / 100n);
    assert.equal(parseEuros(euros(p)), p);
  }));
});

test("kickoff and rest always add up, and the kickoff never exceeds half", () => {
  fc.assert(fc.property(fc.bigInt({ min: 1n, max: MAX_PLANCK }), fc.integer({ min: 0, max: 5000 }), (amount, bps) => {
    const { kickoff, rest } = split(amount, bps);
    assert.equal(kickoff + rest, amount);
    assert.ok(kickoff >= 0n && kickoff * 2n <= amount);
    assert.equal(kickoff, kickoffOf(amount, bps));
  }));
});
