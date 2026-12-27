// The whole call in the chat, on the sample: one contract, two phones, and what each is told.
import assert from "node:assert/strict";
import { test } from "node:test";
import { localStore } from "../chain/host.ts";
import { asksOf, stopCall } from "../chain/minute.ts";
import { LINA, NOTES, PEOPLE, ROOM as ROOM_TWO, sample, secretOf, type Stage } from "../demo/sample.ts";
import { openStage } from "../demo/scenario.ts";
import { UNIT } from "../domain/cash.ts";
import { pageLink } from "../site.ts";
import { Bot } from "./bot.ts";
import { Log } from "./log.ts";
import { HOME, makeScript } from "./script.ts";
import { pick } from "./text.ts";
import { readTimesIn } from "../domain/words.ts";

readTimesIn("America/New_York");

const ROOM = "room-1";
async function phones(stage: Stage, me: "lina" | "theo" | "kit") {
  const { contract } = openStage(sample, stage, 0);
  const phone = async (who: "lina" | "theo" | "kit") => {
    const said: { text: string; options: { id: string; title: string }[] }[] = [], notes: string[] = [];
    let offers: { id: string; title: string }[] = [];
    const script = makeScript({ secret: async () => secretOf(PEOPLE[who]), me: async () => NOTES[who as "theo"] ?? null, names: async () => ({}), random: (n) => new Uint8Array(n).fill(5) });
    const bot = new Bot({
      script, store: localStore(null), log: new Log(), memoryKey: "chat", contract: async () => contract, canSign: () => true, openPage: async () => undefined, registerRoom: async () => ROOM,
      post: async (_r, text, options) => { said.push({ text, options: [...options] }); if (options.length) offers = [...options]; }, notify: async (t) => { notes.push(t); },
    });
    await bot.start({ source: HOME.source, id: ROOM });
    const act = async (f: () => Promise<void>) => { contract.as(PEOPLE[who]); await f(); };
    return {
      said, notes, look: () => act(() => bot.tick()), type: (t: string) => act(() => bot.onText(ROOM, t)), last: () => said.at(-1)!.text,
      press: (title: string) => act(async () => { const o = pick(title, offers); assert.ok(o, `no "${title}" among ${offers.map((x) => x.title).join(", ")}`); await bot.onPress(ROOM, o.id); }),
      offers: () => offers.map((o) => o.title),
    };
  };
  return { contract, mine: await phone(me), phone };
}

test("a call from the first message to the receipt, without opening the page", async () => {
  const { contract, mine: theo, phone } = await phones("desk", "theo"), lina = await phone("lina");
  await lina.look();
  assert.match(lina.last(), /Stopped|is up at \$1/);
  // Theo has called her before in this version of the evening: his page kept his number.
  contract.as(PEOPLE.theo);
  const { askCall } = await import("../chain/minute.ts");
  const { sealFor } = await import("../demo/sample.ts");
  contract.run(askCall(contract, LINA, 1, 15n * UNIT, sealFor(contract, LINA, NOTES.theo!)));
  await theo.look();
  assert.match(theo.last(), /^Waiting for Lina Duarte, until 6:25 pm\.$/);
  await lina.look();
  assert.match(lina.last(), /^Theo wants up to \$15 of your time\. “Two quick questions before my exam” Answer by/);
  assert.equal(lina.notes.at(-1), "Theo wants up to $15 of your time");
  await lina.press("I’m ready for Theo");
  assert.match(lina.last(), /^Theo: \+1 212 555 0142\. The clock starts when they tap Start\.$/);
  await theo.look();
  assert.deepEqual([theo.last(), theo.notes.at(-1)], ["Lina is ready. Start when you’re talking.", "Lina is ready for you"]);
  await theo.press("Start the clock");
  contract.advance(11 * 60 + 5);
  await theo.look();
  assert.equal(theo.last(), "Still talking? 11 minutes, $9.");
  await theo.press("Keep going");
  contract.advance(5 * 60);
  await theo.press("Stop the clock");
  assert.equal(theo.last(), "Stopped at 16 minutes. $14 paid, $1 back.");
  await theo.look();
  assert.equal(theo.said.filter((x) => x.text.startsWith("Stopped at 16")).length, 1, "the answer already told it");
  await lina.look();
  assert.equal(lina.last(), "Stopped at 16 minutes. $14 is yours.");
  assert.deepEqual(lina.offers(), ["My link", "Close my page"]);
});

test("a yes comes before money goes in, and before a seller gives it up", async () => {
  const { contract, mine: theo, phone } = await phones("stopped", "theo"), lina = await phone("lina");
  await theo.look();
  await theo.type("20");
  assert.match(theo.last(), /^Put in \$20 for Lina Duarte, \$1 a minute, first 2 free\?/);
  assert.equal((await asksOf(contract, LINA))[0]!.id, 3);
  await theo.type("1");
  assert.equal(theo.last(), "Asked. Lina Duarte has 15 minutes to answer.");
  contract.as(PEOPLE.lina).run({ fn: "ready", args: [4n] }).as(PEOPLE.theo).run({ fn: "start", args: [4n] }).advance(600);
  await lina.look();
  await lina.press("End it for nothing");
  assert.equal(lina.last(), "End it for nothing? You give up $8.");
  await lina.type("1");
  assert.equal((await asksOf(contract, LINA))[0]!.paid, 0n);
});

test("a used-up limit goes on with a typed sum", async () => {
  const { contract, mine: theo } = await phones("used-up", "theo");
  await theo.look();
  assert.match(theo.last(), /^That’s all \$15\./);
  await theo.type("5");
  await theo.type("1");
  assert.equal(theo.last(), "$20 in all. Going on.");
  assert.equal((await asksOf(contract, LINA))[0]!.limit, 20n * UNIT);
});

test("no answer, a no and a walk-in each say what happened to the money", async () => {
  const w = await phones("waiting", "theo");
  await w.mine.look();
  w.contract.advance(15 * 60);
  await w.mine.look();
  assert.equal(w.mine.last(), "Nobody answered. Take your $15 back.");
  await w.mine.press("Take $15 back");
  assert.equal(w.mine.last(), "Your $15 is back.");
  const n = await phones("waiting", "theo");
  await n.mine.look();
  n.contract.as(PEOPLE.lina).run(stopCall(3));
  await n.mine.look();
  assert.equal(n.mine.last(), "Lina Duarte can’t right now. Your $15 is back.");
  const r = await phones("room-running", "kit");
  await r.mine.look();
  assert.deepEqual(r.mine.offers(), ["Stop the clock"]);
  await r.mine.press("Stop the clock");
  assert.equal(r.mine.last(), "Stopped at 23 minutes. $9.20 paid, $14.80 back.");
  await r.mine.type(pageLink(ROOM_TWO));
  assert.match(r.mine.last(), /^Room Two: \$0\.40 a minute\./);
});

test("words it can't use get a short answer and never an error", async () => {
  const { mine: theo } = await phones("desk", "theo");
  for (const [say, back] of [["thanks", /Any time/], ["hello there", /Pick from the list/], ["#page=99", /refused|Nothing/], ["7", /link/]] as const) { await theo.type(say); assert.match(theo.last(), back); }
});
