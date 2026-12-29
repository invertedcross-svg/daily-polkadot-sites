// The chat worker's entry: runs inside the Polkadot app with no DOM. It wires the bot to the app's
// chat and to the same adapters the page uses.
//
// - The app may stop the worker once its rooms are closed, and start it again later. So all memory is
//   in host storage, and the first look catches up. Schedule deadline notifications ahead of time.
// - An unhandled rejection can end the worker without a trace. Every promise has a catch or a timeout.
// - Its own room comes first and reports what works, because the app shows no worker logs.

import { getChatManager } from "@parity/product-sdk-host";
import { bytesToHex } from "viem";
import { ADDRESS } from "../chain/contract.ts";
import { connect, hostInfo, notify, openLink, openStore, timeout } from "../chain/host.ts";
import { PaseoContract } from "../chain/paseo.ts";
import type { Hex } from "../chain/ports.ts";
import { SWITCHES } from "../chain/switches.ts";
import { APP_URL } from "../site.ts";
import { Bot } from "./bot.ts";
import { CARD_TYPE, drawCards, encodeCard, type ChatManager } from "./card.ts";
import { Log } from "./log.ts";
import { BOOK, toBook } from "../state/book.ts";
import { World } from "../state/world.ts";
import { HOME, homeWords, makeScript } from "./script.ts";
import { listLine, typedMessage, withOptions, type Option } from "./text.ts";

declare const __ROOM_ICON__: Hex | ""; // build-worker.mjs: icon.png as hex
declare const __BUILD__: string; // build-worker.mjs: when this bundle was built (UTC)

const LOOK_MS = 15_000;
const STATUS_MS = 10 * 60_000;
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** `p`, or a rejection after `ms`. It clears its timer and always settles, so nothing is left to reject later. */
const within = <T>(p: Promise<T>, ms: number, what: string) => new Promise<T>((resolve, reject) => {
  const timer = setTimeout(() => reject(new Error(`no answer to ${what}`)), ms);
  p.then((v) => { clearTimeout(timer); resolve(v); }, (e: unknown) => { clearTimeout(timer); reject(e); });
});

async function registerRoom(chat: ChatManager, log: Log, source: string, name: string): Promise<string> {
  const ask = async (icon?: Hex) => {
    // Android refuses any config but this one.
    const request = { roomIdSource: source, name, icon: icon && { tag: "Inline" as const, value: icon }, config: { productSource: false, reactionDetails: false } };
    const { roomId } = await within(chat.registerRoom(request), 12_000, "the room request");
    if (!roomId) throw new Error("an empty room id");
    return roomId;
  };
  if (SWITCHES.roomIcon && __ROOM_ICON__) {
    try { return await ask(__ROOM_ICON__); } catch (e) { log.note("room icon", e); }
  }
  return ask(); // proven: a room with no icon
}

