// The chat end to end on the fakes: one phone, one log, a chat that records what it is told.
import assert from "node:assert/strict";
import { test } from "node:test";
import { roomOf, type Signal } from "../chain/backup.ts";
import { ChainError } from "../chain/errors.ts";
import { FakeContract, FakeLive } from "../chain/fake.ts";
import { localStore } from "../chain/host.ts";
import { readLog, rules, writeCall } from "../chain/log.ts";
import { PAIR } from "../demo/sample.ts";
import { Backup } from "../state/backup.ts";
import { Bot, loadMemory, type Deps } from "./bot.ts";
import { Log } from "./log.ts";
import { HOME, makeScript, parse } from "./script.ts";

const [ANA, BEN] = [`0x${"a1".repeat(20)}`, `0x${"b2".repeat(20)}`];
const ROOM = "room-1", ZONE = "America/New_York";
const SECRET = new Uint8Array(32).fill(1);
/** Friday, December 18, 2026, 6:52 am in New York. */
const MORNING = 1_797_594_720;
const plain = (s: string) => s.replace(/\u00a0/g, " ");
const settle = () => new Promise((r) => setTimeout(r, 10));

function phone(over: Partial<Deps> = {}, who = ANA, live = new FakeLive<Signal>()) {
  const contract = new FakeContract(rules, MORNING).as(who);
  const store = localStore(null);
  const said: { text: string; options: string[] }[] = [];
  const notes: string[] = [], opened: string[] = [];
  const log = new Log();
  const backup = new Backup(store, live, () => contract.now());
  const script = makeScript({
    kv: store, backup, zone: ZONE, secret: async () => SECRET, seed: async () => new Uint8Array(32).fill(9), account: () => null,
    bell: { ring: async () => 1, cancel: async () => undefined }, openPage: async (hash) => { opened.push(hash); },
  });
  const make = () => new Bot({
    script, store, log, memoryKey: "chat", contract: async () => contract, canSign: () => true,
    openPage: async () => { opened.push("page"); }, registerRoom: async () => ROOM,
    post: async (_room, text, options) => { said.push({ text: plain(text), options: options.map((o) => o.id) }); },
    notify: async (text) => { notes.push(text); }, ...over,
  });
  const lines = async () => (await readLog(contract, SECRET)).lines;
  return { contract, store, backup, script, said, notes, opened, log, make, lines, last: () => said.at(-1), texts: () => said.map((s) => s.text) };
}
async function started(p: ReturnType<typeof phone>) { const bot = p.make(); await bot.start({ source: HOME.source, id: ROOM }); await bot.tick(); return bot; }

test("a whole shift in the chat, in her own words", async () => {
  const p = phone(), bot = await started(p);
  assert.deepEqual(p.last()?.options, ["in"]);
  await bot.onText(ROOM, "In");
  assert.deepEqual(p.last(), { text: "Got it. In at 6:52 am, and nobody can change that.", options: ["no-lunch", "got-lunch", "out", "payday"] });
  p.contract.advance(5 * 3600 + 54 * 60);
  await bot.onText(ROOM, "no lunch");
  assert.equal(p.last()?.text, "No lunch at 12:46 pm. That’s 30 minutes of lunches worked.");
  p.contract.advance(3 * 3600);
  await bot.onText(ROOM, "1"); // the first option is Out by now
  assert.equal(p.last()?.text, "Out at 3:46 pm, and nobody can change that.");
  assert.deepEqual((await p.lines()).map((l) => l.kind), ["in", "no-lunch", "out"]);
});

test("what she types is read as she means it", () => {
  const kinds = (t: string) => { const x = parse(t); return x && [x.kind, x.at && `${x.at.h}:${x.at.m}`]; };
  assert.deepEqual(["in", "Clock in", "OUT!", "No lunch.", "nolunch", "got lunch", "no lunch 12:30", "no lunch at 1:15", "no lunch about 1:15 am", "no lunch 12:05 am"].map(kinds),
    [["in", null], ["in", null], ["out", null], ["no-lunch", null], ["no-lunch", null], ["got-lunch", null], ["no-lunch", "12:30"], ["no-lunch", "13:15"], ["no-lunch", "1:15"], ["no-lunch", "0:5"]]);
  for (const t of ["", "lunch", "in 7:00", "no lunch 25:00", "no lunch 12:75", "inside"]) assert.equal(parse(t), null);
});

test("a late lunch says both times, and what can't count is not sent", async () => {
  const p = phone(), bot = await started(p);
  await bot.onText(ROOM, "no lunch");
  assert.match(p.last()?.text ?? "", /not in yet/);
  await bot.onText(ROOM, "in");
  await bot.onText(ROOM, "no lunch 12:30");
  assert.match(p.last()?.text ?? "", /still to come/);
  p.contract.advance(9 * 3600);
  await bot.onText(ROOM, "no lunch 12:30");
  assert.equal(p.last()?.text, "No lunch about 12:30 pm, marked late. That’s 30 minutes of lunches worked.");
  await bot.onText(ROOM, "got lunch 12:40");
  assert.match(p.last()?.text ?? "", /already has its lunch/);
  assert.equal((await p.lines()).length, 2);
});

