// The chat end to end on the sample evening: one phone, one contract, a chat that records what it is told.
import assert from "node:assert/strict";
import { test } from "node:test";
import { ChainError } from "../chain/errors.ts";
import { localStore } from "../chain/host.ts";
import { readHeld, startCall } from "../chain/requests.ts";
import { NIGHT, PEOPLE, put, sample, T_2300, type Stage } from "../demo/sample.ts";
import { openStage } from "../demo/scenario.ts";
import { UNIT } from "../domain/cash.ts";
import { Bot, loadMemory, type Deps } from "./bot.ts";
import { Log } from "./log.ts";
import { HOME, makeScript } from "./script.ts";

const ROOM = "room-1";
const script = makeScript({ players: async () => [PEOPLE.nina], name: async () => "Grace" });

function phone(stage: Stage = "start", over: Partial<Deps> = {}) {
  const { contract } = openStage(sample, stage, 0);
  const store = over.store ?? localStore(null);
  const said: { text: string; options: string[] }[] = [];
  const notes: string[] = [];
  const opened: string[] = [];
  const log = new Log();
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
  const mine = async () => (await readHeld(contract, NIGHT, PEOPLE.grace)).reduce((x, h) => x + (h.returned ? 0n : h.amount), 0n);
  return { contract, said, notes, opened, log, make, mine, last: () => said.at(-1), texts: () => said.map((s) => s.text) };
}

test("a song and a price is reviewed, then sent only after a yes", async () => {
  const p = phone();
  const bot = await p.make();
  await bot.tick();
  assert.match(p.last()!.text, /^Nina is on at The Alder Room/);
  await bot.onText(ROOM, "At Last 3");
  assert.match(p.last()!.text, /^Put \$3 on At Last\? That makes it 2nd, with \$9\./);
  assert.deepEqual(p.last()?.options, ["confirm:yes", "confirm:no"]);
  assert.equal(await p.mine(), 0n);
  await bot.onText(ROOM, "1");
  assert.equal(await p.mine(), 3n * UNIT);
  assert.match(p.last()!.text, /It’s 2nd in line/);
  assert.ok(p.last()?.options.includes("off:1:0"));
});

test("her starting the song is posted once and notified, also after a restart", async () => {
  const p = phone("backed");
  const bot = await p.make();
  await bot.tick();
  p.contract.as(PEOPLE.nina).run(startCall(NIGHT, 0)).as(PEOPLE.grace);
  await bot.tick();
  await bot.tick();
  assert.equal(p.texts().filter((t) => /is starting At Last/.test(t)).length, 1);
  assert.deepEqual(p.notes, ["Nina is starting At Last"]);
  await (await p.make()).tick();
  assert.equal(p.texts().filter((t) => /is starting At Last/.test(t)).length, 1);
  await bot.onText(ROOM, "That wasn’t At Last");
  await bot.onText(ROOM, "1");
  assert.match(p.last()!.text, /^Said\./);
});

test("a guest whose song is passed hears it once, with its new place", async () => {
  const p = phone("backed");
  const bot = await p.make();
  await bot.tick();
  p.contract.advance(60);
  put(p.contract, "dee", "Dancing Queen", 2).as(PEOPLE.grace);
  await bot.tick();
  await bot.tick();
  assert.equal(p.texts().filter((t) => t === "Dancing Queen has $10 now, so At Last is 3rd.").length, 1);
  assert.deepEqual(p.notes, ["At Last is 3rd now"]);
});

test("money on an unplayed song: told at closing, taken back from the chat, told once", async () => {
  const p = phone("ted-closed");
  const bot = await p.make();
  await bot.tick();
  assert.match(p.last()!.text, /Piano Man wasn’t played by .*Your \$7 is yours again/);
  await bot.onText(ROOM, "Take $7 back");
  await bot.onText(ROOM, "1");
  assert.match(p.last()!.text, /Your \$7 is back/);
  const n = p.said.length;
  await bot.tick();
  assert.equal(p.said.length, n);
});

test("the player hears what is next, starts it with one tap, and collects", async () => {
  const p = phone("nina");
  const bot = await p.make();
  await bot.tick();
  await bot.onText(ROOM, "Start Moon River");
  assert.match(p.last()!.text, /^Moon River it is, from Priya, Lena and Sam\. \$14 is yours/);
  await bot.tick();
  assert.match(p.last()!.text, /^Next is At Last, \$9/);
  p.contract.advance(T_2300 - p.contract.clock);
  await bot.tick();
  assert.match(p.last()!.text, /\$14 is yours to collect/);
  await bot.onText(ROOM, "Collect $14");
  assert.match(p.last()!.text, /send \$24 back to the room/);
  await bot.onText(ROOM, "1");
  assert.equal(await p.contract.cash(), 54n * UNIT);
});

