// The chat end to end on the fakes: one phone, one sale, a chat that records what it is told.
import assert from "node:assert/strict";
import { test } from "node:test";
import { ChainError } from "../chain/errors.ts";
import { localStore } from "../chain/host.ts";
import { byHandCall, callOffCall, openCall, readSale } from "../chain/market.ts";
import { NEXT_WEEK, PEOPLE, REST, ONE, sample, saturday, type Stage } from "../demo/sample.ts";
import { openStage } from "../demo/scenario.ts";
import { yesOf } from "../domain/sale.ts";
import { Bot, loadMemory, type Deps } from "./bot.ts";
import { Log } from "./log.ts";
import { HOME, makeScript, type Follow, type Tells } from "./script.ts";

const ROOM = "room-1";
const { nora: NORA, wren: WREN } = PEOPLE;
const FOLLOW: Follow[] = [{ grower: WREN, stall: "Halloran Flowers", after: 0 }];

function phone(stage: Stage, over: Partial<Deps> = {}, name = "Nora", follow = FOLLOW, tells: Tells = {}) {
  const contract = openStage(sample, stage, 0).contract;
  const store = over.store ?? localStore(null);
  const said: { text: string; options: string[] }[] = [];
  const notes: string[] = [];
  const opened: string[] = [];
  const log = new Log();
  const script = makeScript({ follow: async () => follow, name: async () => name, tells: async () => tells, tell: async (s, price, at) => { tells[s.id] = { price: String(price), at }; } });
  const make = async () => {
    const bot = new Bot({
      script, store, log, memoryKey: "chat", contract: async () => contract, canSign: () => true,
      openPage: async () => { opened.push("page"); }, registerRoom: async () => ROOM,
      post: async (_room, text, options) => { said.push({ text, options: options.map((o) => o.id) }); },
      notify: async (text) => { notes.push(text); }, ...over,
    });
    await bot.start({ source: HOME.source, id: ROOM });
    return bot;
  };
  const me = contract.me();
  const rest = () => { for (const r of REST) { contract.clock = ONE + r.min * 60 + r.sec; contract.as(r.by).run(r.call).as(me); } };
  const paid = async () => yesOf(await readSale(contract, 1), NORA)?.paid ?? null;
  return { contract, script, said, notes, opened, log, make, rest, paid, last: () => said.at(-1), texts: () => said.map((s) => s.text) };
}

test("each event is posted once, also after a restart", async () => {
  const p = phone("in");
  const bot = await p.make();
  await bot.tick();
  await bot.tick();
  assert.equal(p.said.length, 1);
  p.rest();
  await bot.tick();
  assert.match(p.last()?.text ?? "", /stopped at \$6\.50, so \$1\.50 comes back/);
  assert.equal(p.notes.length, 1);
  await (await p.make()).tick();
  assert.equal(p.said.length, 2);
});

test("news heard late is posted when it still matters, and never notified", async () => {
  const p = phone("in");
  await (await p.make()).tick();
  p.rest();
  await (await p.make()).tick();
  assert.equal(p.said.length, 2);
  assert.deepEqual(p.notes, []);
});

test("a yes is reviewed, then sent only after a yes to the review", async () => {
  const p = phone("start");
  const bot = await p.make();
  await bot.tick();
  assert.deepEqual(p.last()?.options, ["yes:1", "low:1"]);
  await bot.onText(ROOM, "take one at $8.00");
  assert.deepEqual(p.last()?.options, ["confirm:yes", "confirm:no"]);
  assert.match(p.last()?.text ?? "", /Pay \$8\.00 for/);
  assert.equal(await p.paid(), null);
  await bot.onText(ROOM, "1");
  assert.equal(await p.paid(), 8_000_000n);
  await bot.tick(); // the page's "you're in" is not said twice
  assert.equal(p.texts().filter((t) => /You’re in/.test(t)).length, 1);
});

test("a price that fell while the question was open is what gets paid", async () => {
  const p = phone("start");
  const bot = await p.make();
  await bot.tick();
  await bot.onText(ROOM, "1");
  p.contract.advance(60); // 1:27 has passed
  await bot.onText(ROOM, "1");
  assert.equal(await p.paid(), 7_500_000n);
});

test("with no first name yet it asks for one, and takes the answer", async () => {
  const p = phone("start", {}, "");
  const bot = await p.make();
  await bot.tick();
  await bot.onText(ROOM, "1");
  assert.match(p.last()?.text ?? "", /yes Nora/);
  await bot.onText(ROOM, "yes Nora");
  await bot.onText(ROOM, "1");
  assert.equal(yesOf(await readSale(p.contract, 1), NORA)?.name, "Nora");
});

