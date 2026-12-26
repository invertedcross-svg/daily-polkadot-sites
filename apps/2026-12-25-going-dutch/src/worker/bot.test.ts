// The chat end to end on the sample: one phone, one contract, a chat that records what it is told.
import assert from "node:assert/strict";
import { test } from "node:test";
import { joinCall, readPost, readStanding, postCall } from "../chain/dutch.ts";
import { ChainError } from "../chain/errors.ts";
import { localStore } from "../chain/host.ts";
import { BOATS, MARKET, PEOPLE, sample, SampleFiles, type Name, type Stage } from "../demo/sample.ts";
import { openStage } from "../demo/scenario.ts";
import { Bot, type Deps } from "./bot.ts";
import { Log } from "./log.ts";
import { makeScript, type Eyes, type Wish } from "./script.ts";

const eyes = (there: boolean, name: string): Eyes => { let w: Wish[] = []; return { has: async () => there, until: async () => null, keep: async () => undefined, name: async () => name, wishes: async () => w, wish: async (x) => { w = [...w, x]; } }; };

const script = makeScript(eyes(true, ""));

const ROOM = "going-dutch-dec25/home";
function phone(stage: Stage = "later", over: Partial<Deps> = {}, who: Name = "Noor") {
  const { contract } = openStage(sample, stage, 0), store = over.store ?? localStore(null);
  contract.as(PEOPLE[who]);
  const said: { text: string; options: string[] }[] = [], notes: string[] = [], opened: string[] = [], later: { text: string; at: number }[] = [], back: number[] = [], log = new Log();
  let sent = 0;
  const make = async () => {
    const bot = new Bot({
      script, store, log, memoryKey: "chat", contract: async () => contract, canSign: () => true,
      openPage: async () => { opened.push("page"); }, registerRoom: async (source) => source,
      post: async (_r, text, options) => { said.push({ text, options: options.map((o) => o.id) }); },
      notify: async (text, at) => { if (at) later.push({ text, at }); else notes.push(text); return ++sent; }, unnotify: async (id) => { back.push(id); }, ...over,
    });
    await bot.start();
    return bot;
  };
  const joins = async (n: Name, id: number) => { const p = await readPost(contract, id); contract.as(PEOPLE[n]).run(joinCall(p, n)).as(PEOPLE[who]); };
  return { contract, said, notes, opened, later, back, log, make, joins, waits: async () => (await readStanding(contract, BOATS, PEOPLE[who])).back, last: () => said.at(-1), texts: () => said.map((s) => s.text) };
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
  assert.match(p.last()!.text, /^Harbor boats by Mika: .*#set=3\n\$2\.80 in test money: 15 people split the \$42 AI bill\..*the app asks twice.*Get it\?$/s);
  assert.equal((await readPost(p.contract, BOATS)).count, 14);
  await bot.onText(ROOM, "yes");
  assert.match(p.last()!.text, /^You’re in\. Download the files: https:/);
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

/** A phone whose chat sees the sample's own files, stored again when someone joins or asks. */
function keeper(stage: Stage, who: Name = "Noor", keep: (() => Promise<void>) | null = null) {
  let files: SampleFiles, kept = 0;
  const e = eyes(true, who), p = phone(stage, { script: makeScript({ ...e, until: (f) => files.until(f), keep: async (f) => { if (keep) await keep(); files.store(f); kept++; } }) }, who);
  files = new SampleFiles(p.contract);
  return { ...p, files, kept: () => kept };
}
const DAY = 86_400;

test("before a set goes, the chat says so once and keeps it up with one press", async () => {
  const p = keeper("going"), bot = await p.make();
  await bot.tick();
  await bot.tick();
  await (await p.make()).tick();
  const told = p.said.filter((s) => s.text.startsWith("The files of Harbor boats go on Jan"));
  assert.equal(told.length, 1);
  assert.match(told[0]!.text, /nobody new can join, so no more money comes back\. Keep them up till Jan 21\?$/);
  assert.ok(told[0]!.options.includes(`keep-${BOATS}`));
  await bot.onPress(ROOM, `keep-${BOATS}`);
  assert.equal(p.last()?.text, "Harbor boats stays up till Jan 21.");
  assert.ok(!p.last()!.options.includes(`keep-${BOATS}`));
  p.contract.advance(12 * DAY);
  await bot.tick();
  assert.equal(p.said.filter((s) => s.text.startsWith("The files of Harbor boats go on")).length, 2);
});

test("the maker is told too", async () => {
  const p = keeper("going", "Mika"), bot = await p.make();
  await bot.tick();
  assert.ok(p.texts().some((t) => t.startsWith("The files of Harbor boats go on")));
});

test("joining from the chat keeps the files up first, and a no there sends nothing", async () => {
  const p = keeper("start"), bot = await p.make(), was = (await p.files.until((await readPost(p.contract, BOATS)).file))!.at;
  await bot.tick();
  await bot.onText(ROOM, "boats");
  await bot.onText(ROOM, "yes");
  assert.equal(p.kept(), 1);
  assert.ok((await p.files.until((await readPost(p.contract, BOATS)).file))!.at > was);
  assert.equal((await readPost(p.contract, BOATS)).count, 15);
  const no = keeper("start", "Noor", async () => { throw new ChainError({ code: "declined" }); }), b = await no.make();
  await b.tick();
  await b.onText(ROOM, "boats");
  await b.onText(ROOM, "yes");
  assert.equal(no.last()?.text, "You said no, so nothing was sent.");
  assert.equal((await readPost(no.contract, BOATS)).count, 14);
  const full = keeper("start", "Noor", async () => { throw new ChainError({ code: "not-allowed" }); }), f = await full.make();
  await f.tick();
  await f.onText(ROOM, "boats");
  await f.onText(ROOM, "yes");
  assert.match(full.last()!.text, /couldn’t be kept up longer, so download them today\.$/);
  assert.equal((await readPost(full.contract, BOATS)).count, 15);
});

test("the phone is told ahead, and told again when the day moves", async () => {
  const p = keeper("later"), bot = await p.make();
  await bot.tick();
  assert.equal(p.later.length, 0); // not on the first look
  await bot.tick();
  await bot.tick();
  const n = p.later.filter((x) => x.text.includes("Harbor boats"));
  assert.equal(n.length, 1);
  assert.ok(n[0]!.at > p.contract.clock);
  p.contract.advance(3 * DAY);
  p.files.store((await readPost(p.contract, BOATS)).file);
  await bot.tick();
  assert.equal(p.back.length, 1);
  assert.equal(p.later.filter((x) => x.text.includes("Harbor boats")).length, 2);
});
