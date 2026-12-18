import { test } from "node:test";
import assert from "node:assert/strict";
import fc from "fast-check";
import { addDays, dayKey, decodeWeek, encodeWeek, hoursText, local, slotsOn, weekdayOf, type Week } from "./schedule.ts";

const ZONES = ["America/Los_Angeles", "Europe/Malta", "Asia/Kolkata", "Asia/Kathmandu", "Australia/Lord_Howe", "Pacific/Chatham", "UTC", "America/St_Johns"];
const andre: Week = [[0, 0], [600, 1140], [600, 1140], [600, 1140], [600, 1140], [540, 1020], [0, 0]];

test("a week round-trips through the contract's packed form", () => {
  fc.assert(fc.property(fc.array(fc.tuple(fc.integer({ min: 0, max: 1440 }), fc.integer({ min: 0, max: 1440 })), { minLength: 7, maxLength: 7 }), (raw) => {
    const week = raw.map(([a, b]) => [Math.min(a, b), Math.max(a, b)] as [number, number]);
    assert.deepEqual(decodeWeek(encodeWeek(week)), week);
  }));
});

test("Andre's Thursday in Oakland: 10:00 AM to 7:00 PM in half hours", () => {
  const s = slotsOn("2026-12-17", andre, "America/Los_Angeles", 30);
  assert.equal(s.length, 18);
  assert.equal(local(s[0], "America/Los_Angeles").minute, 600);
  assert.equal(local(s[17], "America/Los_Angeles").minute, 1110);
  assert.deepEqual(slotsOn("2026-12-20", andre, "America/Los_Angeles", 30), []); // Sunday
});

test("daylight saving: the spring-forward hour has no slots and the fall-back hour has two of each", () => {
  const allDay: Week = Array.from({ length: 7 }, () => [0, 1440] as [number, number]);
  assert.equal(slotsOn("2026-03-08", allDay, "America/Los_Angeles", 60).length, 23);
  assert.equal(slotsOn("2026-11-01", allDay, "America/Los_Angeles", 60).length, 25);
  assert.equal(slotsOn("2026-11-02", allDay, "America/Los_Angeles", 60).length, 24);
});

test("India's half-hour offset with hourly slots starts on the half hour", () => {
  const s = slotsOn("2026-12-18", andre, "Asia/Kolkata", 60);
  assert.ok(s.length > 0);
  for (const t of s) assert.equal(local(t, "Asia/Kolkata").minute % 60, 30);
});

test("every slot is on the contract's grid, inside the hours, on the right local day, in order", () => {
  fc.assert(fc.property(
    fc.constantFrom(...ZONES),
    fc.constantFrom(15, 20, 30, 60),
    fc.integer({ min: 0, max: 3000 }),
    fc.integer({ min: 0, max: 1440 }), fc.integer({ min: 0, max: 1440 }),
    (tz, mins, dayOffset, a, b) => {
      const key = addDays("2026-01-01", dayOffset);
      const week: Week = Array.from({ length: 7 }, () => [Math.min(a, b), Math.max(a, b)] as [number, number]);
      const s = slotsOn(key, week, tz, mins);
      for (let i = 0; i < s.length; i++) {
        assert.equal(s[i] % (mins * 60), 0);
        assert.equal(dayKey(s[i], tz), key);
        const m = local(s[i], tz).minute;
        assert.ok(m >= Math.min(a, b) && m + mins <= Math.max(a, b), `${tz} ${key} ${m}`);
        if (i) assert.ok(s[i] > s[i - 1]);
      }
      assert.ok(s.length <= Math.ceil(1500 / mins));
    },
  ), { numRuns: 300 });
});

test("weekdays and day arithmetic agree with the calendar", () => {
  assert.equal(weekdayOf("2026-12-18"), 4); // Friday
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
  fc.assert(fc.property(fc.integer({ min: -2000, max: 2000 }), (n) => {
    assert.equal(weekdayOf(addDays("2026-12-14", n)), ((n % 7) + 7) % 7);
  }));
});

test("hours read as runs of equal days", () => {
  assert.equal(hoursText(andre), "Tue to Fri, 10:00 AM to 7:00 PM; Sat, 9:00 AM to 5:00 PM");
});