test("collecting, or finding nobody there, can be done from the chat", async () => {
  const p = phone("stopped");
  const bot = await p.make();
  await bot.tick();
  assert.deepEqual(p.last()?.options, ["have:1", "nobody:1"]);
  await bot.onText(ROOM, "got them!");
  await bot.onText(ROOM, "1");
  assert.equal(yesOf(await readSale(p.contract, 1), NORA)?.state, "collected");
  const q = phone("stopped");
  const other = await q.make();
  await other.tick();
  await other.onText(ROOM, "2");
  assert.match(q.last()?.text ?? "", /can’t buy from/);
  await other.onText(ROOM, "1");
  assert.equal(yesOf(await readSale(q.contract, 1), NORA)?.state, "returned");
});

test("a stall that opens again is said once, to someone who bought there", async () => {
  const p = phone("next", {}, "Nora", []);
  const bot = await p.make();
  await bot.tick();
  assert.ok(p.texts().some((t) => /Halloran Flowers just opened: 9 bunches/.test(t)));
  const n = p.said.length;
  await bot.tick();
  assert.equal(p.said.length, n);
});

test("the grower takes bunches off, hears each yes, and is paid out at the end", async () => {
  const p = phone("stall", {}, "Wren", []);
  const bot = await p.make();
  await bot.tick();
  await bot.onText(ROOM, "Sold one in person");
  await bot.onText(ROOM, "1");
  assert.equal((await readSale(p.contract, 1)).byHand, 2);
  p.rest();
  await bot.tick();
  assert.ok(p.texts().includes("Marguerite is in at $6.50."));
  const end = phone("stall-end", {}, "Wren", []);
  const late = await end.make();
  await late.onText(ROOM, "take the last money");
  await late.onText(ROOM, "1");
  assert.ok((await readSale(end.contract, 1)).yeses.every((y) => y.state !== "waiting"));
});

test("a sale called off reaches the buyer, who can send the money back", async () => {
  const p = phone("in");
  const bot = await p.make();
  await bot.tick();
  p.contract.as(WREN).run(callOffCall(1)).as(NORA);
  await bot.tick();
  assert.match(p.last()?.text ?? "", /called it off/);
  await bot.onText(ROOM, "1");
  await bot.onText(ROOM, "1");
  assert.equal(yesOf(await readSale(p.contract, 1), NORA)?.state, "returned");
});

test("a typed price is answered with its minute", async () => {
  const p = phone("start");
  const bot = await p.make();
  await bot.tick();
  await bot.onText(ROOM, "$6");
  assert.match(p.last()?.text ?? "", /\$6\.00 comes at/);
  await bot.onText(ROOM, "$3");
  assert.match(p.last()?.text ?? "", /doesn’t go under \$4\.00/);
});

test("a price asked for is told once, at its minute, with the button to take it", async () => {
  const p = phone("start");
  const bot = await p.make();
  await bot.tick();
  await bot.onText(ROOM, "7.50");
  assert.match(p.last()?.text ?? "", /I’ll tell you/);
  p.contract.clock = ONE + 27 * 60 + 1;
  await bot.tick();
  assert.equal(p.last()?.text, "It’s $7.50 now. 5 left.");
  assert.ok(p.last()?.options.includes("yes:1"));
  const n = p.said.length;
  await bot.tick();
  assert.equal(p.said.length, n);
});

test("a price asked for on the page brings the stall into the chat, followed or not", async () => {
  const p = phone("start", {}, "Nora", [], { 1: { price: "7.50", at: ONE + 27 * 60 } });
  const bot = await p.make();
  await bot.tick();
  p.contract.clock = ONE + 27 * 60 + 1;
  await bot.tick();
  assert.ok(p.texts().includes("It’s $7.50 now. 5 left."));
});

test("a no, or another message, closes the question", async () => {
  const p = phone("start");
  const bot = await p.make();
  await bot.tick();
  await bot.onText(ROOM, "1");
  await bot.onText(ROOM, "2");
  assert.equal(p.last()?.text, p.script.words.dropped);
  await bot.onText(ROOM, "1");
  await bot.onText(ROOM, "hello");
  await bot.onPress(ROOM, "confirm:yes"); // an old card
  assert.equal(p.last()?.text, p.script.words.expired);
  assert.equal(await p.paid(), null);
});

