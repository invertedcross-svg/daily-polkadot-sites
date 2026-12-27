// The chat's sample. It plays Theo's call through the real bot on the fake chain, on both phones, and
// writes the conversation, so you, the fresh reader and the reviewers can read it before anyone holds a
// phone. Every line the product says comes out of the bot.
// Run: npm run chat-sample -- <file>     (the checks write .quality/chat-transcript.md)
import { localStore } from "../chain/host.ts";
import { NOTES, PEOPLE, sample, secretOf } from "../demo/sample.ts";
import { openStage } from "../demo/scenario.ts";
import { clock, readTimesIn } from "../domain/words.ts";
import { Bot } from "./bot.ts";
import { Log } from "./log.ts";
import { HOME, makeScript } from "./script.ts";
import type { Option } from "./text.ts";

readTimesIn("America/New_York");
const ROOM = "room-1";
const lines: string[] = [];
const { contract } = openStage(sample, "stopped", 0); // an hour after this, Theo asks Lina again

async function phone(name: "Lina" | "Theo") {
  const who = PEOPLE[name === "Lina" ? "lina" : "theo"];
  let offers: Option[] = [];
  const put = (line: string) => { lines.push(`${clock(contract.now()).replace("\u00a0", " ")}  [${name}’s phone] ${line}`); };
  const bot = new Bot({
    script: makeScript({ secret: async () => secretOf(who), me: async () => NOTES[name === "Theo" ? "theo" : "ada"]!, names: async () => ({}), random: (n) => new Uint8Array(n).fill(9) }),
    store: localStore(null), log: new Log(), memoryKey: "chat", contract: async () => contract, canSign: () => true, openPage: async () => put("(the page opens)"), registerRoom: async () => ROOM,
    post: async (_room, text, options) => { put(`${HOME.name}: ${text}`); if (options.length) { offers = [...options]; put(`  options: ${options.map((o) => o.title).join(" | ")}`); } },
    notify: async (text) => put(`  (notification: ${text})`),
  });
  await bot.start({ source: HOME.source, id: ROOM });
  const mine = async (f: () => Promise<void>) => { contract.as(who); await f(); };
  return {
    look: () => mine(() => bot.tick()),
    type: (text: string) => mine(async () => { put(`${name}: ${text}`); await bot.onText(ROOM, text); }),
    press: (title: string) => mine(async () => { const o = offers.find((x) => x.title.startsWith(title)); if (!o) throw new Error(`${name} has no "${title}"`); put(`${name} picks: ${o.title}`); await bot.onPress(ROOM, o.id); }),
  };
}

const [lina, theo] = [await phone("Lina"), await phone("Theo")];
await lina.look();
await theo.look();
contract.advance(1800);
await theo.press("Ask Lina again");
await theo.press("Yes");
await theo.look();
await lina.look();
contract.advance(60);
await lina.press("I’m ready");
await theo.look();
contract.advance(60);
await theo.press("Start the clock");
await lina.look();
contract.advance(11 * 60);
await theo.look();
await theo.press("Keep going");
contract.advance(6 * 60);
await theo.look();
await theo.type("5");
await theo.type("yes");
contract.advance(3 * 60);
await lina.press("Stop the clock");
await theo.look();
await theo.type("thanks");
await lina.press("My link");
contract.advance(600);
await theo.type("10");
await theo.press("Yes");
await lina.look();
await lina.press("Not now");
await theo.look();
await lina.press("Close my page");

const text = `# The chat, played on the sample\n\nNot a capture from the Polkadot app: this is the product's own worker code on the fake chain. Lina sells her time at $1 a minute. Theo has called her once before.\n\n${lines.map((l) => l.replace(/\n/g, "\n    ")).join("\n")}\n`;
// Node only, and the page's tsconfig has no Node types: hence the two small declarations.
declare const process: { argv: string[]; stdout: { write(s: string): void } };
const file = process.argv[2];
if (file) ((await import("node:" + "fs")) as { writeFileSync(p: string, s: string): void }).writeFileSync(file, text);
else process.stdout.write(text);
