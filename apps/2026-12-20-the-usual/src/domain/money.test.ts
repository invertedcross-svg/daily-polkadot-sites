import { test } from "node:test";
import assert from "node:assert/strict";
import fc from "fast-check";
import { CASH_DECIMALS, UNIT, exactCash, formatCash, parseDollars } from "./money.ts";

test("dollars for people: whole dollars bare, cents when there are some, never rounded", () => {
  assert.equal(CASH_DECIMALS, 6);
  assert.equal(UNIT, 1_000_000n);
  assert.equal(formatCash(44_000_000n), "$44");
  assert.equal(formatCash(30_800_000n), "$30.80");
  assert.equal(formatCash(6_600_000n), "$6.60");
  assert.equal(formatCash(10_000n), "$0.01");
  assert.equal(formatCash(1_234_500_000n), "$1,234.50");
  assert.equal(formatCash(1_000_000_000_000n), "$1,000,000");
  assert.equal(formatCash(0n), "$0");
  assert.equal(formatCash(1n), "$0.000001");
  assert.equal(formatCash(7_333_335n), "$7.333335");
  assert.equal(formatCash(1_234_500n), "$1.2345");
  assert.equal(formatCash(-2_500_000n), "-$2.50");
});

test("exact CASH for the review sheet", () => {
  assert.equal(exactCash(30_800_000n), "30.800000 CASH");
  assert.equal(exactCash(0n), "0.000000 CASH");
  assert.equal(exactCash(1n), "0.000001 CASH");
  assert.equal(exactCash(1_234_500_000n), "1,234.500000 CASH");
});

test("parses what a host types for the entry", () => {
  assert.equal(parseDollars("2"), 2_000_000n);
  assert.equal(parseDollars("2.5"), 2_500_000n);
  assert.equal(parseDollars("$2.50"), 2_500_000n);
  assert.equal(parseDollars(" 0.75 "), 750_000n);
  assert.equal(parseDollars("$ 2"), 2_000_000n);
  assert.equal(parseDollars("0"), 0n);
  assert.equal(parseDollars(".5"), 500_000n);
  assert.equal(parseDollars("2."), 2_000_000n);
  assert.equal(parseDollars("1,234.50"), 1_234_500_000n);
  assert.equal(parseDollars("0.000001"), 1n);
  for (const bad of ["", " ", "$", ".", "-2", "-$2", "$-2", "2.0000001", "abc", "1e3", "2,5", "1,23", "12,34,567", "2 50", "$$2", "2.5.0", "0x10", "Infinity", "NaN"]) {
    assert.equal(parseDollars(bad), null, JSON.stringify(bad));
  }
});

test("whatever is shown parses back to the same amount", () => {
  fc.assert(fc.property(fc.oneof(fc.bigInt({ min: 0n, max: 10_000_000n }), fc.bigInt({ min: 0n, max: 10n ** 15n })), (u) => {
    assert.equal(parseDollars(formatCash(u)), u);
    assert.equal(parseDollars(exactCash(u).replace(" CASH", "")), u);
    const decimals = (formatCash(u).split(".")[1] ?? "").length;
    assert.ok(decimals === 0 || (decimals >= 2 && decimals <= 6));
    if (u % 10_000n === 0n) assert.ok(decimals === 0 || decimals === 2);
  }), { numRuns: 400 });
});

test("parseDollars never throws and never gives a negative amount", () => {
  fc.assert(fc.property(fc.string({ unit: fc.constantFrom("0", "1", "9", ".", ",", "$", " ", "-", "e", "x"), maxLength: 14 }), (s) => {
    const v = parseDollars(s);
    assert.ok(v === null || v >= 0n);
  }), { numRuns: 400 });
});