test("news waits while a question is open, so a typed 1 still means yes", async () => {
  const p = phone("stall", {}, "Wren", []);
  const bot = await p.make();
  await bot.tick();
  await bot.onText(ROOM, "Sold one in person");
  p.contract.advance(44).as(REST[0].by).run(REST[0].call).as(WREN);
  await bot.tick();
  assert.deepEqual(p.last()?.options, ["confirm:yes", "confirm:no"]);
  p.contract.advance(301);
  await bot.tick();
  assert.match(p.last()?.text ?? "", /Theo is in at \$7\.50/);
});

test("the menu is not printed again when nothing about it changed", async () => {
  const p = phone("start");
  const bot = await p.make();
  await bot.tick();
  await bot.onText(ROOM, "$6");
  assert.deepEqual(p.last()?.options, []);
  await bot.onText(ROOM, "hm"); // words it does not know bring it back
  assert.deepEqual(p.last()?.options, ["yes:1", "low:1"]);
});

test("failures get plain words, before and after the yes", async () => {
  const p = phone("start");
  const bot = await p.make();
  await bot.tick();
  await bot.onText(ROOM, "1");
  p.contract.failNext = new ChainError({ code: "unconfirmed" }, "unknown");
  await bot.onText(ROOM, "1");
  assert.match(p.last()?.text ?? "", /may still go through/);
  await bot.onPress(ROOM, "have:1"); // offered by an old card
  assert.equal(p.last()?.text, p.script.words.expired);
  await bot.onText(ROOM, "yes");
  for (let i = 0; i < 5; i++) p.contract.as(WREN).run(byHandCall(1));
  p.contract.as(NORA);
  await bot.onText(ROOM, "1");
  assert.match(p.last()?.text ?? "", /last bunch just went/);
});

test("two answers at once send one call", async () => {
  const p = phone("start");
  p.contract.delay = 5;
  const bot = await p.make();
  await bot.tick();
  await bot.onText(ROOM, "1");
  await Promise.all([bot.onText(ROOM, "1"), bot.onText(ROOM, "1")]);
  assert.equal((await readSale(p.contract, 1)).yeses.length, 9);
  assert.ok(p.texts().includes(p.script.words.busy));
});

test("without an account or a network it still answers", async () => {
  const p = phone("start");
  const bot = await p.make();
  await bot.tick();
  p.contract.as(null);
  await bot.onText(ROOM, "1");
  assert.equal(p.last()?.text, p.script.words.noAccount);
  const cut = phone("start", { canSign: () => false });
  const reader = await cut.make();
  await reader.tick();
  await reader.onText(ROOM, "1");
  assert.deepEqual(cut.opened, ["page"]);
  let up = true;
  const off = phone("start");
  const flaky = phone("start", { contract: async () => { if (!up) throw new ChainError({ code: "timeout", during: "connect" }); return off.contract; } });
  const b = await flaky.make();
  await b.tick();
  up = false;
  await b.onText(ROOM, "1");
  assert.equal(flaky.last()?.text, flaky.script.words.offline);
});

test("a message that could not be posted is tried again", async () => {
  let fails = true;
  const posted: string[] = [];
  const p = phone("in", { post: async (_r, text) => { if (fails) throw new Error("no answer"); posted.push(text); } });
  const bot = await p.make();
  await bot.tick();
  assert.match(p.log.last() ?? "", /no answer/);
  fails = false;
  await bot.tick();
  assert.equal(posted.length, 1);
});

test("a new sale by someone never bought from says nothing", async () => {
  const p = phone("empty", {}, "Nora", []);
  p.contract.clock = NEXT_WEEK;
  p.contract.as(WREN).run(openCall(saturday(NEXT_WEEK, 9))).as(PEOPLE.newcomer);
  const bot = await p.make();
  await bot.tick();
  assert.equal(p.said.length, 0);
  await bot.onText(ROOM, "hi");
  assert.match(p.last()?.text ?? "", /Nothing is selling now/);
});

test("damaged memory is read as far as it makes sense", () => {
  assert.deepEqual(loadMemory({ rooms: { a: "r", b: 1 }, posted: { "a x": 5, y: "no" }, offers: { r: [{ id: "1", title: "t" }], s: [1] } }), { rooms: { a: "r" }, posted: { "a x": 5 }, offers: { r: [{ id: "1", title: "t" }] } });
  for (const x of [null, 3, "x", { rooms: null }]) assert.deepEqual(loadMemory(x), { rooms: {}, posted: {}, offers: {} });
});
