import assert from "node:assert/strict";
import { test } from "node:test";
import { clockTime, date, day, time, wall, when, word } from "./words.ts";

const NY = "America/New_York", TONIGHT = 1_797_895_440 + 360;

test("times are the teacher's, whatever zone the phone is in", () => {
  const before = process.env.TZ;
  for (const tz of ["Asia/Tokyo", "America/New_York", "UTC"]) {
    process.env.TZ = tz;
    assert.equal(time(NY, TONIGHT), "6:30\u00a0pm");
    assert.equal(day(NY, TONIGHT), "Mon, Dec\u00a021");
    assert.equal(when(NY, TONIGHT, TONIGHT - 8 * 3600), "tonight");
    assert.equal(when(NY, TONIGHT, TONIGHT - 86_400), "tomorrow");
    assert.equal(when(NY, TONIGHT + 14 * 86_400, TONIGHT), "Mon, Jan\u00a04");
  }
  if (before === undefined) delete process.env.TZ; else process.env.TZ = before;
});

test("a wall time in a zone, over a change of clocks", () => {
  const oct = 1_791_216_000; // noon on October 5, New York on summer time
  const at = wall(NY, oct, 28, 18 * 60 + 30);
  assert.equal(at.weekday, 1);
  assert.equal(`${date(NY, at.start)} ${time(NY, at.start)}`, "Nov\u00a02 6:30\u00a0pm");
  assert.equal(wall(NY, TONIGHT, 0, 18 * 60 + 30).start, TONIGHT);
  assert.equal(clockTime(18 * 60 + 30), "6:30\u00a0pm");
  assert.equal(clockTime(5), "12:05\u00a0am");
});

test("numbers read as words up to twelve", () => assert.deepEqual([0, 9, 12, 13].map(word), ["None", "Nine", "Twelve", "13"]));
