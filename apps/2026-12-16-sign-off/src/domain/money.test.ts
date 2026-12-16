import { test } from "node:test";
import assert from "node:assert/strict";
import fc from "fast-check";
import { dollars, kickoffOf, MAX_AMOUNT, parseDollars, cash, UNIT, split } from "./money.ts";

test("parses the amounts people type", () => {
  assert.equal(parseDollars("600"), 600n * UNIT);
  assert.equal(parseDollars("$ 1,250"), 1250n * UNIT);
  assert.equal(parseDollars("12.5"), 1250n * UNIT / 100n);
  assert.equal(parseDollars("12,50"), 1250n * UNIT / 100n);
  for (const bad of ["", "0", "-5", "1.234", "abc", "1e5", "12.", "$"]) assert.equal(parseDollars(bad), null, bad);
});

test("formats dollars and CASH", () => {
  assert.equal(dollars(600n * UNIT), "$600");
  assert.equal(dollars(1250n * UNIT), "$1,250");
  assert.equal(dollars(1250n * UNIT / 100n), "$12.50");
  assert.equal(cash(600n * UNIT), "600 CASH");
  assert.equal(cash(1n), "0.000001 CASH");
});

test("dollars round-trip through parseDollars for any cent amount", () => {
  fc.assert(fc.property(fc.integer({ min: 1, max: 99_999_999 }), (cents) => {
    const p = BigInt(cents) * (UNIT / 100n);
    assert.equal(parseDollars(dollars(p)), p);
  }));
});

test("kickoff and rest always add up, and the kickoff never exceeds half", () => {
  fc.assert(fc.property(fc.bigInt({ min: 1n, max: MAX_AMOUNT }), fc.integer({ min: 0, max: 5000 }), (amount, bps) => {
    const { kickoff, rest } = split(amount, bps);
    assert.equal(kickoff + rest, amount);
    assert.ok(kickoff >= 0n && kickoff * 2n <= amount);
    assert.equal(kickoff, kickoffOf(amount, bps));
  }));
});
