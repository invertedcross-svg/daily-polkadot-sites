// The chat end to end on the sample evening: one phone, one contract, a chat that records what it is told.
import assert from "node:assert/strict";
import { test } from "node:test";
import { ChainError } from "../chain/errors.ts";
import { localStore } from "../chain/host.ts";
import { buyCall, hereCall, packsBy, readTeacher } from "../chain/nineleft.ts";
import { INES, PEOPLE, RAFE, sample, TONIGHT, type Stage } from "../demo/sample.ts";
import { openStage } from "../demo/scenario.ts";
import { left } from "../domain/pack.ts";
import { Bot, loadMemory, type Deps } from "./bot.ts";
import { Log } from "./log.ts";
import { makeScript } from "./script.ts";

const room = (id: number) => `nine-left-dec21/with-${id}`;
const [WITH_INES, WITH_RAFE] = [room(INES), room(RAFE)];

function phone(stage: Stage = "start", over: Partial<Deps> = {}, name = "Maren") {
  const { contract } = openStage(sample, stage, 0);
  const script = makeScript({ name: async () => name }), store = over.store ?? localStore(null);
  const said: { room: string; text: string; options: string[] }[] = [], notes: string[] = [], opened: string[] = [], log = new Log();
  const make = async () => {
    const bot = new Bot({
      script, store, log, memoryKey: "chat", contract: async () => contract, canSign: () => true,
      openPage: async () => { opened.push("page"); }, registerRoom: async (source) => source,
      post: async (r, text, options) => { said.push({ room: r, text, options: options.map((o) => o.id) }); },
      notify: async (text) => { notes.push(text); }, ...over,
    });
    await bot.start();
    return bot;
  };
  const has = async (id = INES) => { const p = (await packsBy(contract, PEOPLE.Maren)).find((x) => x.teacher === id)!; return p.state === "open" ? left(p) : 0; };
  return { contract, script, said, notes, opened, log, make, has, last: (r = WITH_INES) => said.filter((s) => s.room === r).at(-1), texts: () => said.map((s) => s.text) };
}

test("“here” is reviewed, and pays only after a yes", async () => {
  const p = phone(), bot = await p.make();
  await bot.tick();
  assert.deepEqual(p.last()?.options, ["here"]);
  await bot.onText(WITH_INES, "I’m here!");
  assert.match(p.last()!.text, /\$15 goes to Ines, and that can’t be undone/);
  assert.equal(await p.has(), 10);
  await bot.onText(WITH_INES, "1");
  assert.equal(await p.has(), 9);
  assert.match(p.last()!.text, /Nine left, \$135 still yours/);
  await bot.onText(WITH_INES, "here");
  assert.equal(p.last()?.text, "You’re already in.");
});

test("a call with no review is sent at once: the message was the yes", async () => {
  const p = phone(), bot = await p.make();
  p.script.read = async () => ({ call: hereCall(10), done: "Noted" });
  await bot.tick();
  await bot.onText(WITH_INES, "anything");
  assert.equal(await p.has(), 9);
  assert.ok(!p.said.some((s) => s.options.includes("confirm:yes")));
});

test("each event is posted once, also after a restart", async () => {
  const p = phone("ines"), bot = await p.make(), nadia = async () => { const t = await readTeacher(p.contract, INES); p.contract.as(PEOPLE.Nadia).run(buyCall(t, "Nadia")).as(PEOPLE.Ines); };
  await bot.tick();
  await nadia();
  await bot.tick();
  await bot.tick();
  const again = await p.make();
  await again.tick();
  assert.equal(p.texts().filter((t) => t.startsWith("Nadia paid")).length, 1);
  assert.deepEqual(p.notes, ["Nine Left: Nadia paid $150 ahead"]);
});

test("news that got old while the worker was stopped is not posted, and never notified", async () => {
  const p = phone("ines");
  await (await p.make()).tick();
  const t = await readTeacher(p.contract, INES);
  p.contract.as(PEOPLE.Nadia).run(buyCall(t, "Nadia")).as(PEOPLE.Ines);
  await (await p.make()).tick();
  assert.ok(!p.texts().some((x) => x.startsWith("Nadia")));
  assert.deepEqual(p.notes, []);
});

test("an hour before class it says so, once, and the door is news of its own", async () => {
  const p = phone("soon"), bot = await p.make();
  await bot.tick();
  assert.deepEqual(p.notes, []);
  p.contract.advance(3 * 3600 + 300);
  await bot.tick();
  await bot.tick();
  assert.deepEqual(p.notes, ["Nine Left: Yoga with Ines, 6:30\u00a0pm, Trinity Hall."]);
  await bot.onText(WITH_INES, "here");
  assert.match(p.last()!.text, /^No class on now\..*the door opens at 6:00/);
  p.contract.advance(1800);
  await bot.tick();
  assert.match(p.last()!.text, /The door is open/);
});

