import { test } from "node:test";
import assert from "node:assert/strict";
import { buildDemo, demoThursday, DEMO_CLOCK, DEMO_WEEK } from "../demo.ts";
import { Bot, type ChatLike, type KV } from "./bot.ts";
import { bakeSource, usualSource } from "./logic.ts";
import { cutoff } from "../domain/club.ts";

function fakeChat() {
  const rooms = new Map<string, string>(); // roomId -> name
  const sent: { roomId: string; text: string }[] = [];
  const chat: ChatLike = {
    async registerRoom({ roomIdSource, name }) { const id = `room:${roomIdSource}`; rooms.set(id, name); return { roomId: id }; },
    async sendText(roomId, text) { sent.push({ roomId, text }); },
  };
  return { chat, rooms, sent };
}

function memStore(): KV {
  const m = new Map<string, unknown>();
  return { async get<T>(k: string) { return (m.get(k) as T) ?? null; }, async set(k, v) { m.set(k, v); } };
}

function botFor(who: string, d = buildDemo()) {
  const { chat, rooms, sent } = fakeChat();
  const notes: string[] = [];
  const opened: string[] = [];
  const bot = new Bot({
    chat, store: memStore(), backend: async () => d.club.as(who), clock: () => DEMO_CLOCK,
    notify: async (n) => { notes.push(n.text); }, openPage: async (h) => { opened.push(h); },
  });
  return { bot, d, rooms, sent, notes, opened };
}

const lastIn = (sent: { roomId: string; text: string }[], src: string) => sent.filter((s) => s.roomId === `room:${src}`).at(-1)?.text ?? "";

test("a regular gets one room per bakery, with a welcome and this week, and nothing twice", async () => {
  const { bot, d, rooms, sent } = botFor(buildDemo().who.mira);
  await bot.start();
  await bot.tick();
  assert.deepEqual([...rooms.values()], ["Small Hours Bakery, your usual"]);
  const n = sent.length;
  assert.equal(n, 2);
  assert.match(sent[1].text, /This week: 1 country loaf for \$12[\s\S]*Reply with a number:\n1\. Skip this week\n2\. Add a spare loaf/);
  await bot.tick();
  assert.equal(sent.length, n);
  void d;
});

test("the baker gets the bake list room; replying 1 after the cutoff buys every usual and posts the list", async () => {
  const d = buildDemo();
  const { bot, sent, rooms } = botFor(d.who.ines, d);
  await bot.start();
  await bot.tick();
  assert.ok([...rooms.values()].includes("Small Hours Bakery, bake list"));
  d.club.setNow(cutoff(d.bakery, DEMO_WEEK) + 60);
  await bot.tick();
  assert.match(lastIn(sent, bakeSource(1)), /Orders closed\. 32 usuals to buy[\s\S]*1\. Buy this week's usuals \(32\)/);
  await bot.onText(`room:${bakeSource(1)}`, "1");
  assert.match(lastIn(sent, bakeSource(1)), /Bought\. 57 items to bake[\s\S]*Dough: country loaf, 28\.5 kg in 2 mixes/);
  const v = await d.club.week(1, DEMO_WEEK);
  assert.equal(v.week.held, 736_000_000n);
});

test("Mira skips by number, then her room confirms it", async () => {
  const d = buildDemo();
  const { bot, sent } = botFor(d.who.mira, d);
  await bot.start();
  await bot.tick();
  await bot.onText(`room:${usualSource(1)}`, "1");
  const texts = sent.map((s) => s.text);
  assert.ok(texts.includes("Approve it in the Polkadot app."));
  assert.match(texts.at(-1)!, /^Skipped: nothing will be bought for Saturday 26 Dec, 9 to 11 am\./);
  const v = await d.club.week(1, DEMO_WEEK);
  assert.equal(v.usuals.find((u) => u.usual.regular === d.who.mira)?.skipped, true);
});

test("a spare in words is bought and paid at once; a sold-out one says so and sends nothing", async () => {
  const d = buildDemo();
  const { bot, sent } = botFor(d.who.mira, d);
  await bot.start();
  await bot.tick();
  await bot.onText(`room:${usualSource(1)}`, "spare 1 rye");
  assert.match(sent.at(-1)!.text, /^Added: 1 seeded rye for \$13, with your usual\./);
  await bot.onText(`room:${usualSource(1)}`, "spare 1 bun");
  assert.match(sent.at(-1)!.text, /^The Bun box is sold out this week\./);
});

test("the receipt posts once after the run, with a notification", async () => {
  const d = buildDemo();
  const { bot, sent, notes } = botFor(d.who.mira, d);
  await bot.start();
  await bot.tick();
  await demoThursday(d);
  await bot.tick();
  assert.match(lastIn(sent, usualSource(1)), /^Receipt: 1 country loaf, \$12, bought at the cutoff\./);
  assert.deepEqual(notes, ["Your usual is bought: 1 country loaf, $12."]);
  const n = sent.length;
  await bot.tick();
  assert.equal(sent.length, n);
});

test("a wrong number and an unknown message get a plain answer, not silence", async () => {
  const d = buildDemo();
  const { bot, sent } = botFor(d.who.mira, d);
  await bot.start();
  await bot.tick();
  await bot.onText(`room:${usualSource(1)}`, "9");
  assert.match(sent.at(-1)!.text, /^There's no option 9 just now\./);
  await bot.onText(`room:${usualSource(1)}`, "what time do you open?");
  assert.match(sent.at(-1)!.text, /^Your usual buys itself each week at the cutoff\./);
});

test("when it can't ask for approval, it opens the page instead of failing", async () => {
  const d = buildDemo();
  const { chat, sent } = fakeChat();
  const opened: string[] = [];
  const bot = new Bot({ chat, store: memStore(), backend: async () => d.club.as(d.who.mira), clock: () => DEMO_CLOCK, canSign: () => false, openPage: async (h) => { opened.push(h); } });
  await bot.start();
  await bot.tick();
  await bot.onText(`room:${usualSource(1)}`, "1");
  assert.deepEqual(opened, ["b=1"]);
  assert.match(sent.at(-1)!.text, /I can't ask for your approval from here yet/);
});

test("with no account it asks the person to sign in once on the page", async () => {
  const d = buildDemo();
  const { bot, sent } = botFor(d.who.mira, d);
  await bot.start();
  await bot.tick();
  d.club.as(null);
  const b2 = new Bot({ chat: { registerRoom: async () => ({ roomId: "x" }), sendText: async (r, t) => { sent.push({ roomId: r, text: t }); } }, store: memStore(), backend: async () => d.club, clock: () => DEMO_CLOCK });
  b2.mem.rooms[usualSource(1)] = "x";
  await b2.onText("x", "1");
  assert.equal(sent.at(-1)!.text, "Open The Usual once and sign in, then write here again.");
  void bot;
});
