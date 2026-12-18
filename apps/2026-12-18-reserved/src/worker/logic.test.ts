// The chat's words and choices, with no chat and no chain: what gets posted for a guest and for the
// restaurant, once and only once, and how a typed reply picks an option.

import assert from "node:assert/strict";
import { test } from "node:test";
import { emptyRules, type Booking, type Restaurant } from "../domain/booking.ts";
import { encodeWeek, decodeWeek } from "../domain/schedule.ts";
import { cancelQuestion, cleanAlt, daySummary, emptyMemory, guestPosts, ownerPosts, parseAction, pickReply, roomOf, roomSource, when, type Memory, type ReadNote } from "./logic.ts";

// Friday 18 Dec 2026, 3:00 PM in Miami (20:00 UTC).
const NOW = Date.UTC(2026, 11, 18, 20, 0) / 1000;
const H = 3600;
const week = decodeWeek(encodeWeek([[0, 0], [1050, 1350], [1050, 1350], [1050, 1350], [1050, 1350], [1050, 1350], [1050, 1350]]));
const R: Restaurant = {
  id: 3, owner: "0x" + "aa".repeat(20), sealKey: "0x" + "11".repeat(32), name: "Cevichería Marisol", place: "Little Havana, Miami",
  timeZone: "America/New_York", week, rules: { ...emptyRules(), depositFrom: 6, depositPerGuest: 10_000_000n }, tables: [2, 2, 4, 4, 6], createdAt: NOW - 30 * 86_400,
};
const DANIEL = "0x" + "d1".repeat(20);
const tonight8 = Date.UTC(2026, 11, 19, 1, 0) / 1000; // 8:00 PM Miami, Friday

function booking(over: Partial<Booking>): Booking {
  return {
    id: 12, restaurant: 3, guest: DANIEL, start: tonight8, party: 4, table: 2, state: "booked", late: 0, coming: false,
    tableMins: 120, cutoffMins: 180, deposit: 0n, bookedAt: NOW - 600, settledAt: 0, alias: "", guestKey: "0x" + "22".repeat(32), details: "0x", ...over,
  };
}
const mark = (mem: Memory, keys: string[]) => { for (const k of keys) mem.said[k] = NOW; };
const none = new Map<number, ReadNote[]>();