test("payday compares the stub with her log", async () => {
  const p = phone(), bot = await started(p);
  await p.store.set("period", { start: MORNING - 3600, end: MORNING + 86_400 });
  await bot.onText(ROOM, "payday");
  assert.match(p.last()?.text ?? "", /^No shifts from/);
  await bot.onText(ROOM, "in");
  p.contract.advance(18_000);
  await bot.onText(ROOM, "no lunch");
  await bot.onText(ROOM, "payday");
  assert.match(p.last()?.text ?? "", /Your log says 8 h 30 for/);
  await bot.onText(ROOM, "stub 8");
  assert.match(p.last()?.text ?? "", /: 30 min missing\. This stub leaves out 1 lunch you worked/);
  assert.equal(await p.store.get("stub"), "8");
  await bot.onPress(ROOM, "send");
  assert.deepEqual(p.opened, ["#payday"]);
});

test("each event is posted once, also after a restart, and the chat asks about lunch", async () => {
  const p = phone(), bot = await started(p);
  await bot.tick();
  assert.equal(p.said.length, 1);
  p.contract.run(writeCall(0, { kind: "in", about: null, yes: null }, ANA, SECRET)).advance(6 * 3600 + 1);
  await bot.tick();
  assert.equal(p.last()?.text, "Did you get your lunch?");
  const again = await started(p);
  await again.tick();
  assert.equal(p.said.length, 2);
});

test("a coworker is asked in the chat, answers in his, and the yes goes into her next line", async () => {
  const live = new FakeLive<Signal>();
  const ana = phone({}, ANA, live), ben = phone({}, BEN, live);
  await ana.store.set("pair", { ...PAIR, name: "Ben Ito" });
  await ana.store.set("name", "Ana Reyes");
  await ben.store.set("backing", [PAIR]);
  await ben.store.set("name", "Ben Ito");
  const a = await started(ana), b = await started(ben);
  await ana.backup.hear(() => undefined);
  await ben.backup.listen(() => undefined);
  await a.onText(ROOM, "in");
  for (const p of [ana, ben]) p.contract.advance(6 * 3600 - 60);
  await a.onText(ROOM, "no lunch");
  assert.ok(ana.last()?.options.includes("ask"));
  await a.onText(ROOM, "ask ben");
  assert.equal(ana.last()?.text, "Asked Ben Ito.");
  await settle();
  await b.tick();
  assert.match(ben.last()?.text ?? "", /^Ana Reyes: “I worked through lunch.” Fri, Dec 18, 12:51 pm/);
  assert.equal(ben.notes.length, 1);
  await b.onText(ROOM, "yes");
  assert.equal(ben.last()?.text, "Ana Reyes has your yes. Do you lose lunches too? Say “in” at your next shift.");
  await settle();
  await a.tick();
  assert.equal(ana.last()?.text, "Ben Ito backs it up: no lunch on Fri, Dec 18.");
  await a.onText(ROOM, "out");
  assert.equal((await ana.lines()).at(-1)?.yes?.name, "Ben Ito");
  assert.equal(await ana.store.get("yes"), null);
  assert.ok(roomOf(PAIR));
});

test("failures get plain words, and a busy chat says so", async () => {
  const p = phone(), bot = await started(p);
  p.contract.failNext = new ChainError({ code: "declined" });
  await bot.onText(ROOM, "in");
  assert.match(p.last()?.text ?? "", /didn’t send/);
  p.contract.failNext = new ChainError({ code: "unconfirmed" }, "unknown");
  await bot.onText(ROOM, "in");
  assert.match(p.last()?.text ?? "", /may still go through/);
  p.contract.delay = 5;
  await Promise.all([bot.onText(ROOM, "in"), bot.onText(ROOM, "in")]);
  assert.equal((await p.lines()).length, 1);
  assert.ok(p.texts().includes(p.script.words.busy));
});

test("without an account or a network it still answers, from the first message", async () => {
  const p = phone();
  p.contract.as(null);
  const bot = await started(p);
  await bot.onText(ROOM, "in");
  assert.equal(p.last()?.text, p.script.words.noAccount);
  const cut = phone({ canSign: () => false });
  await (await started(cut)).onText(ROOM, "in");
  assert.deepEqual(cut.opened, ["page"]);
  const off = phone({ contract: async () => { throw new ChainError({ code: "timeout", during: "connect" }); } });
  const b = off.make();
  await b.start({ source: HOME.source, id: ROOM });
  await b.onText(ROOM, "in");
  assert.equal(off.last()?.text, off.script.words.offline);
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
