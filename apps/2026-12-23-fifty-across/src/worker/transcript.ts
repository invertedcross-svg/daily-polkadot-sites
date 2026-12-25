// The chat's sample. It plays PRODUCT.md's story through the real bot on the fake chain and writes the
// conversation, so it can be read before anyone holds a phone. Every line the product says comes out
// of the bot.
// Run: npm run chat-sample -- <file>     (the checks write .quality/chat-transcript.md)
import { publishCall } from "../chain/fifty.ts";
import { COLD_CASE, ICE_CREAM_VAN, SHORT_DAYS } from "../demo/puzzles.ts";
import { NAMES, PEOPLE, sample, SUNDAY } from "../demo/sample.ts";
import { openStage } from "../demo/scenario.ts";
import { seal } from "../domain/lock.ts";
import { answersOf, shapeOf } from "../domain/puzzle.ts";
import { Bot } from "./bot.ts";
import { Log } from "./log.ts";
import { HOME, homeWords, makeScript } from "./script.ts";
import type { Option } from "./text.ts";

const ROOM = "room-1", RUTH = "Ruth";
const lines: string[] = [];
let offered: readonly Option[] = [];
const { contract, files, kv } = await openStage(sample, "start", 0);
const bot = new Bot({
  script: makeScript({ kv, files, username: async () => NAMES[PEOPLE.ruth]! }), store: kv, log: new Log(), memoryKey: "chat",
  contract: async () => contract, canSign: () => true, registerRoom: async () => ROOM,
  openPage: async () => { lines.push("  (the page opens)"); },
  post: async (_room, text, options) => {
    if (options.length) offered = options; // a menu that has not changed is not repeated
    lines.push(`${HOME.name}: ${text.replace(/\n+/g, "\n    ")}`);
    if (options.length) lines.push(`  buttons: ${options.map((o, i) => `${i + 1}. ${o.title}`).join(" | ")}`);
  },
  notify: async (text) => { lines.push(`  (notification: ${text})`); },
});
const say = async (text: string) => { lines.push(`${RUTH}: ${text}`); await bot.onText(ROOM, text); };
const press = async (title: string) => {
  const o = offered.find((x) => x.title.startsWith(title));
  if (!o) throw new Error(`the chat does not offer "${title}"`);
  lines.push(`${RUTH} presses: ${o.title}`);
  await bot.onPress(ROOM, o.id);
};
const time = (t: string) => lines.push("", `## ${t}`, "");

async function play(): Promise<void> {
  time("Sunday, 8:12 am");
  lines.push(`${HOME.name}: ${homeWords.hello}`);
  await bot.start({ source: HOME.source, id: ROOM });
  await bot.tick();
  await say("leads");
  await press("Another clue");
  await say("5a menu");
  await say("10 across");
  await press("Show a letter");
  await say("axes");
  await say("13a ore");
  await say("14a eats");
  contract.advance(19 * 60);
  time("8:31 am");
  await press("Open the rest");
  await press("Not now");
  await press("Open the rest");
  await press("Yes");
  contract.advance(24 * 60);
  time("8:55 am");
  let slip = true;
  for (const a of answersOf(shapeOf(SHORT_DAYS.rows)).filter((x) => x.dir === "across" && x.cells[0]! >= 36)) {
    const right = a.cells.map((i) => SHORT_DAYS.rows.join("")[i]).join("").toLowerCase();
    if (slip && a.id === "25A") { slip = false; await say("25a nean"); } // a slip, found at the end
    else await say(`${a.id.toLowerCase()} ${right}`);
  }
  await say("25a neon");
  await press("Sign it");
  await press("Yes");
  await say("thanks");
  // June puts one up, and Dev too, whose puzzle Ruth has paid for before.
  time("Wednesday, 8 am");
  contract.advance(SUNDAY + 3 * 86_400 - 12 * 60 - contract.clock);
  let n = 0;
  const up = async (p: typeof ICE_CREAM_VAN, maker: `0x${string}`, title: string) => {
    const s = await seal({ ...p, title }, 3, maker, "", (len) => Uint8Array.from({ length: len }, () => (++n * 7) & 255));
    contract.as(maker).run(publishCall({ title, by: p.by, file: files.seed(s.bytes), lockKey: s.key, grid: s.grid, price: 500_000n, helper: null, share: 0n })).as(PEOPLE.ruth);
    await bot.tick();
  };
  await up(ICE_CREAM_VAN, PEOPLE.june, "Ice Cream Van");
  await say("has");
  time("Christmas Eve");
  contract.advance(86_400);
  await up(COLD_CASE, PEOPLE.dev, "Colder Case");
}

await play();
const text = `# The chat, played on the sample\n\nNot a capture from the Polkadot app: this is the product's own worker code on the fake chain.\n${lines.join("\n")}\n`;
// Node only, and the page's tsconfig has no Node types: hence the two small declarations.
declare const process: { argv: string[]; stdout: { write(s: string): void } };
const file = process.argv[2];
if (file) ((await import("node:" + "fs")) as { writeFileSync(p: string, s: string): void }).writeFileSync(file, text);
else process.stdout.write(text);
