// The chat, played on the sample through the real bot. Every line the product says comes from the bot.
// Run: npm run chat-sample -- <file>
import { buyCall, readTeacher } from "../chain/nineleft.ts";
import { localStore } from "../chain/host.ts";
import { INES, PEOPLE, sample, TONIGHT } from "../demo/sample.ts";
import { openStage } from "../demo/scenario.ts";
import { day, time } from "../domain/words.ts";
import { Bot } from "./bot.ts";
import { Log } from "./log.ts";
import { makeScript } from "./script.ts";

const lines: string[] = [];
const { contract } = openStage(sample, "start", 0);
const clock = () => { const now = contract.now(); return `${day("America/New_York", now)}, ${time("America/New_York", now)}`; };

let shown = "";
function phone(who: "Maren" | "Ines") {
  const names = new Map<string, string>();
  const at = (room: string) => { if (shown !== who + room) { shown = who + room; lines.push("", `[${who}’s phone, room “${names.get(room)}”, ${clock()}]`); } };
  const bot = new Bot({
    script: makeScript({ name: async () => who }), store: localStore(null), log: new Log(), memoryKey: `chat-${who}`,
    contract: async () => contract.as(PEOPLE[who]), canSign: () => true,
    registerRoom: async (source, name) => { names.set(source, name); return source; },
    openPage: async () => { lines.push("  (the page opens)"); },
    post: async (room, text, options) => { at(room); lines.push(`Nine Left: ${text}`); if (options.length) lines.push(`  buttons: ${options.map((o) => o.title).join(" | ")}`); },
    notify: async (text) => { lines.push(`  (notification: ${text})`); },
  });
  const room = (id: number) => [...names.keys()].find((k) => k.endsWith(`with-${id}`))!;
  return {
    look: () => bot.tick(),
    say: async (id: number, text: string) => { at(room(id)); lines.push(`${who}: ${text}`); await bot.onText(room(id), text); },
    press: async (id: number, option: string, title: string) => { at(room(id)); lines.push(`${who} presses: ${title}`); await bot.onPress(room(id), option); },
  };
}

async function play(): Promise<void> {
  const [maren, ines] = [phone("Maren"), phone("Ines")];
  await ines.look();
  await maren.look();
  await maren.say(INES, "heer");
  await maren.say(INES, "here");
  await maren.press(INES, "confirm:yes", "Yes");
  await ines.say(INES, "who");
  // Nadia buys ten on the page, and Ines hears of it
  const t = await readTeacher(contract, INES);
  contract.as(PEOPLE.Nadia).run(buyCall(t, "Nadia"));
  await ines.look();
  await ines.say(INES, "money");
  contract.advance(TONIGHT + 90 * 60 - contract.now());
  await ines.look();
  await maren.say(INES, "leave");
  await maren.press(INES, "confirm:no", "No");
  await maren.say(INES, "how many left?");
  // Dock Road: Rafe has taught nobody for three weeks
  await maren.press(1, "back", "Take $60 back");
  await maren.press(1, "confirm:yes", "Yes");
}

await play();
const text = `# The chat, played on the sample\n\nNot a capture from the Polkadot app: this is the product's own worker code on the fake chain.\n${lines.join("\n")}\n`;
// Node only, and the page's tsconfig has no Node types: hence the two small declarations.
declare const process: { argv: string[]; stdout: { write(s: string): void } };
const file = process.argv[2];
if (file) ((await import("node:" + "fs")) as { writeFileSync(p: string, s: string): void }).writeFileSync(file, text);
else process.stdout.write(text);
