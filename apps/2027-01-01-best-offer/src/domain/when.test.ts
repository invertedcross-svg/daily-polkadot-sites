import assert from "node:assert/strict";
import { test } from "node:test";
import { at, clock, day, dayTime, daysTo, hourOf, inline, readWhen, setDay, startOf } from "./when.ts";

const now = at(2027, 1, 1, 10, 0); // a Friday
const plain = (s: string) => s.replace(/\u00a0/g, " ");

test("days are named the way people say them", () => {
  assert.deepEqual([at(2027, 1, 1, 23), at(2027, 1, 2), at(2026, 12, 31, 23, 59), at(2027, 1, 3, 18), at(2027, 1, 7), at(2027, 1, 8), at(2026, 12, 26), at(2026, 12, 25)].map((t) => plain(day(t, now))),
    ["Today", "Tomorrow", "Yesterday", "Sunday", "Thursday", "Jan 8", "Saturday", "Dec 25"]);
  assert.equal(plain(dayTime(at(2027, 1, 3, 18), now)), "Sunday, 6 pm");
  assert.equal(plain(inline(at(2027, 1, 2, 9, 30), now)), "tomorrow, 9:30 am");
  assert.deepEqual([0, 12, 13].map((h) => plain(clock(at(2027, 1, 1, h)))), ["midnight", "noon", "1 pm"]);
});

test("a day picked keeps its hour, over the end of a month too", () => {
  const t = setDay(at(2027, 1, 30, 10), 3, 18);
  assert.deepEqual([daysTo(t, at(2027, 1, 30, 10)), hourOf(t), plain(day(t, now))], [3, 18, "Feb 2"]);
  assert.equal(startOf(now, 0), at(2027, 1, 1));
});

test("a day typed in the chat", () => {
  const read = (s: string) => readWhen(s, now);
  assert.deepEqual(["Sunday 6 pm", "sun, 6pm", "Friday", "tomorrow at 9:30 am", "Jan 14 17:00", "dec 25", "today 12 pm"].map(read),
    [at(2027, 1, 3, 18), at(2027, 1, 3, 18), at(2027, 1, 1, 18), at(2027, 1, 2, 9, 30), at(2027, 1, 14, 17), at(2027, 12, 25, 18), at(2027, 1, 1, 12)]);
  assert.deepEqual(["", "soon", "Sunday 25", "today 9 am", "Sunday 13 pm", "Sunday around six"].map(read), [null, null, null, null, null, null]);
  assert.equal(readWhen("friday 9 am", now), at(2027, 1, 8, 9)); // this morning has passed
});
