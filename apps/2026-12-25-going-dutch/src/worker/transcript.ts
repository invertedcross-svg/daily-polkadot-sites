// The chat, played on the sample through the real bot. Every line the product says comes from the bot.
// Run: npm run chat-sample -- <file>
import { joinCall, readPost } from "../chain/dutch.ts";
import { localStore } from "../chain/host.ts";
import { BOATS, MARKET, PEOPLE, sample, SampleFiles, type Name } from "../demo/sample.ts";
import { openStage } from "../demo/scenario.ts";
import { day } from "../ui/lines.ts";
import { Bot } from "./bot.ts";
import { Log } from "./log.ts";
import { HOME, makeScript, type Wish } from "./script.ts";

const lines: string[] = [];
const { contract } = openStage(sample, "start", 0);
let shown = "";
function phone(who: Name) {
  const wishes: Wish[] = [];
  const files = new SampleFiles(contract), script = makeScript({ until: (f) => files.until(f), keep: async (f) => { files.store(f); }, has: async () => true, name: async () => who, wishes: async () => wishes, wish: async (w) => { wishes.push(w); } });
  const at = () => { if (shown !== who) { shown = who; lines.push("", `[${who}’s phone, room “${HOME.name}”]`); } };
  const bot = new Bot({
    script, store: localStore(null), log: new Log(), memoryKey: `chat-${who}`,
    contract: async () => contract.as(PEOPLE[who]), canSign: () => true, registerRoom: async () => "room",
    openPage: async () => { lines.push("  (the page opens)"); },
    post: async (_room, text, options) => { at(); lines.push(`${HOME.name}: ${text}`); if (options.length) lines.push(`  buttons: ${options.map((o) => o.title).join(" | ")}`); },
    notify: async (text, at) => { lines.push(at ? `  (set for ${day(at)}, in case the app is shut: ${text})` : `  (notification: ${text})`); return 1; }, unnotify: async () => undefined,
  });
  return {
    look: () => bot.tick(),
    say: async (text: string) => { at(); lines.push(`${who}: ${text}`); await bot.onText("room", text); },
    press: async (option: string, title: string) => { at(); lines.push(`${who} presses: ${title}`); await bot.onPress("room", option); },
  };
}
const joins = async (who: Name, id: number) => { const p = await readPost(contract, id); contract.as(PEOPLE[who]).run(joinCall(p, who)); };

async function play(): Promise<void> {
  const [noor, ivo] = [phone("Noor"), phone("Ivo")];
  await ivo.look();
  await noor.look();
  await noor.say("I need boats");
  await noor.press("confirm:yes", "Yes");
  await noor.say("dragons");
  await noor.look();
  for (const n of ["Ines", "Karl", "Mara"] as const) await joins(n, BOATS);
  await noor.look();
  await noor.say("money?");
  await noor.press("take", "Collect 46¢");
  lines.push("", "(Noor gets Night market on the page.)");
  await joins("Noor", MARKET);
  await ivo.look();
  lines.push("", "(Twelve days pass and nobody else joins.)");
  contract.advance(12 * 86_400);
  await noor.look();
  await noor.press(`keep-${BOATS}`, "Keep Harbor boats up");
}

await play();
const text = `# The chat, played on the sample\n\nNot a capture from the Polkadot app: this is the product's own worker code on the fake chain.\n${lines.join("\n")}\n`;
// Node only, and the page's tsconfig has no Node types: hence the two small declarations.
declare const process: { argv: string[]; stdout: { write(s: string): void } };
const file = process.argv[2];
if (file) ((await import("node:" + "fs")) as { writeFileSync(p: string, s: string): void }).writeFileSync(file, text);
else process.stdout.write(text);
