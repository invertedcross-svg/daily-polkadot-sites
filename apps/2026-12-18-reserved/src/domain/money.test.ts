import { test } from "node:test";
import assert from "node:assert/strict";
import fc from "fast-check";
import { UNIT, cash, dollars, parseDollars, share, short } from "./money.ts";

test("parses dollar amounts people type", () => {
  assert.equal(parseDollars("400"), 400n * UNIT);
  assert.equal(parseDollars("$1,250.5"), 1_250_500_000n);
  assert.equal(parseDollars(" 12.05 "), 12_050_000n);
  for (const bad of ["", "0", "-4", "1.234", "abc", "1e3", "2000000"]) assert.equal(parseDollars(bad), null, bad);
});

test("shows dollars, short figures and exact CASH", () => {
  assert.equal(dollars(400n * UNIT), "$400");
  assert.equal(dollars(12_500_000n), "$12.50");
  assert.equal(short(18_000n * UNIT), "$18k");
  assert.equal(short(2_600n * UNIT), "$2.6k");
  assert.equal(short(950n * UNIT), "$950");
  assert.equal(cash(1n), "0.000001 CASH");
  assert.equal(share(1n, 0n), 0);
});

test("any whole-cent amount survives a round trip through the words", () => {
  fc.assert(fc.property(fc.integer({ min: 1, max: 99_999_999 }), (cents) => {
    const units = BigInt(cents) * (UNIT / 100n);
    assert.equal(parseDollars(dollars(units)), units);
  }));
});
