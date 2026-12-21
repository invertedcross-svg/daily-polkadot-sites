import assert from "node:assert/strict";
import { test } from "node:test";
import fc from "fast-check";
import { dateIn, lastPeriod, midnight } from "./days.ts";

const ZONE = "America/New_York";
test("midnight follows the clock changes", () => {
  assert.equal(midnight("2026-11-23", ZONE), 1_795_410_000);
  assert.equal(midnight("2026-11-02", ZONE) - midnight("2026-11-01", ZONE), 25 * 3600);
  assert.equal(midnight("2026-03-09", ZONE) - midnight("2026-03-08", ZONE), 23 * 3600);
});
test("property: midnight is on its own date, and a second earlier is not", () => {
  fc.assert(fc.property(fc.integer({ min: 0, max: 20_000 }), fc.constantFrom(ZONE, "Europe/London", "Asia/Kolkata", "Pacific/Auckland", "UTC"), (n, zone) => {
    const date = new Date(n * 86_400_000).toISOString().slice(0, 10);
    assert.equal(dateIn(midnight(date, zone), zone), date);
    assert.notEqual(dateIn(midnight(date, zone) - 1, zone), date);
  }));
});
test("the newest stub covers two weeks that ended on a Friday", () => {
  const p = lastPeriod(1_795_410_000 + 25 * 86_400 + 50_000, ZONE);
  assert.deepEqual([dateIn(p.start, ZONE), dateIn(p.end - 1, ZONE)], ["2026-11-28", "2026-12-11"]);
});
