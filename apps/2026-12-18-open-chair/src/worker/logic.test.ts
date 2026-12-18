// The product chat, end to end against the demo chair: what Andre's room and each client's room
// say as bookings move, and what their numbered options do.

import { test } from "node:test";
import assert from "node:assert/strict";
import { FakeChain } from "../chain/fake.ts";
import type { ChairView } from "../chain/types.ts";
import { Demo, MOMENTS, NAMES, PEOPLE, type Stage } from "../demo.ts";
import { WINDOW } from "../domain/chair.ts";
import { UNIT } from "../domain/money.ts";
import { Bot, type ChatLike, type Payload } from "./bot.ts";
import { answer, emptyMemory, freeSlots, optionsText, parseAction, pick, pickReply, postsFor, prune, roomOf, roomSource, viewWindow, type Memory, type Post } from "./logic.ts";

class FakeChat implements ChatLike {
  rooms: { source: string; name: string }[] = [];
  sent: { roomId: string; text: string; actions: string[]; titles: string[] }[] = [];
  async registerRoom(r: { roomIdSource: string; name: string }) { this.rooms.push({ source: r.roomIdSource, name: r.name }); return { roomId: "room-" + r.roomIdSource }; }
  async sendMessage(roomId: string, p: Payload) {
    const text = p.tag === "Text" ? p.value.text : p.value.text ?? "";
    const acts = p.tag === "Actions" ? p.value.actions : [];
    this.sent.push({ roomId, text, actions: acts.map((a) => a.actionId), titles: acts.map((a) => a.title) });
    return { messageId: String(this.sent.length) };
  }
  last() { return this.sent[this.sent.length - 1]; }
  texts() { return this.sent.map((s) => s.text); }
}

class MemKV { m = new Map<string, string>(); async get<T>(k: string) { const v = this.m.get(k); return v ? (JSON.parse(v) as T) : null; } async set(k: string, v: unknown) { this.m.set(k, JSON.stringify(v)); } }

async function demo(stage: Stage) {
  const d = await Demo.start(stage);
  d.chain.delay = 0;
  return d.chain;
}

async function viewAs(c: FakeChain, who: string): Promise<ChairView> {
  c.as(who);
  const chair = await c.chair(0);
  const { from, count } = viewWindow(chair, c.now());
  const v = await c.view(0, from, count);
  for (const b of await c.myBookings(who)) if (b.chair === 0 && !v.bookings.has(b.id)) v.bookings.set(b.id, b);
  return v;
}

async function postsAs(c: FakeChain, who: string, mem: Memory = emptyMemory(), opened = false) {
  return postsFor(mem, await viewAs(c, who), who, c.now(), NAMES, opened);
}

function bot(c: FakeChain, opts: { chairs?: number[]; canSign?: boolean; store?: MemKV } = {}) {
  const chat = new FakeChat();
  const opened: number[] = [];
  const notices: { text: string; at: number | null; chair: number }[] = [];
  const store = opts.store ?? new MemKV();
  const b = new Bot({
    chat, store, icon: "icon.png", names: () => NAMES,
    backend: async () => c, chairs: async () => opts.chairs ?? [],
    canSign: opts.canSign === undefined ? undefined : () => !!opts.canSign,
    openPage: async (id) => { opened.push(id); }, notify: async (n) => { notices.push(n); },
  });
  return { b, chat, opened, notices, store };
}

const press = (b: Bot, roomId: string, actionId: string) => b.onAction({ roomId, payload: { tag: "ActionTriggered", value: { messageId: "m", actionId } } });
const type = (b: Bot, roomId: string, text: string) => b.onAction({ roomId, payload: { tag: "MessagePosted", value: { tag: "Text", value: { text } } } });
const offerPosts = (ps: Post[]) => ps.filter((p) => /just opened/.test(p.text));

// ---------------------------------------------------------------- numbered options

