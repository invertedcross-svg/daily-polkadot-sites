// The chat's sample: the week in PRODUCT.md through the real bot on the fake chain, on three phones,
// so the fresh reader and the reviewers can read the chat before anyone holds a phone. Every line the
// product says comes out of the bot.
// Run: npm run chat-sample -- <file>     (the checks write .quality/chat-transcript.md)
import { lockCall, rules, type World } from "../chain/deposits.ts";
import { FakeContract } from "../chain/fake.ts";
import { localStore } from "../chain/host.ts";
import { DEALS, PEOPLE, sampleBook, type Name } from "../demo/sample.ts";
import { UNIT } from "../domain/cash.ts";
import { termsOf } from "../domain/link.ts";
import { at } from "../domain/when.ts";
import { Bot } from "./bot.ts";
import { Log } from "./log.ts";
import { HOME, homeWords, makeScript } from "./script.ts";

const lines: string[] = [];
const contract = new FakeContract<World>(rules, at(2027, 1, 1, 10));
for (const who of Object.values(PEOPLE)) contract.fund(who, 900n * UNIT);

function phone(who: Name) {
  const name = who[0]!.toUpperCase() + who.slice(1);
  const bot = new Bot({
    script: makeScript(async () => sampleBook(who)), store: localStore(null), log: new Log(), memoryKey: `chat ${who}`,
    contract: async () => contract.as(PEOPLE[who]), canSign: () => true, registerRoom: async () => who,
    openPage: async () => { lines.push("  (the page opens)"); },
    post: async (_room, text, options) => { lines.push(`${HOME.name}, to ${name}: ${text}`); if (options.length) lines.push(`  buttons: ${options.map((o) => o.title).join(" | ")}`); },
    notify: async () => undefined,
  });
  return {
    start: async () => { await bot.start({ source: HOME.source, id: who }); lines.push(`${HOME.name}, to ${name}: ${homeWords.hello}`); await bot.tick(); },
    look: () => bot.tick(),
    say: async (text: string) => { lines.push(`${name}: ${text}`); await bot.onText(who, text); },
  };
}
const day = (text: string, t: number) => { lines.push(`\n## ${text}\n`); contract.advance(t - contract.now()); };

async function play(): Promise<void> {
  const [dan, priya, sam] = [phone("dan"), phone("priya"), phone("sam")];
  const all = async () => { for (const p of [dan, priya, sam]) await p.look(); };
  lines.push("## Friday, 10 am\n");
  for (const p of [dan, priya, sam]) await p.start();
  day("Friday, 10:20 am: Priya puts $150 down on the page", at(2027, 1, 1, 10, 20));
  contract.as(PEOPLE.priya).run(lockCall({ ...DEALS.trailer, terms: termsOf(DEALS.trailer) }));
  await all();
  day("Saturday, 6:30 pm", at(2027, 1, 2, 18, 30));
  await all();
  day("Sunday, 4 pm", at(2027, 1, 3, 16));
  await dan.say("2");
  await dan.say("400 broken ramp");
  await dan.say("40 a corner of the ramp broke off");
  await dan.say("yes");
  await all();
  await priya.say("why?");
  await priya.say("0");
  await priya.say("no");
  await priya.say("25");
  await priya.say("1");
  await all();
  await dan.say("1");
  await dan.say("1");
  await all();
  day("The next week: Dan lends the flat to Noor, Noor doesn’t answer, and Sam settles it", at(2027, 1, 4, 9));
  const noor = phone("noor");
  await noor.start();
  contract.as(PEOPLE.noor).run(lockCall({ ...DEALS.flat, terms: termsOf(DEALS.flat) }));
  await all();
  await dan.say("120 the oven door is cracked");
  await dan.say("1");
  await noor.look();
  day("Wednesday, two days later", at(2027, 1, 6, 10));
  await all();
  await sam.say("80");
  await sam.say("1");
  await all();
  await noor.look();
  day("One that nobody touches: Mei brings the camera back and forgets", at(2027, 1, 6, 11));
  const mei = phone("mei");
  await mei.start();
  const camera = { ...DEALS.camera, backAt: at(2027, 1, 9, 9) };
  contract.as(PEOPLE.mei).run(lockCall({ ...camera, terms: termsOf(DEALS.camera) }));
  day("Saturday, 9 am", at(2027, 1, 9, 9));
  await mei.look();
  await mei.say("1");
  await mei.say("1");
  await mei.look();
}

await play();
const text = `# The chat, played on the sample\n\nNot a capture from the Polkadot app: this is the product's own worker code on the fake chain.\n\n${lines.join("\n")}\n`;
// Node only, and the page's tsconfig has no Node types: hence the two small declarations.
declare const process: { argv: string[]; stdout: { write(s: string): void } };
const file = process.argv[2];
if (file) ((await import("node:" + "fs")) as { writeFileSync(p: string, s: string): void }).writeFileSync(file, text);
else process.stdout.write(text);
