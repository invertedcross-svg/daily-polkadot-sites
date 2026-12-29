// The chat end to end on the fakes: one phone, one contract, a chat that records what it is told.
import assert from "node:assert/strict";
import { test } from "node:test";
import { ChainError } from "../chain/errors.ts";
import { FakeContract } from "../chain/fake.ts";
import { localStore } from "../chain/host.ts";
import { UNIT, formatCash, parseCash } from "../domain/cash.ts";
import { putCall, readJar, rules, takeCall } from "../testing/jar.ts";
import { Bot, loadMemory, type Deps, type Script } from "./bot.ts";
import { Log } from "./log.ts";

// The engine on a contract as small as can be. The product's own lines are tested in script.test.ts.
const script: Script = {
  words: {
    ask: "[Reply with a number:]", yes: "[Yes]", no: "[No]", dropped: "[Dropped]", sending: "[Sending]", expired: "[Expired]", busy: "[Busy]", offline: "[Offline]", noAccount: "[No account]",
    failure: (f, sent) => `[${f.code === "cash-short" ? "Not enough CASH" : f.code}]${sent === "unknown" ? " [It may still go through]" : ""}`,
  },
  async look(contract) {
    const jar = await readJar(contract);
    return [{
      source: "jar", name: "[Jar]",
      events: [{ key: "ready", text: "[Ready]", catchUp: true }, ...(jar.total >= 10n * UNIT ? [{ key: "ten", text: "[The jar reached 10 CASH]", catchUp: false, notify: "[Ten]" }] : [])],
      options: [{ id: "see", title: "[See the jar]" }, ...(jar.mine > 0n ? [{ id: "take", title: `[Take out ${formatCash(jar.mine)}]` }] : [])],
    }];
  },
  async act(contract, _me, _room, option) {
    const jar = await readJar(contract);
    return option.id === "take" ? { call: takeCall(), review: "[Take it?]", done: "[Took it]" } : { say: `[The jar holds ${formatCash(jar.total)}]` };
  },
  async read(_contract, _me, _room, text) {
    const amount = parseCash(text);
    return amount === null || amount === 0n ? { say: "[Type an amount]" } : { call: putCall(amount), review: "[Put it in?]", done: `[Put in ${formatCash(amount)}]` };
  },
};

const [ANA, BEN] = ["0xa1", "0xb2"];
const ROOM = "room-1";

function phone(over: Partial<Deps> = {}) {
  const contract = new FakeContract(rules, 1000).fund(ANA, 50n * UNIT).fund(BEN, 50n * UNIT).as(ANA);
  const store = over.store ?? localStore(null);
  const said: { text: string; options: string[] }[] = [];
  const notes: string[] = [];
  const opened: string[] = [];
  const log = new Log();
  const make = () => new Bot({
    script, store, log, memoryKey: "chat", contract: async () => contract, canSign: () => true,
    openPage: async () => { opened.push("page"); }, registerRoom: async () => ROOM,
    post: async (_room, text, options) => { said.push({ text, options: options.map((o) => o.id) }); },
    notify: async (text) => { notes.push(text); }, ...over,
  });
  const other = (amount: bigint) => { contract.as(BEN).run(putCall(amount)).as(ANA); };
  return { contract, said, notes, opened, log, make, other, last: () => said.at(-1), texts: () => said.map((s) => s.text) };
}

test("each event is posted once, also after a restart", async () => {
  const p = phone();
  const bot = p.make();
  await bot.start();
  await bot.tick();
  await bot.tick();
  assert.equal(p.said.length, 1);
  p.other(10n * UNIT);
  await bot.tick();
  assert.equal(p.said.length, 2);
  assert.equal(p.notes.length, 1);
  const again = p.make();
  await again.start();
  await again.tick();
  assert.equal(p.said.length, 2);
});

test("news that got old while the worker was stopped is not posted, and never notified", async () => {
  const p = phone();
  const bot = p.make();
  await bot.tick();
  p.other(10n * UNIT);
  const later = p.make();
  await later.start();
  await later.tick();
  await later.tick();
  assert.equal(p.said.length, 1);
  assert.deepEqual(p.notes, []);
});

