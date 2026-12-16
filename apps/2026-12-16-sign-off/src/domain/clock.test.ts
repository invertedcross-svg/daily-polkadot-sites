import { test } from "node:test";
import assert from "node:assert/strict";
import { cityOf, days, elsewhere, progress, relative, span, when } from "./clock.ts";

const FRI_18_MALTA = Date.UTC(2026, 11, 11, 17, 0) / 1000;

test("deadlines read in the reader's zone and the other side's", () => {
  assert.equal(when(FRI_18_MALTA, "Europe/Malta"), "Fri 11 Dec, 18:00");
  assert.equal(elsewhere(FRI_18_MALTA, "Europe/Malta", "America/Toronto"), "12:00 in Toronto");
  assert.equal(elsewhere(FRI_18_MALTA, "Europe/Malta", "Europe/Malta"), null);
  assert.equal(elsewhere(FRI_18_MALTA, "Europe/Malta", undefined), null);
  assert.equal(elsewhere(Date.UTC(2026, 11, 11, 23, 30) / 1000, "Europe/Malta", "America/Chicago"), "Fri 11 Dec, 17:30 in Chicago");
  assert.equal(cityOf("America/Argentina/Buenos_Aires"), "Buenos Aires");
});

test("countdowns in words", () => {
  assert.equal(span(4 * 86_400 + 100), "4 days");
  assert.equal(span(86_400 + 3 * 3600), "1 day 3 hours");
  assert.equal(span(5 * 3600 + 10), "5 hours");
  assert.equal(span(61), "1 minute");
  assert.equal(span(-5), "under a minute");
  assert.equal(relative(100, 0), "in 1 minute");
  assert.equal(relative(0, 7200), "2 hours ago");
});

test("clock progress stays between 0 and 1", () => {
  assert.equal(progress(0, 100, -5), 0);
  assert.equal(progress(0, 100, 50), 0.5);
  assert.equal(progress(0, 100, 500), 1);
  assert.equal(progress(5, 5, 0), 1);
  assert.equal(days(0, 5 * 86_400), 5);
});
