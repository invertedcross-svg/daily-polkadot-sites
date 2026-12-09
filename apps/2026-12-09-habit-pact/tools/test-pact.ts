import assert from "node:assert/strict";
import * as P from "../src/pact.ts";

// marks and streaks
const m = P.bits("1101110");
assert.equal(P.doneCount(m, 6), 5);
assert.equal(P.currentStreak(m, 6, false), 3); // today (6) open, days 3-5 done
assert.equal(P.currentStreak(P.withDay(m, 6), 6, false), 4);
assert.equal(P.currentStreak(m, 6, true), 0); // over: last day missed
assert.equal(P.bestStreak(m, 6), 3);
assert.equal(P.currentStreak(0n, 0, false), 0);
assert.equal(P.currentStreak(P.bits("1"), 0, false), 1);
// big day numbers
const late = P.withDay(0n, 65);
assert.ok(P.isDone(late, 65) && !P.isDone(late, 64) && !P.isDone(late, -1));
assert.equal(P.doneCount(late, 65), 1);

// local days and offsets
const t = Date.UTC(2026, 11, 9, 23, 30) / 1000; // 23:30 UTC
assert.equal(P.localDay(t, 0), Math.floor(t / 86400));
assert.equal(P.localDay(t, 60), Math.floor(t / 86400) + 1); // already 00:30 in Malta
assert.equal(P.localDay(t, -300), Math.floor(t / 86400));
assert.equal(P.secondsToNextDay(t, 0), 1800);
assert.equal(P.secondsToNextDay(t, 60), 86400 - 1800);
assert.equal(P.offsetLabel(60), "UTC+1");
assert.equal(P.offsetLabel(-330), "UTC−5:30");
assert.equal(P.offsetLabel(0), "UTC");
assert.equal(P.fmtWait(59), "1 min");
assert.equal(P.fmtWait(3600), "1 h");
assert.equal(P.fmtWait(3600 * 5 + 720), "5 h 12 min");

// weeks
assert.deepEqual(P.weeks(7), [[0, 1, 2, 3, 4, 5, 6]]);
assert.equal(P.weeks(66).length, 10);
assert.deepEqual(P.weeks(66).at(-1), [63, 64, 65]);
assert.deepEqual(P.weeks(3), [[0, 1, 2]]);

// drafts
assert.equal(P.checkDraft({ habit: "  ", days: 7, name: "Sam" }).ok, false);
assert.equal(P.checkDraft({ habit: "Walk", days: 7, name: "" }).ok, false);
assert.equal(P.checkDraft({ habit: "Walk", days: 7, name: "Sam" }).ok, true);
assert.equal(P.checkDraft({ habit: "Walk", days: 2, name: "Sam" }).ok, false);
assert.ok(P.checkHabit("é".repeat(31))); // 62 bytes
assert.equal(P.checkHabit("é".repeat(30)), undefined);
assert.deepEqual(P.toArgs({ habit: " Read   10 pages ", days: 14, name: " Sam " }, 60), { habit: "Read 10 pages", days: 14, offset: 60, name: "Sam" });

// sample, verdicts, standings
const now = Date.UTC(2026, 11, 9, 9) / 1000;
const s = P.samplePact(now, 60);
assert.equal(P.dayIndex(s), 9);
assert.equal(P.isOver(s), false);
assert.equal(P.doneToday(s), 2);
assert.equal(P.verdict(s), "2 of 4 have marked day 10.");
const s2 = P.applyMark(s, 3);
assert.equal(P.doneToday(s2), 3);
const st = P.standings(s2);
assert.equal(st[3].streak, 9); assert.equal(st[3].name, "Sam");
assert.equal(st[3].today, true);
assert.equal(st[1].streak, 2);
assert.equal(st[0].thread, "madder");
const over = { ...s, today: s.startDay + 21 };
assert.equal(P.isOver(over), true);
assert.equal(P.doneToday(over), 0);
assert.match(P.verdict(over), /^Finished\. Together you kept \d+ of 84 days/);
const solo = { ...s, members: [s.members[0]] };
assert.match(P.verdict(solo), /Share the link/);

// hash
assert.equal(P.pactIdFromHash("#p=12"), 12);
assert.equal(P.pactIdFromHash("#p=0"), null);
assert.equal(P.pactIdFromHash("#p=abc"), null);
assert.equal(P.fmtDay(P.dayDate({ startDay: Math.floor(Date.UTC(2026, 11, 9) / 864e5) }, 0), { day: "numeric", month: "short" }).includes("Dec"), true);
console.log("pact logic: all checks passed");
