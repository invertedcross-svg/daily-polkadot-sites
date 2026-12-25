// The chat's sample: Nora's and Wren's Saturday through the real bot on the fake chain, written out,
// so it can be read as a conversation before anyone holds a phone. Nothing the product says is typed
// here: every one of its lines comes out of the bot.
// Run: npm run chat-sample -- <file>     (the checks write .quality/chat-transcript.md)
import { collectCall, openCall } from "../chain/market.ts";
import { localStore } from "../chain/host.ts";
import { formatCash } from "../domain/cash.ts";
import { NEXT_WEEK, ONE, PEOPLE, REST, sample, saturday, type Stage } from "../demo/sample.ts";
import { openStage } from "../demo/scenario.ts";
import { clock, useZone } from "../domain/words.ts";
import { Bot } from "./bot.ts";
import { Log } from "./log.ts";
import { HOME, makeScript, type Follow, type Tells } from "./script.ts";

useZone("America/Los_Angeles");
const lines: string[] = [];

async function phone(stage: Stage, me: string, who: string, follow: Follow[] = []) {
  const contract = openStage(sample, stage, 0).contract.as(me);
  const store = localStore(null);
  const tells: Tells = {};
  const bot = new Bot({
    script: makeScript({ follow: async () => follow, name: async () => who, tells: async () => tells, tell: async (s, price, at) => { tells[s.id] = { price: formatCash(price), at }; } }), store, log: new Log(), memoryKey: "chat",
    contract: async () => contract, canSign: () => true, registerRoom: async () => "room", openPage: async () => { lines.push("  (the page opens)"); },
    post: async (_room, text, options) => { lines.push(`${HOME.name}: ${text}`); if (options.length) lines.push(`  buttons: ${options.map((o) => o.title).join(" | ")}`); },
    notify: async (text) => { lines.push(`  (notification: ${text})`); },
  });
  await bot.start({ source: HOME.source, id: "room" });
  const say = async (text: string) => { lines.push(`${who}: ${text}`); await bot.onText("room", text); };
  const at = async (time: number, day = "") => { contract.clock = time; lines.push("", `(${day}${clock(time)})`); };
  return { contract, bot, say, at };
}

async function play(): Promise<void> {
  lines.push("## Nora’s phone", "", "(Nora once asked the page to say when Halloran Flowers opens again. It is 1:26 pm.)");
  const n = await phone("start", PEOPLE.nora, "Nora", [{ grower: PEOPLE.wren, stall: "Halloran Flowers", after: 0 }]);
  await n.bot.tick();
  await n.say("7.50");
  await n.at(ONE + 27 * 60 + 5);
  await n.bot.tick();
  await n.say("Take a bunch, $7.50");
  await n.say("2");
  await n.say("1");
  await n.say("1");
  for (const r of REST.slice(0, 2)) n.contract.as(r.by).advance(0).clock = ONE + r.min * 60 + r.sec, n.contract.run(r.call).as(PEOPLE.nora);
  await n.at(ONE + 31 * 60);
  await n.bot.tick();
  await n.say("How low is it now?");
  for (const r of REST.slice(2)) { n.contract.clock = Math.max(n.contract.clock, ONE + r.min * 60 + r.sec); n.contract.as(r.by).run(r.call).as(PEOPLE.nora); }
  await n.at(ONE + 34 * 60);
  await n.bot.tick();
  await n.at(ONE + 41 * 60);
  await n.say("got them");
  await n.say("1");
  await n.at(NEXT_WEEK + 125, "the next Saturday, ");
  n.contract.clock = NEXT_WEEK;
  n.contract.as(PEOPLE.wren).run(openCall(saturday(NEXT_WEEK, 9))).as(PEOPLE.nora).advance(125);
  await n.bot.tick();
  await n.say("What’s left?");

  lines.push("", "## Wren’s phone, on another run of the same Saturday", "", "(1:26 pm)");
  const w = await phone("start", PEOPLE.wren, "Wren");
  await w.bot.tick();
  await w.say("who’s in?");
  await w.say("1");
  await w.say("1");
  for (const r of REST) { w.contract.clock = ONE + r.min * 60 + r.sec; w.contract.as(r.by).run(r.call).as(PEOPLE.wren); }
  await w.at(ONE + 34 * 60);
  await w.bot.tick();
  for (const p of ["bea", "idris", "june", "omar", "pilar", "kit", "wendell", "theo", "ana", "joss", "marguerite"] as const) w.contract.as(PEOPLE[p]).run(collectCall(1)).as(PEOPLE.wren);
  await w.at(ONE + 95 * 60, "Hollis hasn’t come, ");
  await w.say("Take the last money");
  await w.say("1");
}

await play();
const text = `# The chat, played on the sample\n\nNot a capture from the Polkadot app: this is the product's own worker code on the fake chain.\n\n${lines.join("\n")}\n`;
// Node only, and the page's tsconfig has no Node types: hence the two small declarations.
declare const process: { argv: string[]; stdout: { write(s: string): void } };
const file = process.argv[2];
if (file) ((await import("node:" + "fs")) as { writeFileSync(p: string, s: string): void }).writeFileSync(file, text);
else process.stdout.write(text);
