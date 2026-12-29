// The product's chat on the fakes: a giveaway from the first line to the counter, with no page.
import assert from "node:assert/strict";
import { test } from "node:test";
import { FakeContract } from "../chain/fake.ts";
import { fakeProof, readSeen, rules, type World } from "../chain/gives.ts";
import { localStore } from "../chain/host.ts";
import { NONE, WEEK } from "../domain/give.ts";
import { at } from "../domain/when.ts";
import { Bot } from "./bot.ts";
import { Log } from "./log.ts";
import { HOME, makeScript, readOffer } from "./script.ts";

const who = (n: number) => `0x${(0x1000 + n).toString(16).padStart(40, "0")}`;
function town() {
  const c = new FakeContract<World>(rules, at(2027, 1, 1, 9));
  const phone = async (n: number) => {
    const said: { text: string; options: string[] }[] = [], me = who(n);
    const bot = new Bot({
      script: makeScript({ box: async () => NONE, proof: async () => fakeProof(me) }), store: localStore(null), log: new Log(), memoryKey: `t ${n}`, contract: async () => c.as(me), canSign: () => true,
      openPage: async () => undefined, registerRoom: async () => me, notify: async () => undefined, post: async (_r, text, options) => { said.push({ text, options: options.map((o) => o.id) }); },
    });
    await bot.start({ source: HOME.source, id: me });
    await bot.tick();
    return { look: () => bot.tick(), say: (t: string) => bot.onText(me, t), last: () => said.at(-1)?.text ?? "", options: () => said.at(-1)?.options ?? [], all: () => said.map((s) => s.text).join("\n") };
  };
  return { c, phone };
}

test("one line sets up a giveaway, whatever is given", () => {
  const now = at(2027, 1, 1, 9); // a Friday
  assert.deepEqual(readOffer("12 loaves, side door, Saturday 10 am, every week", now), { from: "", what: "loaves", place: "side door", count: 12, who: "person", closesAt: at(2027, 1, 2, 10), every: WEEK, shape: 0, color: 0 });
  assert.deepEqual(readOffer("give 1 old piano, 4 Mill Lane, ground floor, friday 8 am, anyone", now), { from: "", what: "old piano", place: "4 Mill Lane, ground floor", count: 1, who: "account", closesAt: at(2027, 1, 8, 8), every: 0, shape: 3, color: 0 });
  assert.equal(readOffer("50 beta keys, from Small Hours", now)!.closesAt, at(2027, 1, 2, 10));
  assert.equal(readOffer("50 beta keys, from Small Hours", now)!.from, "Small Hours");
  assert.equal(readOffer("12 loaves, side door until noon, Saturday 10 am", now)!.place, "side door, until 12 pm");
  assert.equal(readOffer("12 loaves, side door, Saturday 10 am, until 1 pm", now)!.place, "side door, until 1 pm");
  assert.equal(readOffer("hello", now), null);
  assert.equal(readOffer("0 loaves", now), null);
});

test("from the first line to the counter, in the chat alone", async () => {
  const { c, phone } = town();
  const giver = await phone(0);
  await giver.say("1 loaves, side door, saturday 10 am, every week");
  assert.match(giver.last(), /Give away 1 loaves, side door\? Tomorrow, 10.am, every week\. One per real person\./);
  await giver.say("yes");
  const { joinCall } = await import("../chain/gives.ts");
  for (const n of [1, 2]) c.as(who(n)).run(joinCall(1, 1, NONE, fakeProof(who(n))));
  const [a, b] = [await phone(1), await phone(2)];
  assert.match(a.last(), /in line for loaves/);
  c.advance(at(2027, 1, 2, 10) - c.now());
  await giver.look();
  assert.deepEqual(giver.options(), ["seal 1 1"]);
  await giver.say("1");
  c.advance(10);
  await giver.look();
  await giver.say("1");
  for (const p of [a, b, giver]) await p.look();
  const [won, lost] = /number 1/.test(a.all()) ? [a, b] : [b, a];
  assert.match(lost.all(), /You go first next week/);
  await won.say("1");
  assert.match(won.last(), /are you there now/i);
  await won.say("1");
  await giver.look();
  assert.match(giver.all(), /1 of 1 loaves handed over/);
  // Owed a turn, and one number away from taking it.
  await lost.look();
  await lost.say("1");
  assert.equal((await readSeen(c, 1)).m.first, true);
  await giver.say("+2");
  await giver.say("1");
  assert.equal((await readSeen(c, 1)).r.count, 3);
  await giver.say("what?");
  assert.match(giver.last(), /To give, type it/);
});

test("what nobody came for goes to the next in line, and a late number still works", async () => {
  const { c, phone } = town();
  const giver = await phone(0);
  await giver.say("1 loaves, side door until noon, saturday 10 am");
  await giver.say("yes");
  const { drawCall, joinCall, sealCall } = await import("../chain/gives.ts");
  for (const n of [1, 2]) c.as(who(n)).run(joinCall(1, 1, NONE, fakeProof(who(n))));
  c.advance(at(2027, 1, 2, 10) - c.now()).as(who(0)).run(sealCall(1, 1)).advance(12).run(drawCall(1, 1));
  await giver.look();
  assert.ok(!giver.options().includes("rest 1 1"));
  c.advance(2 * 3600);
  await giver.look();
  assert.match(giver.last(), /1 didn’t come for loaves/);
  await giver.say("1");
  assert.match(giver.last(), /A late number still works/);
  await giver.say("1");
  for (const n of [1, 2]) assert.equal((c.as(who(n)), await readSeen(c, 1)).m.got, true);
});
