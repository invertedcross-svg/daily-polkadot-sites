// EXAMPLE, rewrite it: the chat's sample. It plays the scenario through the real bot on the fake
// chain and writes the conversation, so you, the fresh reader and the reviewers can read the chat
// before anyone holds a phone. Keep the frame; replace what is said in `play` with your scenario's
// lines, in its order and with its names. Nothing here may be typed-in product text: every line the
// product says comes out of the bot.
// Run: npm run chat-sample -- <file>     (the checks write .quality/chat-transcript.md)
import { putCall, rules } from "../chain/example.ts";
import { FakeContract } from "../chain/fake.ts";
import { localStore } from "../chain/host.ts";
import { UNIT } from "../domain/cash.ts";
import { Bot } from "./bot.ts";
import { Log } from "./log.ts";
import { HOME, script } from "./script.ts";

const [ME, OTHER] = ["0xa1", "0xb2"];
const ROOM = "room-1";
const lines: string[] = [];
const contract = new FakeContract(rules, 1000).fund(ME, 50n * UNIT).fund(OTHER, 50n * UNIT).as(ME);
const bot = new Bot({
  script, store: localStore(null), log: new Log(), memoryKey: "chat",
  contract: async () => contract, canSign: () => true, registerRoom: async () => ROOM,
  openPage: async () => { lines.push("  (the page opens)"); },
  post: async (_room, text, options) => { lines.push(`${HOME.name}: ${text}`); if (options.length) lines.push(`  buttons: ${options.map((o) => o.title).join(" | ")}`); },
  notify: async (text) => { lines.push(`  (notification: ${text})`); },
});
const say = async (who: string, text: string) => { lines.push(`${who}: ${text}`); await bot.onText(ROOM, text); };

async function play(): Promise<void> {
  await bot.start();
  await bot.tick();
  await say("[Person]", "5");
  await say("[Person]", "1");
  contract.as(OTHER).run(putCall(3n * UNIT)).as(ME); // someone else acts, and the room hears of it
  await bot.tick();
}

await play();
const text = `# The chat, played on the sample\n\nNot a capture from the Polkadot app: this is the product's own worker code on the fake chain.\n\n${lines.join("\n")}\n`;
// Node only, and the page's tsconfig has no Node types: hence the two small declarations.
declare const process: { argv: string[]; stdout: { write(s: string): void } };
const file = process.argv[2];
if (file) ((await import("node:" + "fs")) as { writeFileSync(p: string, s: string): void }).writeFileSync(file, text);
else process.stdout.write(text);
