// The chat worker's entry: runs inside the Polkadot app with no DOM. It wires the bot to the app's
// chat and to the same adapters the page uses.
//
// - The app may stop the worker once its rooms are closed, and start it again later. So all memory is
//   in host storage, and the first look catches up. Schedule deadline notifications ahead of time.
// - An unhandled rejection can end the worker without a trace. Every promise has a catch or a timeout.
// - Its own room comes first and reports what works, because the app shows no worker logs.

import { getChatManager } from "@parity/product-sdk-host";
import { Drand } from "../chain/clock.ts";
import { ADDRESS } from "../chain/contract.ts";
import { BulletinFiles } from "../chain/files.ts";
import { connect, hostInfo, notify, openLink, openStore, timeout } from "../chain/host.ts";
import { PaseoContract } from "../chain/paseo.ts";
import type { Hex } from "../chain/ports.ts";
import { SWITCHES } from "../chain/switches.ts";
import { APP_URL } from "../site.ts";
import { Bot } from "./bot.ts";
import { CARD_TYPE, drawCards, encodeCard, type ChatManager } from "./card.ts";
import { Log } from "./log.ts";
import { World } from "../state/world.ts";
import { HOME, homeWords, makeScript } from "./script.ts";
import { listLine, typedMessage, withOptions, type Option } from "./text.ts";
import { listen } from "./things.ts";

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
    const { roomId } = await within(chat.registerRoom(request), 12_000, "room");
    if (!roomId) throw new Error("no room");
    return roomId;
  };
  if (SWITCHES.roomIcon && __ROOM_ICON__) {
    try { return await ask(__ROOM_ICON__); } catch (e) { log.note("icon", e); }
  }
  return ask(); // proven: a room with no icon
}

async function main() {
  const chat = await timeout(getChatManager(), 8000, null);
  if (!chat) return; // not inside the app
  const log = new Log();
  const store = await openStore(true);
  // The page's own way to read, seal and open. It shares the page's storage, so an offer made on either
  // is known to both. Photos are put up on the page, so files are only read here.
  let theContract: () => Promise<PaseoContract> = () => Promise.reject(new Error("starting"));
  let named: Promise<string | null> | null = null;
  const ear = listen(new Drand());
  const world = new World({
    sample: false, kv: store, files: new BulletinFiles(() => null), clock: ear,
    reader: () => theContract(), signer: () => theContract(),
    username: () => (named ??= connect().then((s) => s?.username() ?? null).catch(() => null)), // it may ask, so once
    random: (n) => crypto.getRandomValues(new Uint8Array(n)),
  });
  const script = makeScript(world, ear, store);

  const sendText = async (roomId: string, text: string) => {
    await within(chat.sendMessage(roomId, { tag: "Text", value: { text } }, { alt: listLine(text) }), 10_000, "message");
  };
  const post = async (roomId: string, text: string, options: readonly Option[]) => {
    if (SWITCHES.cardButtons && options.length > 0) {
      try {
        const payload = encodeCard({ room: roomId, text, options: [...options] });
        await within(chat.sendMessage(roomId, { tag: "Custom", value: { messageType: CARD_TYPE, payload } }, { alt: listLine(text) }), 10_000, "card");
        return;
      } catch (e) { log.note("card", e); }
    }
    await sendText(roomId, withOptions(text, options, script.words.ask));
  };

  // The app starts the worker for a message in flight, so listen before anything slow. Messages wait
  // here until the bot is ready.
  let open: (bot: Bot) => void = () => undefined;
  const ready = new Promise<Bot>((r) => { open = r; });
  let home: string | null = null, fresh = false;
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
  try { home = await registerRoom(chat, log, HOME.source, HOME.name); } catch (e) { log.note("home", e); }
  if (home) {
    await store.set("home-room", home);
    const build = await store.get<string>("build");
    fresh = build === null;
    if (build !== null && build !== __BUILD__) await say(homeWords.updated(__BUILD__));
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
    openPage: (url = APP_URL) => openLink(url),
    registerRoom: (source, name) => registerRoom(chat, log, source, name),
    notify: (text) => (home ? notify(text) : Promise.resolve(null)),
  });
  await bot.start(home && HOME.acts ? { source: HOME.source, id: home } : undefined);
  const info = await hostInfo();
  const app = info ? `${info.name} ${info.version} (${info.platform})` : "?";
  status = () => homeWords.status({ signedIn: !!session?.signing(), problem: log.last(), build: __BUILD__, app });
  open(bot);

  let said = (await store.get<string>("status")) ?? "";
  let saidAt = 0;
  for (;;) {
    try { await bot.tick(); } catch (e) { log.note("look", e); }
    // The first look greets whoever is signed in. Nobody is, or the network is away: say what this is.
    if (fresh && bot.seen === 0) await say(homeWords.hello);
    fresh = false;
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
