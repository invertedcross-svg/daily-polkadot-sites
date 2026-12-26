// The chat end to end on the sample: one phone, one contract, a chat that records what it is told.
import assert from "node:assert/strict";
import { test } from "node:test";
import { joinCall, readPost, readStanding, postCall } from "../chain/dutch.ts";
import { ChainError } from "../chain/errors.ts";
import { localStore } from "../chain/host.ts";
import { BOATS, MARKET, PEOPLE, sample, type Name, type Stage } from "../demo/sample.ts";
import { openStage } from "../demo/scenario.ts";
import { Bot, type Deps } from "./bot.ts";
import { Log } from "./log.ts";
import { makeScript, type Eyes, type Wish } from "./script.ts";

const eyes = (there: boolean, name: string): Eyes => { let w: Wish[] = []; return { has: async () => there, name: async () => name, wishes: async () => w, wish: async (x) => { w = [...w, x]; } }; };

const script = makeScript(eyes(true, ""));

const ROOM = "going-dutch-dec25/home";
function phone(stage: Stage = "later", over: Partial<Deps> = {}, who: Name = "Noor") {
  const { contract } = openStage(sample, stage, 0), store = over.store ?? localStore(null);
  contract.as(PEOPLE[who]);
  const said: { text: string; options: string[] }[] = [], notes: string[] = [], opened: string[] = [], log = new Log();
  const make = async () => {
    const bot = new Bot({
      script, store, log, memoryKey: "chat", contract: async () => contract, canSign: () => true,
      openPage: async () => { opened.push("page"); }, registerRoom: async (source) => source,
      post: async (_r, text, options) => { said.push({ text, options: options.map((o) => o.id) }); },
      notify: async (text) => { notes.push(text); }, ...over,
    });
    await bot.start();
    return bot;
  };
  const joins = async (n: Name, id: number) => { const p = await readPost(contract, id); contract.as(PEOPLE[n]).run(joinCall(p, n)).as(PEOPLE[who]); };
  return { contract, said, notes, opened, log, make, joins, waits: async () => (await readStanding(contract, BOATS, PEOPLE[who])).back, last: () => said.at(-1), texts: () => said.map((s) => s.text) };
}

test("a word finds a set, and the link opens it on the page", async () => {
  const p = phone("start"), bot = await p.make();
  await bot.tick();
  await bot.onText(ROOM, "I need some boats!");
  assert.match(p.last()!.text, /^Harbor boats by Mika: .*\$2\.80, 14 in\. https:\/\/going-dutch-dec25\.paseo\.li\/#set=3$/);
  await bot.onText(ROOM, "walls");
  assert.match(p.last()!.text, /Free, 24 in/);
  await bot.onText(ROOM, "dragons");
  assert.match(p.last()!.text, /^Nobody has posted that\. I’ll tell you when someone does\. Newest: Night market/);
});

test("a set is joined from the chat after a yes, and only when its files are there", async () => {
  const there = makeScript(eyes(true, "Noor")), p = phone("start", { script: there }), bot = await p.make();
  await bot.tick();
  await bot.onText(ROOM, "boats");
  assert.match(p.last()!.text, /^Harbor boats by Mika: .*#set=3\n\$2\.80 in test money: 15 people split the \$42 AI bill\..*Get it\?$/s);
  assert.equal((await readPost(p.contract, BOATS)).count, 14);
  await bot.onText(ROOM, "yes");
  assert.match(p.last()!.text, /^You’re in\. Download the files today: https:/);
  assert.equal((await readPost(p.contract, BOATS)).count, 15);
  await bot.onText(ROOM, "boats");
  assert.match(p.last()!.text, /15 in\. https:/);
  const gone = phone("start", { script: makeScript(eyes(false, "Noor")) }), b = await gone.make();
  await b.tick();
  await b.onText(ROOM, "boats");
  assert.match(gone.last()!.text, /14 in\. https:/);
});

test("a word nobody has posted is kept, and said when someone does", async () => {
  const p = phone("start", { script: makeScript(eyes(true, "Noor")) }), bot = await p.make();
  await bot.tick();
  await bot.onText(ROOM, "any dragons?");
  assert.match(p.last()!.text, /^Nobody has posted that\. I’ll tell you when someone does\./);
  const old = await readPost(p.contract, BOATS);
  p.contract.as(PEOPLE.Ivo).run(postCall({ title: "Dragons", by: "Ivo", what: "6 dragons", bill: "3D credits $20", ask: old.ask, first: 10, file: `0x${"ab".repeat(32)}`, key: `0x${"cd".repeat(32)}` })).as(PEOPLE.Noor);
  await bot.tick();
  assert.match(p.last()!.text, /^Someone posted what you asked for\. Dragons by Ivo: 6 dragons\./);
  const n = p.said.length;
  await bot.tick();
  assert.equal(p.said.length, n);
});

test("what came back is said once, also after a restart, and is taken with one press", async () => {
  const p = phone(), bot = await p.make();
  await bot.tick();
  await bot.tick();
  await (await p.make()).tick();
  assert.equal(p.texts().filter((t) => t.startsWith("18 people are in Harbor boats now. 46¢ of your $2.80")).length, 1);
  assert.deepEqual(p.last()?.options, ["take"]);
  await bot.onPress(ROOM, "take");
  assert.equal(p.last()?.text, "46¢ is back in your account.");
  assert.equal(await p.waits(), 0n);
  await bot.onText(ROOM, "take it");
  assert.equal(p.last()?.text, "Nothing to take back yet.");
});

test("a maker hears of each person until the cost is covered, and then no more", async () => {
  const p = phone("start", {}, "Ivo"), bot = await p.make();
  await bot.tick();
  const before = p.said.length;
  for (const n of ["Noor", "Mika", "Sanna", "Teo", "Lena", "Tomas", "Kofi", "Mei", "Jules", "Pia"] as const) await p.joins(n, MARKET);
  await bot.tick();
  assert.equal(p.said.length, before + 10);
  await p.joins("Omar", MARKET);
  await bot.tick();
  assert.match(p.texts().at(-1)!, /All \$60 is back with you\.$/);
  assert.ok(p.notes.length > 0);
  await p.joins("Rhea", MARKET);
  const n = p.said.length;
  await bot.tick();
  assert.equal(p.said.length, n);
});

test("a no in the app and an unknown end get the product's words", async () => {
  const p = phone(), bot = await p.make();
  await bot.tick();
  p.contract.failNext = new ChainError({ code: "declined" });
  await bot.onText(ROOM, "take it back");
  assert.equal(p.last()?.text, "You said no, so nothing was sent.");
  p.contract.failNext = new ChainError({ code: "unconfirmed" }, "unknown");
  await bot.onText(ROOM, "take it back");
  assert.match(p.last()!.text, /may still go through/);
});

test("without an account or a network it still answers", async () => {
  const p = phone(), bot = await p.make();
  await bot.tick();
  p.contract.as(null);
  await bot.onText(ROOM, "take");
  assert.equal(p.last()?.text, script.words.noAccount);
  let up = true;
  const off = phone(), flaky = phone("later", { contract: async () => { if (!up) throw new ChainError({ code: "timeout", during: "connect" }); return off.contract; } }), b = await flaky.make();
  await b.tick();
  up = false;
  await b.onText(ROOM, "boats");
  assert.equal(flaky.last()?.text, script.words.offline);
});
