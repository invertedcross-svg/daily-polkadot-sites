// The chat's sample: the evening from PRODUCT.md, played through the real bot on the fake chain, so it
// can be read as a conversation before anyone holds a phone. Every line the product says comes out of
// the bot.
// Run: npm run chat-sample -- <file>     (the checks write .quality/chat-transcript.md)
import { localStore } from "../chain/host.ts";
import { openCall, settleCall, startCall } from "../chain/requests.ts";
import { NIGHT, PEOPLE, put, sample, T_2300, type Stage } from "../demo/sample.ts";
import { openStage } from "../demo/scenario.ts";
import { clockPm } from "../domain/words.ts";
import { Bot } from "./bot.ts";
import { Log } from "./log.ts";
import { HOME, makeScript } from "./script.ts";

const lines: string[] = [];

async function phone(stage: Stage, who: string, players: string[]) {
  const { contract } = openStage(sample, stage, 0);
  const bot = new Bot({
    script: makeScript({ players: async () => players, name: async () => who }), store: localStore(null), log: new Log(), memoryKey: "chat",
    contract: async () => contract, canSign: () => true, registerRoom: async () => "room", openPage: async () => { lines.push("  (the page opens)"); },
    post: async (_room, text, options) => { lines.push(`${HOME.name}: ${text}`); if (options.length) lines.push(`  buttons: ${options.map((o) => o.title).join(" | ")}`); },
    notify: async (text) => { lines.push(`  (notification: ${text})`); },
  });
  await bot.start({ source: HOME.source, id: "room" });
  const say = async (text: string) => { lines.push(`${who}: ${text}`); await bot.onText("room", text); };
  const later = (minutes: number, what = "") => { contract.advance(Math.round(minutes * 60)); lines.push("", `(${clockPm(contract.clock)}${what ? `. ${what}` : ""})`); };
  return { contract, bot, say, later };
}

async function play(): Promise<void> {
  lines.push("## Grace’s phone", "", "(Thursday, 9:41 pm. Grace has scanned the sign on Nina’s piano.)");
  const g = await phone("start", "Grace", [PEOPLE.nina]);
  await g.bot.tick();
  await g.say("At Lst 3");
  await g.say("At Last 3");
  await g.say("1");
  await g.say("See the line");
  g.later(2, "Dee puts $2 more on Dancing Queen");
  put(g.contract, "dee", "Dancing Queen", 2).as(PEOPLE.grace);
  await g.bot.tick();
  await g.say("See the line");
  await g.say("at last 2");
  await g.say("1");
  const start = (pile: number) => g.contract.as(PEOPLE.nina).run(startCall(NIGHT, pile)).as(PEOPLE.grace);
  g.later(3, "Nina plays Moon River");
  start(1);
  g.later(6);
  start(0);
  await g.bot.tick();
  await g.say("thanks!");
  g.later((T_2300 - g.contract.clock) / 60, "Nina closes, collects and sends the rest back");
  g.contract.as(PEOPLE.nina).run(settleCall(NIGHT, [0, 1], [2, 3])).as(PEOPLE.grace);
  await g.bot.tick();
  g.later(7 * 24 * 60 - 175, "The next Thursday");
  g.contract.as(PEOPLE.nina).run(openCall("Nina", "The Alder Room", g.contract.clock + 175 * 60, [])).as(PEOPLE.grace);
  await g.bot.tick();
  await g.say("At Last 2");
  await g.say("Yes");

  lines.push("", "## Ted’s phone", "", "(The same Thursday, 11 pm. Nobody got to Piano Man.)");
  const t = await phone("ted-closed", "Ted", [PEOPLE.nina]);
  await t.bot.tick();
  await t.say("Take $7 back");
  await t.say("1");

  lines.push("", "## Nina’s phone", "", "(9:41 pm)");
  const n = await phone("nina", "Nina", []);
  await n.bot.tick();
  await n.say("1");
  n.later(6);
  await n.bot.tick();
  await n.say("Start At Last");
  n.later((T_2300 - n.contract.clock) / 60);
  await n.bot.tick();
  await n.say("Collect $23");
  await n.say("1");
}

await play();
const text = `# The chat, played on the sample\n\nNot a capture from the Polkadot app: this is the product's own worker code on the fake chain.\n\n${lines.join("\n")}\n`;
// Node only, and the page's tsconfig has no Node types: hence the two small declarations.
declare const process: { argv: string[]; stdout: { write(s: string): void } };
const file = process.argv[2];
if (file) ((await import("node:" + "fs")) as { writeFileSync(p: string, s: string): void }).writeFileSync(file, text);
else process.stdout.write(text);