test("a no, or another message, closes the question", async () => {
  const p = phone(), bot = await p.make();
  await bot.tick();
  await bot.onText(WITH_INES, "leave");
  assert.match(p.last()!.text, /^Stop here and take \$150 back\?/);
  await bot.onText(WITH_INES, "2");
  assert.equal(p.last()?.text, p.script.words.dropped);
  await bot.onText(WITH_INES, "here");
  await bot.onText(WITH_INES, "hello");
  await bot.onPress(WITH_INES, "confirm:yes"); // an old card
  assert.equal(p.last()?.text, p.script.words.expired);
  assert.equal(await p.has(), 10);
});

test("news waits while a question is open, so a typed 1 still means yes", async () => {
  const p = phone("soon"), bot = await p.make();
  await bot.tick();
  await bot.onText(WITH_INES, "leave");
  p.contract.advance(200);
  await bot.tick();
  assert.deepEqual(p.last()?.options, ["confirm:yes", "confirm:no"]);
  await bot.onText(WITH_INES, "1");
  assert.equal(await p.has(), 0);
  assert.equal(p.last()?.text, "$130 is back in your account.");
});

test("a teacher who went quiet: the money comes back from the chat", async () => {
  const p = phone(), bot = await p.make();
  await bot.tick();
  assert.deepEqual(p.last(WITH_RAFE)?.options, ["back"]);
  await bot.onPress(WITH_RAFE, "back");
  await bot.onPress(WITH_RAFE, "confirm:yes");
  assert.equal(p.last(WITH_RAFE)?.text, "$60 is back in your account.");
  assert.equal(await p.has(RAFE), 0);
});

test("failures get the product's words, before and after the yes", async () => {
  const p = phone("none"), bot = await p.make();
  await bot.tick();
  await bot.onText(WITH_INES, "buy");
  p.contract.failNext = new ChainError({ code: "unconfirmed" }, "unknown");
  await bot.onText(WITH_INES, "1");
  assert.match(p.last()!.text, /may still go through/);
  await bot.onPress(WITH_INES, "here"); // offered by an old card, but there is nothing to spend
  assert.equal(p.last()?.text, p.script.words.expired);
});

test("two answers at once send one call", async () => {
  const p = phone(), bot = await p.make();
  p.contract.delay = 5;
  await bot.tick();
  await bot.onText(WITH_INES, "here");
  await Promise.all([bot.onText(WITH_INES, "1"), bot.onText(WITH_INES, "1")]);
  assert.equal(await p.has(), 9);
  assert.ok(p.texts().includes(p.script.words.busy));
});

test("without an account or a network it still answers", async () => {
  const p = phone(), bot = await p.make();
  await bot.tick();
  p.contract.as(null);
  await bot.onText(WITH_INES, "here");
  assert.equal(p.last()?.text, p.script.words.noAccount);
  const cut = phone("start", { canSign: () => false }), reader = await cut.make();
  await reader.tick();
  await reader.onText(WITH_INES, "here");
  assert.deepEqual(cut.opened, ["page"]);
  let up = true;
  const off = phone(), flaky = phone("start", { contract: async () => { if (!up) throw new ChainError({ code: "timeout", during: "connect" }); return off.contract; } }), b = await flaky.make();
  await b.tick();
  up = false;
  await b.onText(WITH_INES, "here");
  assert.equal(flaky.last()?.text, flaky.script.words.offline);
});

test("a message that could not be posted is tried again", async () => {
  let fails = true;
  const posted: string[] = [];
  const p = phone("quiet", { post: async (_r, text) => { if (fails) throw new Error("no answer"); posted.push(text); } }), bot = await p.make();
  await bot.tick();
  assert.match(p.log.last() ?? "", /no answer/);
  fails = false;
  await bot.tick();
  assert.ok(posted.length > 0 && new Set(posted).size === posted.length);
});

test("the teacher asks who is here and what is set aside, and hears the evening's sum", async () => {
  const p = phone("ines"), bot = await p.make();
  await bot.tick();
  await bot.onText(WITH_INES, "who?");
  assert.equal(p.last()?.text, "7 here: Priya, Tom, Adaeze, Lou, Sofia, Ken, Bea.");
  p.contract.advance(TONIGHT + 90 * 60 - p.contract.now());
  await bot.tick();
  assert.match(p.last()!.text, /^7 people came, and \$105 is yours\./);
});

test("damaged memory is read as far as it makes sense", () => {
  assert.deepEqual(loadMemory({ rooms: { a: "r", b: 1 }, posted: { "a x": 5, y: "no" }, offers: { r: [{ id: "1", title: "t" }], s: [1] } }), { rooms: { a: "r" }, posted: { "a x": 5 }, offers: { r: [{ id: "1", title: "t" }] } });
  for (const x of [null, 3, "x", { rooms: null }]) assert.deepEqual(loadMemory(x), { rooms: {}, posted: {}, offers: {} });
});
