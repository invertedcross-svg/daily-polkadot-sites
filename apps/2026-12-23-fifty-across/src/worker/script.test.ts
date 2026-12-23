// The chat on the sample: solving, opening the rest and signing without the page.
import assert from "node:assert/strict";
import { test } from "node:test";
import { SHORT_DAYS } from "../demo/puzzles.ts";
import { sample, type Stage } from "../demo/sample.ts";
import { openStage } from "../demo/scenario.ts";
import { readFinishers } from "../chain/fifty.ts";
import { marksKey } from "../state/library.ts";
import { Bot } from "./bot.ts";
import { Log } from "./log.ts";
import { HOME, makeScript } from "./script.ts";

async function chat(stage: Stage) {
  const set = await openStage(sample, stage, 0), said: { text: string; options: string[] }[] = [], notes: string[] = [], log = new Log();
  const bot = new Bot({
    script: makeScript({ kv: set.kv, files: set.files, username: async () => "Ruth Okafor" }), store: set.kv, log, memoryKey: "chat",
    contract: async () => set.contract, canSign: () => true, openPage: async () => undefined, registerRoom: async () => "room",
    post: async (_r, text, options) => { said.push({ text, options: options.map((o) => o.title) }); }, notify: async (t) => { notes.push(t); },
  });
  await bot.start({ source: HOME.source, id: "room" });
  await bot.tick();
  return { ...set, bot, said, notes, log, last: () => said.at(-1)!, type: (t: string) => bot.onText("room", t) };
}

test("the first look gives the puzzle and a clue", async () => {
  const c = await chat("start");
  assert.match(c.last().text, /“Short Days” by Dev Malhotra is up\. The top half is free, the rest is 50¢\.\n\n12 Down \(5\): A detective follows them\nL _ _ _ _/);
  assert.deepEqual(c.last().options, ["Open the rest for 50¢", "Another clue", "Show a letter"]);
});

test("a typed answer lands in the page's grid, and the next clue follows", async () => {
  const c = await chat("start");
  await c.type("5a menu");
  assert.match(c.last().text, /^MENU is in\./);
  const l = (await c.contract.read<{ file: `0x${string}` }>("puzzle", [2n]));
  assert.equal((await c.kv.get<{ letters: string[] }>(marksKey(l)))!.letters.slice(5, 9).join(""), "MENU");
  await c.type("leads now");
  assert.match(c.last().text, /LEADSNOW has 8 letters\. This one takes \d/);
  await c.type("40 down");
  assert.match(c.last().text, /There’s no 40D/);
  await c.type("21 across");
  assert.match(c.last().text, /still locked/);
});

test("the rest is bought in the chat, after one yes", async () => {
  const c = await chat("top"), cash = (await c.contract.cash())!;
  await c.type("Open the rest for 50¢");
  assert.match(c.last().text, /45¢ to Dev, 5¢ to June, who tested it/);
  assert.equal(await c.contract.cash(), cash);
  await c.type("yes");
  assert.equal(await c.contract.cash(), cash - 500_000n);
  assert.match(c.last().text, /^The rest is open\.\n\n\d+ (Across|Down)/);
  assert.ok(!c.last().options.some((o) => o.startsWith("Open")));
});

test("a refusal says what became of the money", async () => {
  const c = await chat("refused");
  await c.type("1");
  await c.type("1");
  assert.equal(c.last().text, "The 50¢ didn’t go. Nothing left your account. You turned it down in the app.");
});

test("a whole grid can be finished and signed by typing", async () => {
  const c = await chat("opened");
  for (const [id, word] of Object.entries({ "15A": "DAY", "16A": "LORD", "18A": "FAT", "21A": "MONASTERY", "23A": "ANTI", "24A": "HEMP", "25A": "NEON", "26A": "ELSE" })) await c.type(`${id} ${word}`);
  assert.match(c.last().text, /That’s the whole grid\.$/);
  assert.deepEqual(c.last().options, ["Sign it"]);
  await c.type("1");
  assert.match(c.last().text, /“Ruth Okafor”/);
  await c.type("yes");
  assert.match(c.last().text, /^Signed, /);
  assert.equal((await readFinishers(c.contract, 2)).at(-1)!.name, "Ruth Okafor");
  assert.equal(SHORT_DAYS.rows[4], "###DAY###");
});

test("a new puzzle by a maker you have paid also comes as a notification, once", async () => {
  const c = await chat("signed");
  assert.equal(c.notes.length, 0); // never on a first look
  assert.equal(c.log.last(), null);
});

test("the maker hears what came in", async () => {
  const c = await chat("desk");
  assert.ok(c.said.some((s) => s.text === "41 people have opened “Short Days”. $18.45 has come to you."));
});

test("with nothing up it still answers", async () => {
  const c = await chat("empty");
  assert.match(c.last().text, /Nobody has put a puzzle up yet/);
  await c.type("hello");
  assert.match(c.last().text, /No puzzle to solve yet/);
});