test("an amount is reviewed, then sent only after a yes", async () => {
  const p = phone();
  const bot = p.make();
  await bot.tick();
  await bot.onText(ROOM, "5");
  assert.deepEqual(p.last()?.options, ["confirm:yes", "confirm:no"]);
  assert.equal((await readJar(p.contract)).mine, 0n);
  await bot.onText(ROOM, "1");
  assert.equal((await readJar(p.contract)).mine, 5n * UNIT);
  assert.deepEqual(p.last(), { text: "[Put in 5]", options: ["see", "take"] });
});

test("a call with no review is sent at once: the message was the yes", async () => {
  const p = phone({ script: { ...script, read: async () => ({ call: putCall(2n * UNIT), done: "[Noted]" }) } });
  const bot = p.make();
  await bot.tick();
  await bot.onText(ROOM, "2");
  assert.equal((await readJar(p.contract)).mine, 2n * UNIT);
  assert.equal(p.last()?.text, "[Noted]");
  assert.ok(!p.said.some((s) => s.options.includes("confirm:yes")));
});

test("a no, or another message, closes the question", async () => {
  const p = phone();
  const bot = p.make();
  await bot.tick();
  await bot.onText(ROOM, "5");
  await bot.onText(ROOM, "2");
  assert.equal(p.last()?.text, script.words.dropped);
  await bot.onText(ROOM, "5");
  await bot.onText(ROOM, "hello");
  await bot.onPress(ROOM, "confirm:yes"); // an old card
  assert.equal(p.last()?.text, script.words.expired);
  assert.equal((await readJar(p.contract)).mine, 0n);
});

test("news waits while a question is open, so a typed 1 still means yes", async () => {
  const p = phone();
  const bot = p.make();
  await bot.tick();
  await bot.onText(ROOM, "5");
  p.other(10n * UNIT);
  await bot.tick();
  assert.deepEqual(p.last()?.options, ["confirm:yes", "confirm:no"]);
  p.contract.advance(301);
  await bot.tick();
  assert.equal(p.last()?.text, "[The jar reached 10 CASH]");
});

test("failures get the product's words, before and after the yes", async () => {
  const p = phone();
  const bot = p.make();
  await bot.tick();
  await bot.onText(ROOM, "500");
  assert.match(p.last()?.text ?? "", /Not enough CASH/);
  await bot.onText(ROOM, "5");
  p.contract.failNext = new ChainError({ code: "unconfirmed" }, "unknown");
  await bot.onText(ROOM, "1");
  assert.match(p.last()?.text ?? "", /may still go through/);
  await bot.onPress(ROOM, "take"); // offered by an old card, but there is nothing to take
  assert.equal(p.last()?.text, script.words.expired);
});

test("two answers at once send one call", async () => {
  const p = phone();
  p.contract.delay = 5;
  const bot = p.make();
  await bot.tick();
  await bot.onText(ROOM, "5");
  await Promise.all([bot.onText(ROOM, "1"), bot.onText(ROOM, "1")]);
  assert.equal((await readJar(p.contract)).mine, 5n * UNIT);
  assert.ok(p.texts().includes(script.words.busy));
});

test("without an account or a network it still answers", async () => {
  const p = phone();
  const bot = p.make();
  await bot.tick();
  p.contract.as(null);
  await bot.onText(ROOM, "5");
  assert.equal(p.last()?.text, script.words.noAccount);
  const cut = phone({ canSign: () => false });
  const reader = cut.make();
  await reader.tick();
  await reader.onText(ROOM, "5");
  assert.deepEqual(cut.opened, ["page"]);
  let up = true;
  const off = phone();
  const flaky = phone({ contract: async () => { if (!up) throw new ChainError({ code: "timeout", during: "connect" }); return off.contract; } });
  const b = flaky.make();
  await b.tick();
  up = false;
  await b.onText(ROOM, "5");
  assert.equal(flaky.last()?.text, script.words.offline);
});

test("a message that could not be posted is tried again", async () => {
  let fails = true;
  const posted: string[] = [];
  const p = phone({ post: async (_r, text) => { if (fails) throw new Error("no answer"); posted.push(text); } });
  const bot = p.make();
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