async function main() {
  const chat = await timeout(getChatManager(), 8000, null);
  if (!chat) return; // not inside the app
  const log = new Log();
  const store = await openStore(true);
  // The page's own way to make and remember links. The rooms for a decider's yes stay with the page.
  let theContract: () => Promise<PaseoContract> = () => Promise.reject(new Error("still starting"));
  const desk = new World({
    sample: false, kv: store, reader: () => theContract(), signer: () => theContract(), username: async () => null,
    files: { put: async () => { throw new Error("photos are added on the page"); }, get: async () => null },
    live: { live: () => false, publish: async () => false, subscribe: () => () => undefined },
    random: (n) => bytesToHex(crypto.getRandomValues(new Uint8Array(n))),
  });
  const script = makeScript(async () => toBook(await store.get(BOOK)), desk);

  const sendText = async (roomId: string, text: string) => {
    await within(chat.sendMessage(roomId, { tag: "Text", value: { text } }, { alt: listLine(text) }), 10_000, "a message");
  };
  const post = async (roomId: string, text: string, options: readonly Option[]) => {
    if (SWITCHES.cardButtons && options.length > 0) {
      try {
        const payload = encodeCard({ room: roomId, text, options: [...options] });
        await within(chat.sendMessage(roomId, { tag: "Custom", value: { messageType: CARD_TYPE, payload } }, { alt: listLine(text) }), 10_000, "a card");
        return;
      } catch (e) { log.note("card", e); }
    }
    await sendText(roomId, withOptions(text, options, script.words.ask));
  };

  // The app starts the worker for a message in flight, so listen before anything slow. Messages wait
  // here until the bot is ready.
  let open: (bot: Bot) => void = () => undefined;
  const ready = new Promise<Bot>((r) => { open = r; });
  let home: string | null = null;
  let status = () => "";
  const say = async (text: string) => { if (home) await sendText(home, text).catch((e: unknown) => log.note("message", e)); };
  chat.subscribeAction((action) => {
    const typed = typedMessage(action);
    if (!typed) return;
    void ready
      .then((bot) => (typed.roomId === home && (!HOME.acts || /^\s*status\s*$/i.test(typed.text)) ? say(status()) : bot.onText(typed.roomId, typed.text)))
      .catch((e: unknown) => log.note("reply", e));
  });
  if (SWITCHES.cardButtons) {
    chat.onCustomMessageRenderingRequest(drawCards((roomId, id) => ready.then((bot) => bot.onPress(roomId, id)).catch((e: unknown) => log.note("press", e))));
  }

  // dot.li runs the worker in a browser with no chat. Stay silent there: a notification would open a
  // permission prompt over the page.
  try { home = await registerRoom(chat, log, HOME.source, HOME.name); } catch (e) { log.note("home room", e); }
  if (home) {
    await store.set("home-room", home);
    const build = await store.get<string>("build");
    if (build === null) await say(homeWords.hello);
    else if (build !== __BUILD__) await say(homeWords.updated(__BUILD__));
    await store.set("build", __BUILD__);
  }

  const session = await connect();
  let contract: PaseoContract | null = null;
  theContract = async () => {
    contract ??= await PaseoContract.open();
    const signing = session?.signing() ?? null;
    contract.setSigning(signing);
    // With no account here, read as the account the page last used.
    const saved = signing ? null : await store.get<{ h160?: unknown }>("account");
    contract.watching = typeof saved?.h160 === "string" && /^0x[0-9a-f]{40}$/.test(saved.h160) ? saved.h160 : null;
    return contract;
  };

  const bot = new Bot({
    script, store, log, post,
    memoryKey: `chat:${ADDRESS}`,
    contract: theContract,
    canSign: () => !!session?.signing(),
    openPage: () => openLink(APP_URL),
    registerRoom: (source, name) => registerRoom(chat, log, source, name),
    notify: (text) => (home ? notify(text) : Promise.resolve(null)),
  });
  await bot.start(home && HOME.acts ? { source: HOME.source, id: home } : undefined);
  const info = await hostInfo();
  const app = info ? `${info.name} ${info.version} (${info.platform})` : "unknown app";
  status = () => homeWords.status({ signedIn: !!session?.signing(), account: !!contract?.watching, rooms: bot.seen, problem: log.last(), build: __BUILD__, app });
  open(bot);

  let said = (await store.get<string>("status")) ?? "";
  let saidAt = 0;
  for (;;) {
    try { await bot.tick(); } catch (e) { log.note("look", e); }
    // A new status goes out at most every ten minutes, except the first.
    const now = status();
    if (now !== said && Date.now() - saidAt > STATUS_MS) {
      said = now;
      saidAt = Date.now();
      await say(now);
      await store.set("status", now);
    }
    await sleep(LOOK_MS);
  }
}

try {
  (globalThis as { addEventListener?: (type: string, f: (e: { preventDefault?(): void }) => void) => void })
    .addEventListener?.("unhandledrejection", (e) => { e.preventDefault?.(); });
} catch { /* no events in this host */ }
main().catch(() => undefined);