test("a new booking is confirmed once, in the guest's words, and a change is posted once", () => {
  const mem = emptyMemory();
  const b = booking({});
  const first = guestPosts(mem, R, [b], none, NOW, "en");
  assert.equal(first.posts.length, 1);
  assert.match(first.posts[0].text, /^You're booked at Cevichería Marisol: tonight at 8:00 PM, table for 4\./);
  assert.deepEqual(first.posts[0].actions.map((a) => a.actionId), ["cancel:12"]);
  mark(mem, first.posts[0].keys);
  assert.equal(guestPosts(mem, R, [b], none, NOW, "en").posts.length, 0);
  const moved = guestPosts(mem, R, [{ ...b, party: 6 }], none, NOW, "en");
  assert.equal(moved.posts.length, 1);
  assert.match(moved.posts[0].text, /^Updated: Cevichería Marisol, tonight at 8:00 PM, table for 6\./);
});

test("Spanish rooms get Spanish words, with 24-hour times", () => {
  const p = guestPosts(emptyMemory(), R, [booking({})], none, NOW, "es").posts[0];
  assert.match(p.text, /^Tienes reserva en Cevichería Marisol: esta noche a las 20:00, mesa para 4\./);
  assert.equal(p.actions[0].title, "Cancelar reserva");
});

test("an old booking seen for the first time is remembered without a post", () => {
  const old = booking({ bookedAt: NOW - 5 * 86_400, start: NOW - 3 * 86_400, state: "arrived", settledAt: NOW - 3 * 86_400 });
  const r = guestPosts(emptyMemory(), R, [old], none, NOW, "en");
  assert.equal(r.posts.length, 0);
  assert.ok(r.quiet.includes("g12:new"));
});

test("the day-before reminder asks once, with options, and only for bookings made earlier", () => {
  const tomorrow = tonight8 + 86_400;
  const mem = emptyMemory();
  mark(mem, ["g12:new", `g12:at:${tomorrow}:4`]);
  const early = booking({ start: tomorrow, bookedAt: NOW - 4 * 86_400 });
  const r = guestPosts(mem, R, [early], none, NOW + 6 * H, "en");
  assert.equal(r.posts.length, 1);
  assert.match(r.posts[0].text, /^See you tomorrow at 8:00 PM at Cevichería Marisol, table for 4\. Still coming\?/);
  assert.deepEqual(r.posts[0].actions.map((a) => a.actionId), ["coming:12", "cancel:12"]);
  assert.ok(r.posts[0].notify);
  // Booked less than a day ahead: the confirmation was enough.
  const late = booking({ start: tomorrow, bookedAt: tomorrow - 20 * H });
  assert.equal(guestPosts(mem, R, [late], none, NOW + 6 * H, "en").posts.length, 0);
});

test("how the evening ended reaches the guest, deposit included", () => {
  const mem = emptyMemory();
  mark(mem, ["g12:new", `g12:at:${tonight8}:6`]);
  const b = booking({ party: 6, deposit: 60_000_000n });
  const seated = guestPosts(mem, R, [{ ...b, state: "arrived", settledAt: tonight8 }], none, tonight8 + 600, "en").posts;
  assert.match(seated[0].text, /checked in at Cevichería Marisol\. Enjoy your meal\. Your \$60 deposit is back/);
  const late = guestPosts(mem, R, [{ ...b, state: "late-cancel", settledAt: NOW }], none, NOW, "en").posts;
  assert.match(late[0].text, /less than 3 hours before, so the restaurant keeps the \$60 deposit/);
});

test("the restaurant's messages reach the guest; the guest's own don't come back", () => {
  const mem = emptyMemory();
  mark(mem, ["g12:new", `g12:at:${tonight8}:4`]);
  const notes = new Map<number, ReadNote[]>([[12, [{ fromRestaurant: false, at: NOW, text: "Can we sit outside?" }, { fromRestaurant: true, at: NOW + 60, text: "Yes, the patio is yours." }]]]);
  const r = guestPosts(mem, R, [booking({})], notes, NOW + 120, "en");
  assert.deepEqual(r.posts.map((p) => p.text), ["Cevichería Marisol: Yes, the patio is yours."]);
  assert.ok(r.quiet.includes("g12:n0"));
});

test("the owner hears of a new booking, a late notice, a cancel and a message, each once", () => {
  const mem = emptyMemory();
  const names = new Map([[12, "Daniel"]]);
  const b = booking({});
  const first = ownerPosts(mem, R, [b], none, names, new Map([[12, "Birthday, a quiet table please"]]), NOW);
  const text = first.posts.map((p) => p.text);
  assert.ok(text.includes('New booking #12 Daniel: 4 people, tonight at 8:00 PM, table 3. They wrote: "Birthday, a quiet table please"'));
  for (const p of first.posts) mark(mem, p.keys);
  const late = ownerPosts(mem, R, [{ ...b, late: 20 }], none, names, new Map(), tonight8 - H).posts;
  assert.equal(late.length, 1);
  assert.equal(late[0].text, "#12 Daniel is running 20 minutes late for 8:00 PM. Table 3 is held until 8:35 PM.");
  mark(mem, late[0].keys);
  const notes = new Map<number, ReadNote[]>([[12, [{ fromRestaurant: false, at: NOW, text: "Can we sit outside?" }]]]);
  const msg = ownerPosts(mem, R, [{ ...b, late: 20 }], notes, names, new Map(), NOW).posts;
  assert.match(msg[0].text, /^#12 Daniel \(tonight at 8:00 PM\): Can we sit outside\?$/);
  assert.deepEqual(msg[0].actions.map((a) => a.actionId), ["msg:12"]);
  mark(mem, msg[0].keys);
  const cancelled = ownerPosts(mem, R, [{ ...b, late: 20, state: "cancelled", settledAt: NOW }], notes, names, new Map(), NOW).posts;
  assert.deepEqual(cancelled.map((p) => p.text), ["#12 Daniel cancelled tonight at 8:00 PM (4 people). Table 3 is free again."]);
});

test("a table that should have arrived gets a nudge with the two answers", () => {
  const mem = emptyMemory();
  mark(mem, ["o12:new", `o12:at:${tonight8}:4:2`]);
  const r = ownerPosts(mem, R, [booking({})], none, new Map(), new Map(), tonight8 + 20 * 60).posts.filter((p) => p.actions.length);
  assert.equal(r.length, 1);
  assert.deepEqual(r[0].actions.map((a) => a.actionId), ["arrived:12", "noshow:12"]);
});

test("the restaurant's own entries don't announce themselves, and the day's list is sent once from 10 AM", () => {
  const mem = emptyMemory();
  const morning = Date.UTC(2026, 11, 18, 15, 30) / 1000; // 10:30 AM Miami
  const entry = booking({ id: 13, guest: "", guestKey: "0x" + "00".repeat(32), bookedAt: morning - 60 });
  const r = ownerPosts(mem, R, [entry, booking({ bookedAt: morning - 30 })], none, new Map([[13, "Mr Herrera"], [12, "Daniel"]]), new Map(), morning);
  const texts = r.posts.map((p) => p.text);
  assert.ok(!texts.some((t) => t.includes("#13")) || texts.some((t) => t.startsWith("Today at")));
  assert.ok(!texts.some((t) => t.startsWith("New booking #13")));
  const day = texts.find((t) => t.startsWith("Today at"));
  assert.equal(day, "Today at Cevichería Marisol: 2 bookings, 8 guests.\n\n8:00 PM  Mr Herrera, 4, table 3  #13\n8:00 PM  Daniel, 4, table 3  #12");
  for (const p of r.posts) mark(mem, p.keys);
  assert.ok(!ownerPosts(mem, R, [entry], none, new Map(), new Map(), morning + H).posts.some((p) => p.text.startsWith("Today at")));
  assert.equal(daySummary(R, [], new Map(), morning), "No bookings at Cevichería Marisol today yet.");
});

test("cancelling inside the cutoff says the deposit is kept", () => {
  const b = booking({ party: 6, deposit: 60_000_000n });
  assert.match(cancelQuestion(R, b, tonight8 - H, "en").text, /less than 3 hours away, so the restaurant keeps your \$60 deposit/);
  assert.match(cancelQuestion(R, b, NOW - 6 * H, "en").text, /^Cancel your booking for tonight at 8:00 PM, table for 6\?$/);
});

test("typed replies pick options by number, words, yes/no and time", () => {
  const offers = [
    { actionId: "book:3:1797642000:4", title: "Book 7:30 PM" },
    { actionId: "book:3:1797643800:4", title: "Book 8:00 PM" },
  ];
  assert.equal(pickReply("2", offers)?.actionId, "book:3:1797643800:4");
  assert.equal(pickReply("8:00", offers)?.actionId, "book:3:1797643800:4");
  assert.equal(pickReply("3", offers), null);
  const confirm = [{ actionId: "cancelok:12", title: "Yes, cancel it" }, { actionId: "no", title: "Keep it" }];
  assert.equal(pickReply("yes", confirm)?.actionId, "cancelok:12");
  assert.equal(pickReply("Sí", confirm)?.actionId, "cancelok:12");
  assert.equal(pickReply("no", confirm)?.actionId, "no");
  assert.equal(pickReply("keep it", confirm)?.actionId, "no");
});

test("action ids and room sources round-trip, and junk is refused", () => {
  assert.deepEqual(parseAction("book:3:1797643800:4"), { kind: "book", restaurant: 3, start: 1797643800, party: 4 });
  assert.deepEqual(parseAction("late:12:15"), { kind: "late", id: 12, mins: 15 });
  assert.equal(parseAction("book:3:x:4"), null);
  assert.equal(parseAction("drop:1"), null);
  assert.deepEqual(roomOf(roomSource("owner", 3)), { kind: "owner", restaurant: 3 });
  assert.equal(roomOf("open-chair/at/3"), null);
  assert.equal(when(tonight8 + 2 * 86_400, R.timeZone, NOW), "Sun 20 Dec at 8:00 PM");
});

test("previews are one plain line, as the app requires", () => {
  assert.equal(cleanAlt("You're booked.\n\nTue 22 Dec, 7:30 PM"), "You're booked. Tue 22 Dec, 7:30 PM");
  assert.equal(cleanAlt("A\u202eB\u2066C\tD"), "A B C D");
  assert.equal(cleanAlt("x".repeat(200)).length, 80);
  assert.equal(cleanAlt("Mesa para 4 el sábado"), "Mesa para 4 el sábado");
});