test("typed numbers and words pick the options that were offered", () => {
  const opts = [{ actionId: "a", title: "Take it" }, { actionId: "b", title: "Pass" }];
  assert.equal(pick("1", opts)?.actionId, "a");
  assert.equal(pick(" 2. ", opts)?.actionId, "b");
  assert.equal(pick("pass", opts)?.actionId, "b");
  assert.equal(pick("take", opts)?.actionId, "a");
  assert.equal(pick("3", opts), null);
  assert.equal(pick("no", opts), null);
  assert.match(optionsText("Hi", opts), /Hi\n\nReply with a number:\n1\. Take it\n2\. Pass/);
  assert.equal(optionsText("Hi", []), "Hi");
});

test("the short words at the chair pick the matching option", () => {
  const opts = [{ actionId: "checkin:7", title: "Check in (your $10 comes back)" }, { actionId: "checkinpay:7", title: "Check in and pay Andre $40" }];
  assert.equal(pickReply("here", opts)?.actionId, "checkin:7");
  assert.equal(pickReply("I'm here!", opts)?.actionId, "checkin:7");
  assert.equal(pickReply("pay", opts)?.actionId, "checkinpay:7");
  assert.equal(pickReply("2", opts)?.actionId, "checkinpay:7");
  assert.equal(pickReply("cancel", opts), null, "no cancel on offer here");
  assert.equal(pickReply("hello there", opts), null);
});

test("option ids carry what they act on, and junk is refused", () => {
  assert.deepEqual(parseAction("cancel:4:free"), { kind: "cancel", id: 4, late: false });
  assert.deepEqual(parseAction("cancel:4:late"), { kind: "cancel", id: 4, late: true });
  assert.deepEqual(parseAction("checkinpay:9"), { kind: "checkin", id: 9, pay: true });
  assert.deepEqual(parseAction("take:0:1797548400:1797375840"), { kind: "take", chair: 0, start: 1797548400, freedAt: 1797375840 });
  assert.deepEqual(parseAction("ok:bcancel:3"), { kind: "bcancel", id: 3, confirmed: true });
  assert.deepEqual(parseAction("wasnt:3"), { kind: "wasnt", id: 3, confirmed: false });
  assert.deepEqual(parseAction("book:0:1797548400"), { kind: "book", chair: 0, start: 1797548400 });
  assert.deepEqual(parseAction("page"), { kind: "page" });
  assert.deepEqual(parseAction("no"), { kind: "dismiss" });
  for (const bad of ["cancel:4", "cancel:x:free", "cancel:4:maybe", "ok:settle:3", "ok:cancel:4:free", "take:0:1", "settle:-1", "pay:1", "", "book:0"]) assert.equal(parseAction(bad), null, bad);
});

test("room ids round-trip and stay per chair", () => {
  assert.equal(roomSource("chair", 3), "open-chair/chair-3");
  assert.equal(roomSource("at", 3), "open-chair/at-3");
  assert.deepEqual(roomOf("open-chair/at-12"), { kind: "at", chair: 12 });
  assert.equal(roomOf("open-books/home"), null);
  assert.equal(roomOf("open-chair/home"), null);
});

// ---------------------------------------------------------------- the offer

test("Sam's room: exactly one offer, with take and pass and a notification right away", async () => {
  const c = await demo("start");
  const { posts, next } = await postsAs(c, PEOPLE.sam);
  const offers = offerPosts(posts);
  assert.equal(offers.length, 1);
  const o = offers[0];
  assert.equal(o.room, "at");
  assert.match(o.text, /^Fri 18 Dec, 2:00 PM just opened at Andre's Chair\. It's yours until 3:19 PM \(11 minutes left\)\./);
  assert.match(o.text, /Your \$10 deposit moves over from Sat 19 Dec, 11:00 AM/);
  assert.deepEqual(o.actions.map((a) => a.title), ["Take it", "Pass"]);
  assert.match(o.actions[0].actionId, /^take:0:\d+:\d+$/);
  assert.deepEqual(o.notify, { text: "Fri 18 Dec, 2:00 PM just opened at Andre's Chair. It's yours until 3:19 PM.", at: null });
  // Sam's Saturday booking is posted too, with its reminder 15 minutes before.
  const sat = posts.find((p) => /You're booked at Andre's Chair for Sat 19 Dec, 11:00 AM/.test(p.text));
  assert.ok(sat);
  assert.match(sat.text, /Cancel free until Fri 18 Dec, 11:00 AM\./);
  assert.equal(sat.notify?.at, MOMENTS.saturday11am - 15 * 60);
  assert.deepEqual(sat.actions.map((a) => a.title), ["Cancel (your $10 comes back)"]);

  assert.deepEqual((await postsAs(c, PEOPLE.sam, next)).posts, [], "the same state twice says nothing new");
  c.advance(WINDOW);
  const later = await postsAs(c, PEOPLE.sam, next);
  assert.equal(offerPosts(later.posts).length, 0, "no repeat once the 15 minutes are over");
  assert.match(later.posts.map((p) => p.text).join("\n"), /Your 15 minutes for Fri 18 Dec, 2:00 PM are over, so it moved on to the next person/);
  assert.deepEqual((await postsAs(c, PEOPLE.sam, later.next)).posts, []);
});