test("the next week a guest hears the player is on", async () => {
  const p = phone("again", {});
  p.contract.as(PEOPLE.nina).run({ fn: "open", args: ["Nina", "The Alder Room", p.contract.clock + 3 * 3600, ""] }).as(PEOPLE.grace);
  const bot = await p.make();
  await bot.tick();
  assert.match(p.last()!.text, /^Nina is on/);
  await bot.onText(ROOM, "At Last 2");
  await bot.onText(ROOM, "1");
  assert.equal((await readHeld(p.contract, 2, PEOPLE.grace))[0]?.amount, 2n * UNIT);
});

test("a slip gets a suggestion, and a title alone gets asked for a price", async () => {
  const p = phone();
  const bot = await p.make();
  await bot.tick();
  await bot.onText(ROOM, "At Lst 3");
  assert.match(p.last()!.text, /^Did you mean At Last\? Type “At Last 3”/);
  await bot.onText(ROOM, "piano man");
  assert.match(p.last()!.text, /^Piano Man has \$7\. Add a price/);
  await bot.onText(ROOM, "Wonderwall 2");
  assert.match(p.last()!.text, /isn’t on Nina’s list/);
});

test("a no, or another message, closes the question", async () => {
  const p = phone();
  const bot = await p.make();
  await bot.tick();
  await bot.onText(ROOM, "At Last 3");
  await bot.onText(ROOM, "2");
  assert.equal(p.last()?.text, script.words.dropped);
  await bot.onText(ROOM, "At Last 3");
  await bot.onText(ROOM, "hello");
  await bot.onPress(ROOM, "confirm:yes"); // an old card
  assert.equal(p.last()?.text, script.words.expired);
  assert.equal(await p.mine(), 0n);
});

test("news waits while a question is open, so a typed 1 still means yes", async () => {
  const p = phone("backed");
  const bot = await p.make();
  await bot.tick();
  await bot.onText(ROOM, "Piano Man 2");
  p.contract.as(PEOPLE.nina).run(startCall(NIGHT, 0)).as(PEOPLE.grace);
  await bot.tick();
  assert.deepEqual(p.last()?.options, ["confirm:yes", "confirm:no"]);
  p.contract.advance(301);
  await bot.tick();
  assert.match(p.last()!.text, /starting At Last/);
});

test("failures say what happened, before and after the yes", async () => {
  const p = phone();
  const bot = await p.make();
  await bot.tick();
  await bot.onText(ROOM, "At Last 500");
  assert.equal(p.last()?.text, "That takes $500 and you have $40.");
  await bot.onText(ROOM, "At Last 5");
  p.contract.failNext = new ChainError({ code: "unconfirmed" }, "unknown");
  await bot.onText(ROOM, "1");
  assert.match(p.last()!.text, /may still go through/);
});

test("two answers at once send one call", async () => {
  const p = phone();
  p.contract.delay = 5;
  const bot = await p.make();
  await bot.tick();
  await bot.onText(ROOM, "At Last 5");
  await Promise.all([bot.onText(ROOM, "1"), bot.onText(ROOM, "1")]);
  assert.equal(await p.mine(), 5n * UNIT);
  assert.ok(p.texts().includes(script.words.busy));
});

test("without an account or a network it still answers", async () => {
  const p = phone();
  const bot = await p.make();
  await bot.tick();
  p.contract.as(null);
  await bot.onText(ROOM, "At Last 5");
  assert.equal(p.last()?.text, script.words.noAccount);
  const cut = phone("start", { canSign: () => false });
  const reader = await cut.make();
  await reader.tick();
  await reader.onText(ROOM, "At Last 5");
  assert.deepEqual(cut.opened, ["page"]);
  let up = true;
  const off = phone();
  const flaky = phone("start", { contract: async () => { if (!up) throw new ChainError({ code: "timeout", during: "connect" }); return off.contract; } });
  const b = await flaky.make();
  await b.tick();
  up = false;
  await b.onText(ROOM, "At Last 5");
  assert.equal(flaky.last()?.text, script.words.offline);
});

test("with nobody playing it says what to do", async () => {
  const p = phone("empty");
  const bot = await p.make();
  await bot.tick();
  await bot.onText(ROOM, "At Last 3");
  assert.match(p.last()!.text, /Scan the sign/);
});

test("a message that could not be posted is tried again", async () => {
  let fails = true;
  const posted: string[] = [];
  const p = phone("start", { post: async (_r, text) => { if (fails) throw new Error("no answer"); posted.push(text); } });
  const bot = await p.make();
  await bot.tick();
  assert.match(p.log.last() ?? "", /no answer/);
  fails = false;
  await bot.tick();
  assert.equal(posted.length, 1);
});

test("damaged memory is read as far as it makes sense", () => {
  assert.deepEqual(loadMemory({ rooms: { a: "r", b: 1 }, posted: { "a x": 5, y: "no" }, offers: { r: [{ id: "1", title: "t" }], s: [1] } }), { rooms: { a: "r" }, posted: { "a x": 5 }, offers: { r: [{ id: "1", title: "t" }] } });
  for (const x of [null, 3, "x", { rooms: null }]) assert.deepEqual(loadMemory(x), { rooms: {}, posted: {}, offers: {} });
});
