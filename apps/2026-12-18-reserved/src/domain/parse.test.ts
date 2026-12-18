import { test } from "node:test";
import assert from "node:assert/strict";
import fc from "fast-check";
import { langOf, parse, parseDay, parseLate, parseParty, parseTime, resolveDay } from "./parse.ts";

test("Daniel's first message: a table for four on Saturday at 8", () => {
  assert.deepEqual(parse("table for 4 sat 8pm"), { kind: "book", party: 4, day: { weekday: 5 }, minute: 1200 });
  assert.deepEqual(parse("Hi! Do you have a table for four tomorrow at 7:30?"), { kind: "book", party: 4, day: { offset: 1 }, minute: 1170 });
  assert.deepEqual(parse("2 people tonight 9"), { kind: "book", party: 2, day: { offset: 0 }, minute: null });
  assert.deepEqual(parse("can I book for 19 dec"), { kind: "book", party: null, day: { month: 12, day: 19 }, minute: null });
});

test("the same in Spanish", () => {
  assert.deepEqual(parse("Hola, mesa para 4 el sábado a las 8"), { kind: "book", party: 4, day: { weekday: 5 }, minute: 1200 });
  assert.deepEqual(parse("¿Tienen sitio mañana a las 20:30? Somos 3"), { kind: "book", party: 3, day: { offset: 1 }, minute: 1230 });
  assert.deepEqual(parse("reserva para dos el viernes a las 9 y media"), { kind: "book", party: 2, day: { weekday: 4 }, minute: 1290 });
  assert.equal(langOf("mesa para 4 el sábado"), "es");
  assert.equal(langOf("table for 4 sat"), "en");
});

test("changes, lateness, cancelling, confirming", () => {
  assert.deepEqual(parse("make it 6"), { kind: "party", party: 6 });
  assert.deepEqual(parse("ahora somos 6"), { kind: "party", party: 6 });
  assert.deepEqual(parse("we're 5 now"), { kind: "party", party: 5 });
  assert.deepEqual(parse("can we do 9pm instead"), { kind: "time", day: null, minute: 1260 });
  assert.deepEqual(parse("late 15"), { kind: "late", mins: 15 });
  assert.deepEqual(parse("running 20 min late, sorry!"), { kind: "late", mins: 20 });
  assert.deepEqual(parse("llegamos 15 min tarde"), { kind: "late", mins: 15 });
  assert.deepEqual(parse("running late"), { kind: "late", mins: 15 });
  assert.deepEqual(parse("cancel"), { kind: "cancel" });
  assert.deepEqual(parse("lo siento, no podemos ir"), { kind: "cancel" });
  assert.deepEqual(parse("1"), { kind: "pick", n: 1 });
  assert.deepEqual(parse("yes"), { kind: "coming" });
  assert.deepEqual(parse("Sí"), { kind: "coming" });
});

test("anything else is a message for the restaurant", () => {
  assert.deepEqual(parse("It's my mum's birthday, could you bring a candle?"), { kind: "message", text: "It's my mum's birthday, could you bring a candle?" });
  assert.equal(parse("¿Tienen opciones sin gluten?").kind, "message");
  assert.equal(parse("We'll be there in the afternoon, is that fine with the stroller").kind, "message");
});

test("restaurant commands", () => {
  assert.deepEqual(parse("today", true), { kind: "today" });
  assert.deepEqual(parse("arrived 12", true), { kind: "arrived", id: 12 });
  assert.deepEqual(parse("no-show #14", true), { kind: "no-show", id: 14 });
  assert.deepEqual(parse("reply 9 Of course, we'll bring one with the tres leches.", true), { kind: "reply", id: 9, text: "Of course, we'll bring one with the tres leches." });
  assert.deepEqual(parse("cancel 3", true), { kind: "restaurant-cancel", id: 3 });
  assert.equal(parse("arrived 12").kind, "message"); // guests don't get restaurant commands
});

test("times", () => {
  assert.equal(parseTime("8pm"), 1200);
  assert.equal(parseTime("8:30 PM"), 1230);
  assert.equal(parseTime("20:30"), 1230);
  assert.equal(parseTime("12pm"), 720);
  assert.equal(parseTime("11am"), 660);
  assert.equal(parseTime("a las 9"), 1260);
  assert.equal(parseTime("at 7"), 1140);
  assert.equal(parseTime("noon"), 720);
  assert.equal(parseTime("no time here"), null);
});

test("party sizes don't swallow times, and days resolve forward", () => {
  assert.equal(parseParty("for 8pm"), null);
  assert.equal(parseParty("para las 8"), null);
  assert.equal(parseParty("table for two"), 2);
  assert.equal(parseLate("i'll be there later"), null);
  assert.deepEqual(parseDay("el domingo"), { weekday: 6 });
  // Friday 18 Dec 2026 (weekday 4)
  assert.equal(resolveDay({ weekday: 5 }, "2026-12-18", 4), "2026-12-19");
  assert.equal(resolveDay({ weekday: 4 }, "2026-12-18", 4), "2026-12-18");
  assert.equal(resolveDay({ offset: 1 }, "2026-12-31", 3), "2027-01-01");
  assert.equal(resolveDay({ month: 1, day: 2 }, "2026-12-18", 4), "2027-01-02");
});

test("parse never throws, and a message keeps the guest's words", () => {
  fc.assert(fc.property(fc.string({ maxLength: 200 }), (s) => {
    const r = parse(s);
    assert.ok(r.kind);
    if (r.kind === "message") assert.equal(r.text, s.trim().slice(0, 500));
    if (r.kind === "late") assert.ok(r.mins >= 5 && r.mins <= 45);
    if (r.kind === "book" && r.party !== null) assert.ok(r.party >= 1 && r.party <= 40);
    const t = parseTime(s);
    if (t !== null) assert.ok(t >= 0 && t < 1440);
  }), { numRuns: 2000 });
});

test("any time written as h:mm am/pm reads back to the same minute", () => {
  fc.assert(fc.property(fc.integer({ min: 0, max: 1439 }), (minute) => {
    const h = Math.floor(minute / 60);
    const mm = String(minute % 60).padStart(2, "0");
    assert.equal(parseTime(`${h % 12 === 0 ? 12 : h % 12}:${mm} ${h < 12 ? "am" : "pm"}`), minute);
    assert.equal(parseTime(`${String(h).padStart(2, "0")}:${mm}`), h >= 1 && h <= 11 ? minute + 720 : minute);
  }));
});