test("an offer at the start of a turn says 15 minutes", async () => {
  const c = await demo("start");
  c.clock = MOMENTS.marcusCancels;
  const o = offerPosts((await postsAs(c, PEOPLE.sam)).posts)[0];
  assert.match(o.text, /It's yours until 3:19 PM \(15 minutes\)\.\n\nYour \$10 deposit moves over/);
});

test("Dee hears her place in line first, then her own 15 minutes", async () => {
  const c = await demo("start");
  const first = await postsAs(c, PEOPLE.dee);
  assert.deepEqual(first.posts.map((p) => p.text), ["You're next for Fri 18 Dec, 2:00 PM: your 15 minutes start at 3:19 PM. I'll tell you here when it's yours."]);
  assert.equal(first.posts[0].notify, undefined);
  c.clock = MOMENTS.marcusCancels + WINDOW + 60;
  const turn = await postsAs(c, PEOPLE.dee, first.next);
  const o = offerPosts(turn.posts);
  assert.equal(o.length, 1);
  assert.match(o[0].text, /It's yours until 3:34 PM \(14 minutes left\)\.\n\nTaking it holds a \$10 deposit\./);
  assert.ok(o[0].notify);
});

test("a pass stops the reminders but changes nothing on chain", async () => {
  const c = await demo("start");
  c.as(PEOPLE.sam);
  const { b, chat } = bot(c, { chairs: [0] });
  await b.start();
  await b.tick();
  const offer = chat.sent.find((s) => /just opened/.test(s.text))!;
  await press(b, offer.roomId, offer.actions[1]);
  assert.match(chat.last().text, /OK, I'll let Fri 18 Dec, 2:00 PM go\. It's still yours until 3:19 PM/);
  assert.equal(c.bookings.find((x) => x.start === MOMENTS.friday2pm && x.state === "booked"), undefined);
  c.advance(WINDOW);
  const n = chat.sent.length;
  await b.tick();
  assert.equal(chat.sent.length, n, "no 'it moved on' after a pass");
});

test("taking the offer from the chat moves Sam's booking with the same deposit", async () => {
  const c = await demo("start");
  c.as(PEOPLE.sam);
  const cashBefore = c.cash.get(PEOPLE.sam)!;
  const { b, chat, notices } = bot(c, { chairs: [0] });
  await b.start();
  await b.tick();
  assert.equal(chat.rooms.length, 1);
  assert.deepEqual(chat.rooms[0], { source: "open-chair/at-0", name: "Andre's Chair" });
  assert.equal(notices.filter((n) => n.at === null).length, 1, "one notification right away, for the offer");
  assert.equal(notices[0].chair, 0);
  const offer = chat.sent.find((s) => /just opened/.test(s.text))!;
  await press(b, offer.roomId, offer.actions[0]);
  const fri = c.bookings.find((x) => x.client === PEOPLE.sam && x.start === MOMENTS.friday2pm)!;
  assert.equal(fri.state, "booked");
  assert.equal(fri.deposit, 10n * UNIT);
  assert.equal(c.cash.get(PEOPLE.sam), cashBefore, "the deposit moved; nothing new was taken");
  assert.equal(c.bookings.find((x) => x.client === PEOPLE.sam && x.start === MOMENTS.saturday11am)!.state, "moved");
  assert.ok(chat.texts().includes("Check the Polkadot app to approve it."));
  assert.match(chat.last().text, /^You took Fri 18 Dec, 2:00 PM at Andre's Chair from the waitlist\. Your \$10 deposit moved over from Sat 19 Dec, 11:00 AM/);
  const n = chat.sent.length;
  await b.tick();
  assert.equal(chat.sent.length, n, "the take isn't announced twice");
  await press(b, offer.roomId, offer.actions[0]);
  assert.equal(chat.last().text, "You already have Fri 18 Dec, 2:00 PM.");
});

// ---------------------------------------------------------------- Andre's room

test("Andre's room: Sam's take is posted once, with who gets Saturday next", async () => {
  const c = await demo("taken");
  const { posts, next } = await postsAs(c, PEOPLE.andre);
  assert.ok(posts.every((p) => p.room === "chair"));
  const took = posts.filter((p) => /Sam took/.test(p.text));
  assert.equal(took.length, 1);
  assert.match(took[0].text, /^Sam took Fri 18 Dec, 2:00 PM from the waitlist\. Sam's \$10 deposit moved over from Sat 19 Dec, 11:00 AM, which is free again: Dee has first pick until 3:26 PM\./);
  assert.deepEqual(took[0].actions.map((a) => a.title), ["Cancel it (Sam gets the $10 back)"]);
  const marcus = posts.find((p) => /Marcus cancelled/.test(p.text))!;
  assert.equal(marcus.text, "Marcus cancelled Fri 18 Dec, 2:00 PM in time; $10 deposit back to Marcus.");
  assert.ok(posts.some((p) => p.text === "Keisha booked Sat 19 Dec, 9:30 AM. $10 deposit held."));
  assert.ok(!posts.some((p) => /Luis|Tomas/.test(p.text)), "bookings older than three days aren't replayed on a first run");
  assert.deepEqual((await postsAs(c, PEOPLE.andre, next)).posts, []);
});

test("a cancel tells Andre who the waitlist offers the slot to", async () => {
  const c = await demo("start");
  c.clock = MOMENTS.marcusCancels + 60;
  const { posts } = await postsAs(c, PEOPLE.andre);
  assert.ok(posts.some((p) => p.text === "Marcus cancelled Fri 18 Dec, 2:00 PM in time; $10 deposit back to Marcus. The slot is free again: Sam has first pick until 3:19 PM, then Dee."));
});

test("a slot that ended with no check-in gives Andre a settle option, and settling pays him", async () => {
  const c = await demo("taken");
  c.clock = MOMENTS.friday2pm - 90 * 60 + 60; // Fri 12:31 PM: Luis's 12:00 slot is over
  const first = await postsAs(c, PEOPLE.andre);
  const luis = first.posts.find((p) => /^Luis didn't check in/.test(p.text))!;
  assert.equal(luis.text, "Luis didn't check in for Fri 18 Dec, 12:00 PM. Settle the no-show and the $10 deposit is yours.");
  assert.deepEqual(luis.actions.map((a) => a.title), ["Settle the no-show ($10 to you)"]);
  assert.deepEqual((await postsAs(c, PEOPLE.andre, first.next)).posts, []);

  c.as(PEOPLE.andre);
  const before = c.cash.get(PEOPLE.andre)!;
  const { b, chat } = bot(c, { chairs: [0] });
  await b.start();
  await b.tick();
  const post = chat.sent.find((s) => /^Luis didn't check in/.test(s.text))!;
  await press(b, post.roomId, post.actions[0]);
  assert.equal(c.cash.get(PEOPLE.andre), before + 10n * UNIT);
  assert.equal(chat.last().text, "Luis was a no-show for Fri 18 Dec, 12:00 PM. The $10 deposit is yours.");
  const n = chat.sent.length;
  await b.tick();
  assert.equal(chat.sent.length, n);
});

test("Andre's cancel asks first, then refunds the client", async () => {
  const c = await demo("taken");
  c.as(PEOPLE.andre);
  const { b, chat } = bot(c, { chairs: [0] });
  await b.tick();
  const keisha = chat.sent.find((s) => /^Keisha booked Sat/.test(s.text))!;
  const id = Number(keisha.actions[0].split(":")[1]);
  await press(b, keisha.roomId, keisha.actions[0]);
  assert.equal(chat.last().text, "Cancel Keisha's Sat 19 Dec, 9:30 AM? Keisha gets the $10 deposit back, and the slot stays closed.");
  assert.equal(c.bookings.find((x) => x.id === id)!.state, "booked", "nothing before the confirm");
  await press(b, keisha.roomId, "no");
  assert.equal(chat.last().text, "OK, nothing changed.");
  await press(b, keisha.roomId, `ok:bcancel:${id}`);
  assert.equal(c.bookings.find((x) => x.id === id)!.state, "barber-cancelled");
  assert.equal(chat.last().text, "You cancelled Keisha's Sat 19 Dec, 9:30 AM. Keisha got the $10 deposit back.");
});

// ---------------------------------------------------------------- at the chair

test("at check-in time Sam gets check in, or check in and pay Andre $40, and paying pays", async () => {
  const c = await demo("chair");
  const { posts } = await postsAs(c, PEOPLE.sam);
  const up = posts.find((p) => /^You're up/.test(p.text))!;
  assert.equal(up.text, "You're up at 2:00 PM. When you're in the chair:");
  assert.deepEqual(up.actions.map((a) => a.title), ["Check in (your $10 comes back)", "Check in and pay Andre $40"]);
  assert.equal(optionsText(up.text, up.actions), "You're up at 2:00 PM. When you're in the chair:\n\nReply with a number:\n1. Check in (your $10 comes back)\n2. Check in and pay Andre $40");

  c.as(PEOPLE.sam);
  const sam = c.cash.get(PEOPLE.sam)!;
  const andre = c.cash.get(PEOPLE.andre)!;
  const { b, chat } = bot(c, { chairs: [0] });
  await b.tick();
  const msg = chat.sent.find((s) => /^You're up/.test(s.text))!;
  await press(b, msg.roomId, msg.actions[1]);
  assert.equal(c.cash.get(PEOPLE.sam), sam + 10n * UNIT - 40n * UNIT);
  assert.equal(c.cash.get(PEOPLE.andre), andre + 40n * UNIT);
  const tail = chat.texts().slice(-2);
  assert.deepEqual(tail, ["Checked in for 2:00 PM at Andre's Chair: your $10 deposit is back.", "You paid Andre $40 for the cut."]);
});

test("a check-in in Andre's room offers \"wasn't here\", which asks first and moves no money", async () => {
  const c = await demo("andre");
  const { posts } = await postsAs(c, PEOPLE.andre);
  const sam = posts.find((p) => /^Sam checked in/.test(p.text))!;
  assert.match(sam.text, /^Sam checked in for 2:00 PM; deposit back to Sam\./);
  assert.deepEqual(sam.actions.map((a) => a.title), ["Mark Sam as wasn't here"]);
  c.as(PEOPLE.andre);
  const { b, chat } = bot(c, { chairs: [0] });
  await b.tick();
  const msg = chat.sent.find((s) => /^Sam checked in/.test(s.text))!;
  const cash = new Map(c.cash);
  await press(b, msg.roomId, msg.actions[0]);
  assert.match(chat.last().text, /^Mark Sam's check-in for Fri 18 Dec, 2:00 PM as "wasn't here"\?/);
  await press(b, msg.roomId, chat.last().actions[0]);
  assert.equal(c.bookings.find((x) => x.client === PEOPLE.sam && x.state === "checked-in")!.disputed, true);
  assert.deepEqual(c.cash, cash, "no money moves");
  assert.match(chat.last().text, /^You marked Sam's check-in for Fri 18 Dec, 2:00 PM as "wasn't here"/);
});

test("a stale free cancel after the cut-off asks again, saying the deposit goes to the barber", async () => {
  const c = await demo("taken");
  c.as(PEOPLE.keisha);
  const { b, chat } = bot(c, { chairs: [0] });
  await b.tick();
  const sat = chat.sent.find((s) => /Sat 19 Dec, 9:30 AM/.test(s.text))!;
  assert.deepEqual(sat.titles, ["Cancel (your $10 comes back)"]);
  c.clock = MOMENTS.saturday11am - 3 * 3600; // after the 24-hour cut-off for 9:30 AM
  await press(b, sat.roomId, sat.actions[0]);
  assert.equal(chat.last().text, "The free-cancel time for Sat 19 Dec, 9:30 AM has passed, so cancelling now gives your $10 deposit to Andre.");
  const keisha = c.cash.get(PEOPLE.keisha)!;
  await press(b, sat.roomId, chat.last().actions[0]);
  assert.equal(c.cash.get(PEOPLE.keisha), keisha);
  assert.equal(chat.last().text, "Cancelled Sat 19 Dec, 9:30 AM after the cut-off, so the $10 deposit went to Andre.");
});

test("an in-time cancel from the chat gives the deposit back at once", async () => {
  const c = await demo("start");
  c.as(PEOPLE.sam);
  const { b, chat } = bot(c, { chairs: [0] });
  await b.tick();
  const sat = chat.sent.find((s) => /You're booked at Andre's Chair for Sat/.test(s.text))!;
  const before = c.cash.get(PEOPLE.sam)!;
  await press(b, sat.roomId, sat.actions[0]);
  assert.equal(c.cash.get(PEOPLE.sam), before + 10n * UNIT);
  assert.equal(chat.last().text, "Cancelled Sat 19 Dec, 11:00 AM in time: your $10 deposit is back.");
});

test("without a signing session the bot opens the chair page instead", async () => {
  const c = await demo("start");
  c.as(PEOPLE.sam);
  const { b, chat, opened } = bot(c, { chairs: [0], canSign: false });
  await b.tick();
  const offer = chat.sent.find((s) => /just opened/.test(s.text))!;
  await press(b, offer.roomId, offer.actions[0]);
  assert.deepEqual(opened, [0]);
  assert.match(chat.last().text, /I can't sign from here yet/);
  assert.equal(c.bookings.find((x) => x.client === PEOPLE.sam && x.start === MOMENTS.friday2pm), undefined);
});

test("a contract refusal is said in plain words", async () => {
  const c = await demo("start");
  c.as(PEOPLE.dee);
  const { b, chat } = bot(c, { chairs: [0] });
  await b.tick();
  const room = chat.sent[0].roomId;
  await press(b, room, `take:0:${MOMENTS.friday2pm}:${MOMENTS.marcusCancels}`);
  assert.match(chat.last().text, /isn't yours to take any more/, "Dee's turn hasn't come");
  await press(b, room, `book:0:${MOMENTS.friday2pm}`);
  assert.match(chat.last().text, /isn't free any more/);
});

// ---------------------------------------------------------------- booking from the chat

test("opening a chair's page gives a room with the next free times, and a reply books one", async () => {
  const c = await demo("taken");
  c.as(PEOPLE.tomas); // holds only an old Friday booking: involved, so no hello
  const t = await postsAs(c, PEOPLE.tomas, emptyMemory(), true);
  assert.ok(!t.posts.some((p) => /This is your room/.test(p.text)));

  const stranger = "0xa11d4e00000000000000000000000000000000ff";
  c.fund(stranger, 50n * UNIT);
  c.as(stranger);
  const first = await postsAs(c, stranger, emptyMemory(), true);
  assert.equal(first.posts.length, 1);
  const hello = first.posts[0];
  assert.match(hello.text, /^This is your room for Andre's Chair \(Fruitvale, Oakland\)\. Booking holds a \$10 deposit: it comes back when you cancel by the cut-off \(24 hours before\) or check in at the chair\. Next free times:$/);
  assert.equal(hello.actions.length, 5);
  assert.match(hello.actions[0].title, /^Book Wed 16 Dec, 3:30 PM \(\$10 deposit\)$/);
  assert.equal(hello.actions[4].actionId, "page");
  assert.deepEqual((await postsAs(c, stranger, emptyMemory(), false)).posts, [], "no room for a chair not opened here");
  assert.deepEqual((await postsAs(c, stranger, first.next, true)).posts, []);

  const { b, chat } = bot(c, { chairs: [0] });
  await b.tick();
  assert.deepEqual(chat.rooms.map((r) => r.source), ["open-chair/at-0"]);
  await press(b, chat.last().roomId, chat.last().actions[1]);
  const mine = c.bookings.filter((x) => x.client === stranger);
  assert.equal(mine.length, 1);
  assert.match(chat.last().text, /^You're booked at Andre's Chair for Wed 16 Dec, 4:00 PM\. \$10 deposit held\./);
});

test("free slots skip taken, closed and waitlist-held times", async () => {
  const c = await demo("start");
  const v = await viewAs(c, PEOPLE.luis);
  const slots = freeSlots(v, c.now(), 200);
  assert.ok(!slots.includes(MOMENTS.friday2pm), "in Sam's turn");
  assert.ok(!slots.includes(MOMENTS.saturday11am), "Sam's");
  assert.ok(slots.every((s) => s > c.now()));
  c.advance(2 * WINDOW);
  assert.ok(freeSlots(await viewAs(c, PEOPLE.luis), c.now(), 200).includes(MOMENTS.friday2pm), "open to all after the turns");
});

test("a typed message gets the room's state and its options", async () => {
  const c = await demo("start");
  const v = await viewAs(c, PEOPLE.sam);
  const a = answer(v, PEOPLE.sam, c.now(), "at", NAMES);
  assert.match(a.text, /^Your bookings at Andre's Chair:\nFri 18 Dec, 2:00 PM is yours to take until 3:19 PM\.\nSat 19 Dec, 11:00 AM: cancel free until Fri 18 Dec, 11:00 AM\./);
  assert.equal(a.actions[0].title, "Take Fri 18 Dec, 2:00 PM");
  assert.equal(a.actions[1].title, "Cancel Sat 19 Dec, 11:00 AM (your $10 comes back)");
  assert.ok(a.actions.length <= 8);
  const andre = answer(await viewAs(c, PEOPLE.andre), PEOPLE.andre, c.now(), "chair", NAMES);
  assert.match(andre.text, /^Andre's Chair: 5 bookings coming up\. Next: Keisha at Fri 18 Dec, 10:30 AM\. 2 people on the waitlist\./);

  c.as(PEOPLE.sam);
  const { b, chat } = bot(c, { chairs: [0] });
  await b.tick();
  await type(b, chat.last().roomId, "what do I have?");
  assert.match(chat.last().text, /^Your bookings at Andre's Chair:/);
});

// ---------------------------------------------------------------- memory

test("a restart remembers what was said, and old memory is pruned", async () => {
  const c = await demo("start");
  c.as(PEOPLE.sam);
  const store = new MemKV();
  const one = bot(c, { chairs: [0], store });
  await one.b.start();
  await one.b.tick();
  assert.ok(one.chat.sent.length >= 2);
  const two = bot(c, { chairs: [0], store });
  await two.b.start();
  await two.b.tick();
  assert.equal(two.chat.sent.length, 0, "nothing repeated after a restart");
  assert.equal(two.chat.rooms.length, 0, "the room is remembered too");

  const mem: Memory = { rooms: { a: "b" }, said: { old: c.now() - 11 * 86400, fresh: c.now() - 86400 } };
  assert.deepEqual(prune(mem, c.now()), { rooms: { a: "b" }, said: { fresh: c.now() - 86400 } });
});

test("an old booking seen for the first time schedules its reminder without a post", async () => {
  const c = await demo("taken");
  const { posts } = await postsAs(c, PEOPLE.luis);
  assert.equal(posts.length, 1);
  assert.equal(posts[0].text, "");
  assert.deepEqual(posts[0].notify, { text: "Andre's Chair: you're up at 12:00 PM. Check in when you're in the chair.", at: MOMENTS.friday2pm - 2 * 3600 - 15 * 60 });
  c.as(PEOPLE.luis);
  const { b, chat, notices } = bot(c);
  await b.tick();
  assert.equal(chat.sent.length, 0);
  assert.equal(chat.rooms.length, 0, "no room just for a reminder");
  assert.equal(notices.length, 1);
  await b.tick();
  assert.equal(notices.length, 1, "scheduled once");
});

test("someone outside the chair gets no room", async () => {
  const c = await demo("start");
  const stranger = "0xa11d4e00000000000000000000000000000000ee";
  c.as(stranger);
  const { b, chat } = bot(c, { chairs: [] });
  await b.tick();
  assert.equal(chat.rooms.length, 0);
  assert.equal(b.seen, 0);
});
