// The product chat worker: runs inside the Polkadot app while it is alive, with no DOM. It shares
// src/domain and src/chain with the page, so the club's rules, the receipts and the dough plan
// live in one place.
//
// It also keeps a "The Usual" room of its own in Chats that says, in plain words, whether it is
// signed in, how many bakeries it can see and what went wrong last. Nobody can watch a worker run,
// so that room is how a person (and the next builder) finds out why a bakery's room is missing.

import { getChatManager, getNotificationManager } from "@parity/product-sdk-host";
import { APP_URL, askToSend, connect, openInApp, openStore, timeout, topUpFees } from "../chain/host.ts";
import { CONTRACT, PaseoChain } from "../chain/paseo.ts";
import { Bot, type ChatLike } from "./bot.ts";
import { HOME_NAME, HOME_SOURCE, cleanAlt } from "./logic.ts";

declare const __ROOM_ICON__: string; // set by build-worker.mjs: the icon as a data: URL, for the SDK's room shape only
declare const __BUILD__: string; // set by build-worker.mjs: when this bundle was built (UTC)

const POLL_MS = 15_000;
/** The status line repeats a changed message count no more often than this. */
const STATUS_EVERY_MS = 10 * 60_000;
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const short = (e: unknown) => (e instanceof Error ? e.message : typeof e === "string" ? e : "unknown").slice(0, 160);

// Built so that no promise is ever left to reject unwatched: an unhandled rejection can end a worker in the app.
const within = <T>(p: Promise<T>, ms: number, what: string) =>
  new Promise<T>((resolve, reject) => {
    const t = setTimeout(() => reject(new Error(`no answer to ${what}`)), ms);
    p.then((v) => { clearTimeout(t); resolve(v); }, (e: unknown) => { clearTimeout(t); reject(e); });
  });

interface RoomRequest {
  roomIdSource: string;
  name: string;
  icon: string | undefined;
  config: { productSource: boolean; reactionDetails: boolean; reportSeen: boolean };
}

/** The parts of the SDK's chat manager the worker uses (cast once, at the boundary). */
interface RawChat {
  registerRoom(req: RoomRequest): Promise<unknown>;
  sendMessage(roomId: string, payload: { tag: "Text"; value: { text: string } }, options?: { alt?: string }): Promise<unknown>;
  subscribeAction(f: (a: unknown) => void): unknown;
}

type Codec = "android" | "sdk";
const g = globalThis as { __theUsualRoomCodec?: Codec };

const roomIdOf = (r: unknown): string | null => {
  const id = typeof r === "object" && r !== null ? (r as { roomId?: unknown }).roomId : undefined;
  return typeof id === "string" && id !== "" ? id : null;
};

/**
 * Registers a room, trying Android build 1100's shape (no icon, two-field config) and then the
 * SDK's (build-worker.mjs swaps the codec on globalThis.__theUsualRoomCodec). Remembers what worked.
 */
function roomRegistrar(raw: RawChat, note: (e: string) => void) {
  let works: Codec | null = null;
  const tryOne = async (c: Codec, roomIdSource: string, name: string) => {
    g.__theUsualRoomCodec = c;
    const req: RoomRequest = { roomIdSource, name, icon: c === "android" ? undefined : __ROOM_ICON__, config: { productSource: false, reactionDetails: false, reportSeen: false } };
    const id = roomIdOf(await within(raw.registerRoom(req), 12_000, `the room request (${c} shape)`));
    if (!id) throw new Error(`an empty answer to the room request (${c} shape)`);
    works = c;
    return { roomId: id };
  };
  return async (req: { roomIdSource: string; name: string }) => {
    if (works) return tryOne(works, req.roomIdSource, req.name);
    try { return await tryOne("android", req.roomIdSource, req.name); } catch (e) { note(`room (android shape): ${short(e)}`); }
    try { return await tryOne("sdk", req.roomIdSource, req.name); } catch (e) { note(`room (sdk shape): ${short(e)}`); throw e; }
  };
}

/** A typed message from subscribeAction's payload, or null for anything else. */
function typed(a: unknown): { roomId: string; text: string } | null {
  if (typeof a !== "object" || a === null) return null;
  const o = a as { roomId?: unknown; payload?: { tag?: unknown; value?: { value?: { text?: unknown } } } };
  if (typeof o.roomId !== "string" || o.payload?.tag !== "MessagePosted") return null;
  const text = o.payload.value?.value?.text;
  return typeof text === "string" ? { roomId: o.roomId, text } : null;
}

