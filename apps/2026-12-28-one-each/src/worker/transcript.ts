// Plays the sample's week through the chat and prints what each phone shows, for the reviewers.
import { FakeContract } from "../chain/fake.ts";
import { fakeProof, joinCall, rules, type World } from "../chain/gives.ts";
import { localStore } from "../chain/host.ts";
import { NONE } from "../domain/give.ts";
import { at } from "../domain/when.ts";
import { Bot } from "./bot.ts";
import { Log } from "./log.ts";
import { HOME, homeWords, makeScript } from "./script.ts";

const lines: string[] = [];
const c = new FakeContract<World>(rules, at(2026, 12, 29, 9));
const who = (n: number) => `0x${(0x1000 + n).toString(16).padStart(40, "0")}`;
function phone(n: number, name: string) {
  const me = who(n);
  const bot = new Bot({
    script: makeScript({ box: async () => NONE, proof: async () => fakeProof(me) }), store: localStore(null), log: new Log(), memoryKey: name, contract: async () => c.as(me), canSign: () => true,
    openPage: async () => undefined, registerRoom: async () => me, notify: async () => undefined,
    post: async (_r, text, options) => { lines.push(`${HOME.name}, to ${name}: ${text}`); if (options.length) lines.push(`  buttons: ${options.map((o) => o.title).join(" | ")}`); },
  });
  return {
    start: async () => { await bot.start({ source: HOME.source, id: me }); lines.push(`${HOME.name}, to ${name}: ${homeWords.hello}`); await bot.tick(); },
    look: () => bot.tick(),
    say: async (t: string) => { lines.push(`${name}: ${t}`); await bot.onText(me, t); },
  };
}
const day = (text: string, t: number) => { lines.push(`\n## ${text}\n`); c.advance(Math.max(0, t - c.now())); };

const [giver, a, b, d] = [phone(0, "the baker"), phone(1, "Ana"), phone(2, "Ben"), phone(3, "Cleo")];
const all = async () => { for (const p of [giver, a, b, d]) await p.look(); };
lines.push("## Tuesday, 9 am\n");
await giver.start();
await giver.say("hi");
await giver.say("2 loaves, the side door until noon, Saturday 10 am, every week");
await giver.say("1");
day("Wednesday: Ana, Ben and Cleo open the link and tap One for me", at(2026, 12, 30, 12));
for (const n of [1, 2, 3]) c.as(who(n)).run(joinCall(1, 1, NONE, fakeProof(who(n))));
await a.start();
await b.start();
await d.start();
await giver.look();
day("Saturday, 10 am", at(2027, 1, 2, 10));
await all();
await giver.say("1");
c.advance(10);
await giver.look();
await giver.say("1");
await all();
day("At the side door", at(2027, 1, 2, 10, 30));
await a.say("1");
await a.say("1");
await all();
day("Noon: Ben hasn’t come", at(2027, 1, 2, 12));
await all();
await giver.say("1");
await giver.say("1");
await all();
await d.say("1");
await d.say("1");
await all();
const text = `# The chat, played on the sample\n\nNot a capture from the Polkadot app: this is the product's own worker code on the fake chain.\n\n${lines.join("\n")}\n`;
declare const process: { argv: string[]; stdout: { write(s: string): void } };
const file = process.argv[2];
if (file) ((await import("node:" + "fs")) as { writeFileSync(p: string, s: string): void }).writeFileSync(file, text);
else process.stdout.write(text);
