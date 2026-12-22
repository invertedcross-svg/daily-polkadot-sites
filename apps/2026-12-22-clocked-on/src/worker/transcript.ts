// The chat as a conversation: PRODUCT.md's Friday, played through the real bot and script on the fakes.
// Every line the product says comes from that code. Only what the two people type is written here.
//
//   npm run chat-sample -- <file>

import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { roomOf, type Signal } from "../chain/backup.ts";
import { FakeContract, FakeLive } from "../chain/fake.ts";
import { localStore } from "../chain/host.ts";
import { rules, type LogState } from "../chain/log.ts";
import { DEVON, DEVON_SEED, MARISOL, MORNING, morning, NAMES, PAIR, PERIOD, sample, SECRET, ZONE } from "../demo/sample.ts";
import { seeded } from "../demo/scenario.ts";
import { addressOf } from "../domain/yes.ts";
import { Backup } from "../state/backup.ts";
import { clockIn } from "../words.ts";
import { bytesToHex } from "viem";
import { Bot } from "./bot.ts";
import { Log } from "./log.ts";
import { HOME, makeScript, status } from "./script.ts";
import { withOptions } from "./text.ts";

const ROOM = "room";
const says = clockIn(ZONE);
const page: string[] = [];
let shown = ""; // whose phone the last line was on

const live = new FakeLive<Signal>();
/** One person's app: a worker, its storage and its room. Nothing is written down until `on`. */
async function phone(name: string, contract: FakeContract<LogState>, more: Record<string, unknown>) {
  let on = false;
  const kv = localStore(null);
  for (const [key, value] of Object.entries({ name, ...more })) await kv.set(key, value);
  const put = (who: string, text: string) => {
    if (!on) return;
    if (shown !== name) page.push(`## ${name}`);
    shown = name;
    page.push(`**${who}, ${says.time(contract.now())}**  \n${text.replace(/\n+/g, "  \n")}`);
  };
  const backup = new Backup(kv, live, () => contract.now());
  const script = makeScript({
    kv, backup, zone: ZONE, secret: async () => SECRET, seed: async () => DEVON_SEED, account: () => DEVON,
    bell: { ring: async () => 1, cancel: async () => undefined }, openPage: async () => undefined,
  });
  const bot = new Bot({
    script, store: kv, log: new Log(), memoryKey: "chat", contract: async () => contract, canSign: () => true,
    openPage: async () => undefined, registerRoom: async () => ROOM, notify: async () => undefined,
    // As main.ts sends it while the app draws no buttons: numbered lines.
    post: async (_room, text, options) => put(HOME.name, withOptions(text, options, script.words.ask)),
  });
  await bot.start({ source: HOME.source, id: ROOM });
  await backup.hear(() => undefined);
  await backup.listen(() => undefined);
  await bot.tick(); // weeks ago: the hello
  on = true;
  return {
    bot, put,
    async types(text: string) { put(name.split(" ")[0]!, text); await bot.onText(ROOM, text); },
  };
}

const hers = new FakeContract(rules, sample.start);
morning(hers, seeded(sample.seed));
const his = new FakeContract(rules, MORNING).as(addressOf(bytesToHex(DEVON.key)));
const marisol = await phone(NAMES.marisol, hers, { pair: PAIR, period: PERIOD });
const devon = await phone(NAMES.devon, his, { backing: [PAIR] });
/** Moves both phones' clocks to a time on Friday. */
const at = (h: number, m: number) => { for (const c of [hers, his]) c.advance(MORNING - 410 * 60 + (h * 60 + m) * 60 - c.now()); };
const arrives = () => new Promise((r) => setTimeout(r, 20));

at(6, 52); await marisol.types("in");
at(12, 46); await marisol.types("no lunch");
at(12, 47); await marisol.types("ask devon"); await arrives();
at(12, 51); await devon.bot.tick();
at(12, 52); await devon.types("yes"); await arrives();
await marisol.bot.tick();
at(15, 32); await marisol.types("out");
at(15, 40); await marisol.types("stub 80");
marisol.put("Marisol", "status");
// main.ts answers this one itself, with the same line.
marisol.put(HOME.name, status({ signedIn: true, account: true, problem: null, build: "sample", app: "sample" }));

const out = process.argv[2];
const text = `# ${HOME.name}: the chat, played on the sample\n\nThe product’s own code wrote its side. This is not a capture from a phone.\n\n${page.join("\n\n")}\n`;
if (out) { mkdirSync(dirname(out), { recursive: true }); writeFileSync(out, text); } else process.stdout.write(text);
