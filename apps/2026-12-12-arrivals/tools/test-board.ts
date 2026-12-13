// Quick checks of the pure board logic: node --experimental-strip-types tools/test-board.ts
import * as L from "../src/board.ts";
let fails = 0;
const ok = (label: string, c: boolean) => { if (!c) { fails++; console.log("FAIL", label); } else console.log("ok  ", label); };
const tz = "Europe/Malta";
// Time zones: winter (CET +1), summer (CEST +2), and a DST gap day
ok("winter to unix", L.zonedToUnix("2026-12-18", "14:05", tz) === Date.UTC(2026, 11, 18, 13, 5) / 1000);
ok("summer to unix", L.zonedToUnix("2026-07-01", "09:30", tz) === Date.UTC(2026, 6, 1, 7, 30) / 1000);
ok("new york", L.zonedToUnix("2026-12-18", "08:00", "America/New_York") === Date.UTC(2026, 11, 18, 13, 0) / 1000);
ok("tokyo next day", L.zonedToUnix("2027-01-01", "00:15", "Asia/Tokyo") === Date.UTC(2026, 11, 31, 15, 15) / 1000);
const u = L.zonedToUnix("2026-12-18", "14:05", tz)!;
ok("round trip time", L.fmtTime(u, tz) === "14:05" && L.dateInput(u, tz) === "2026-12-18");
ok("fmtDay", L.fmtDay(u, tz) === "Fri 18 Dec");
ok("dst back", L.fmtTime(L.zonedToUnix("2026-10-25", "02:30", tz)!, tz) === "02:30");
ok("bad input", L.zonedToUnix("18/12", "14:05", tz) === null);
ok("zone city", L.zoneCity("America/New_York") === "New York");
ok("valid zone", L.validZone(tz) && !L.validZone("Mars/Base"));
ok("rel words", L.relWords(u + 7800, u) === "in 2h 10m" && L.relWords(u - 1800, u) === "30 min ago" && L.relWords(u + 30, u) === "now" && L.relWords(u + 86400 * 2, u) === "in 2 days");
ok("day words", L.dayWords(u, u, tz) === "Today" && L.dayWords(u + 86400, u, tz) === "Tomorrow" && L.dayWords(u - 86400, u, tz) === "Yesterday");
// Board
const now = u;
const b = L.sampleBoard(now);
ok("sample size", b.people.length === 8);
const arr = L.rows(b.people, "arrive");
ok("arrivals sorted", arr.every((p, i) => i === 0 || p.arrive.at >= arr[i - 1].arrive.at));
ok("departures skip no time", L.rows(b.people, "leave").length === 7 && L.missingTimes(b.people, "leave").map((p) => p.name).join() === "Sam");
const r = L.rides(b.people, "arrive", now);
ok("ride group today", r.length >= 1 && r[0].people.map((p) => p.name).join() === "Priya,Jonas,Ana");
ok("ride cars and lifts", r[0].cars.map((p) => p.name).join() === "Jonas" && r[0].lifts.length === 3);
ok("ride tomorrow", r.some((g) => g.people.map((p) => p.name).join() === "Leo,You"));
ok("no ride for past maya", !r.some((g) => g.people.some((p) => p.name === "Maya")));
const c = L.counts(b.people, now);
ok("counts", c.people === 8 && c.arrived === 2 && c.coming === 6 && c.gone === 0);
ok("summary", L.summary(c) === "8 people · 2 here · 6 on the way");
ok("summary empty", L.summary(L.counts([], now)) === "Nobody has posted yet");
ok("by day", L.byDay(arr, "arrive", tz).length >= 2);
const left = b.people.map((p) => p.name === "Tom" ? { ...p, here: false } : p);
ok("left hidden", !L.rows(left, "arrive").some((p) => p.name === "Tom") && L.counts(left, now).people === 7);
// Window edge: exactly 60 min apart groups, 61 splits
const mk = (n: string, at: number, point = "Malta airport"): L.Person => ({ who: n, name: n, arrive: { at, mode: 0, by: "", point }, leave: { at: 0, mode: 0, by: "", point: "" }, flags: 0, postedAt: 0, updatedAt: 0, here: true });
ok("60 min groups", L.rides([mk("a", now + 100), mk("b", now + 100 + 3600)], "arrive", now).length === 1);
ok("61 min splits", L.rides([mk("a", now + 100), mk("b", now + 160 + 3600)], "arrive", now).length === 0);
ok("point case-insensitive", L.rides([mk("a", now + 100, "malta Airport "), mk("b", now + 200)], "arrive", now).length === 1);
ok("different places", L.rides([mk("a", now + 100, "Valletta"), mk("b", now + 200)], "arrive", now).length === 0);
ok("one person no ride", L.rides([mk("a", now + 100)], "arrive", now).length === 0);
// Text
ok("name checks", L.checkName("") !== undefined && L.checkName("x".repeat(25)) !== undefined && L.checkName(" Ana ") === undefined);
ok("byte length emoji", L.byteLength("Għarb") === 6);
ok("hash", L.boardIdFromHash("#b=12") === 12 && L.boardIdFromHash("#b=0") === null && L.boardIdFromHash("#x") === null);
ok("list words", L.listWords(["A", "B", "C"]) === "A, B and C" && L.listWords(["A", "B"]) === "A and B");
ok("known points", L.knownPoints(b.people).includes("Malta airport") && L.knownPoints(b.people).filter((p) => p.toLowerCase() === "malta airport").length === 1);
console.log(fails ? `${fails} failed` : "all passed");
process.exit(fails ? 1 : 0);