async function main() {
  const manager = await timeout(getChatManager(), 8000, null);
  if (!manager) return; // not inside the app
  const raw = manager as unknown as RawChat;
  const errors: string[] = [];
  const note = (e: string) => { errors.push(`${new Date().toISOString().slice(11, 16)} UTC ${e}`); if (errors.length > 5) errors.shift(); };
  const store = await openStore(true);
  let texts = 0;
  const register = roomRegistrar(raw, note);
  const chat: ChatLike = {
    registerRoom: register,
    async sendText(roomId, text, alt) {
      await within(raw.sendMessage(roomId, { tag: "Text", value: { text } }, { alt: cleanAlt(alt || text) }), 10_000, "a text message");
      texts++;
    },
  };

  // Our own room first, so a person sees the bot is alive before anything slow happens.
  let home: string | null = null;
  try {
    home = (await register({ roomIdSource: HOME_SOURCE, name: HOME_NAME })).roomId;
    errors.length = 0;
  } catch {
    // No chat here (dot.li in a browser runs the worker too). Stay quiet: a notification now would
    // ask for permission the moment someone opens the page, before anything needs it.
    note(`home room: ${errors.join("; ") || "refused"}`);
  }
  const say = async (text: string) => {
    if (!home) return;
    await chat.sendText(home, text, text).catch((e: unknown) => note(`message: ${short(e)}`));
  };
  let lastSaid = (await store.get<string>("home-said").catch(() => null)) ?? "";
  if (home && !lastSaid) {
    await say("Hi, this is The Usual. Each bakery where you have a usual gets a room here in Chats: your order buys itself at the cutoff and the receipt lands there. Bakers get a room with the week's bake list. When I list options, reply with the number.");
  }
  if (home && (await store.get<string>("build").catch(() => null)) !== __BUILD__) {
    await say(`Bot updated (build ${__BUILD__}).`);
    await store.set("build", __BUILD__).catch(() => undefined);
  }

  const session = await connect();
  let chain = null as PaseoChain | null; // set on first use (an `as` keeps TS from narrowing it to null)
  const watching = async (ch: PaseoChain) => {
    const s = session?.signing() ?? null;
    ch.setSigning(s);
    if (s) { ch.watching = null; return; }
    // Not signed in here: read the account the page last used (the page saves { h160 } under "account").
    const saved = await store.get<{ h160?: unknown }>("account").catch(() => null);
    ch.watching = saved && typeof saved.h160 === "string" && /^0x[0-9a-f]{40}$/i.test(saved.h160) ? saved.h160.toLowerCase() : null;
  };
  const backend = async () => {
    if (!chain) {
      const ch = await within(PaseoChain.open(), 30_000, "Paseo");
      ch.askToSend = askToSend;
      ch.topUpFees = topUpFees;
      chain = ch;
    }
    await watching(chain);
    return chain;
  };
  session?.onChange(() => { if (chain) void watching(chain).catch(() => undefined); });

  const bot = new Bot({
    chat, store, backend,
    memoryKey: `chat-memory:${CONTRACT}`,
    clock: () => ({ offsetMin: -new Date().getTimezoneOffset() }),
    canSign: () => !!session?.signing(),
    openPage: async (hash) => { await openInApp(`${APP_URL}#${hash}`); },
    notify: async ({ text, hash }) => {
      if (!home) return; // no chat here (dot.li in a browser): no permission sheet over the page
      const n = (await timeout(getNotificationManager(), 2500, null)) as { push(x: never): unknown } | null;
      if (!n) return;
      await timeout(Promise.resolve(n.push({ title: "The Usual", text, deeplink: `${APP_URL}#${hash}` } as never)).then(() => undefined), 6000, undefined);
    },
  });
  await bot.start().catch((e: unknown) => note(`memory: ${short(e)}`));

  let statusCore = "";
  let statusAt = 0;
  const status = () => {
    const signed = !!session?.signing();
    const who = signed ? "signed in" : chain?.watching ? "not signed in here, reading the account you used on The Usual's page" : "not signed in, and I don't know your account yet (open The Usual once and sign in)";
    const problem = bot.lastProblem ?? (errors.length ? errors[errors.length - 1] : null);
    const core = `Status: ${who}. Bakeries: ${bot.seen}. Rooms open: ${Object.keys(bot.mem.rooms).length}.${problem ? ` Last problem: ${problem}.` : ""}`;
    return { core, full: `${core} Messages sent: ${texts}. Build ${__BUILD__}.` };
  };
  const tell = async () => {
    const { core, full } = status();
    // A change that matters goes out at once; a bigger message count only now and then.
    if (full === lastSaid || (core === statusCore && Date.now() - statusAt < STATUS_EVERY_MS)) return;
    statusCore = core;
    statusAt = Date.now();
    lastSaid = full;
    await say(full);
    await store.set("home-said", full).catch(() => undefined);
  };

  raw.subscribeAction((a) => {
    const got = typed(a);
    if (!got) return;
    if (home && got.roomId === home) {
      void say(status().full).catch(() => undefined);
      return;
    }
    void bot.onText(got.roomId, got.text).catch((e: unknown) => note(`reply: ${short(e)}`));
  });

  let tries = 0;
  for (;;) {
    try { await bot.tick(); tries = 0; } catch (e) {
      note(`check: ${short(e)}`);
      if (++tries === 2) await say(`Something went wrong (${short(e)}). I'll keep trying.`);
    }
    if (bot.lastProblem) { note(bot.lastProblem); bot.lastProblem = null; }
    await tell().catch(() => undefined);
    await sleep(POLL_MS);
  }
}

// Nothing may end the worker by surprise: swallow any rejection nobody caught.
try {
  (globalThis as { addEventListener?: (t: string, f: (e: { preventDefault?(): void }) => void) => void })
    .addEventListener?.("unhandledrejection", (e) => { e.preventDefault?.(); });
} catch { /* no events in this host */ }
main().catch(() => undefined);
