// The product chat worker: runs inside the Polkadot app while it is alive, with no DOM. It shares
// src/domain and src/chain with the page, so the booking rules live in one place.
//
// It also keeps a "Reserved" room of its own in Chats that says, in plain words, whether it is
// signed in, how many restaurants it can see and what went wrong last. Nobody can watch a worker
// run, so that room is how a person (and the next builder) finds out why a restaurant's room is missing.

import { getChatManager, getNotificationManager } from "@parity/product-sdk-host";
import { APP_URL, askToSend, connect, openInApp, openStore, sealSeed, timeout, topUpFees } from "../chain/host.ts";
import { CONTRACT, PaseoChain } from "../chain/paseo.ts";
import { keyPair, type KeyPair } from "../domain/seal.ts";
import { Bot, type ChatLike, type Payload, type Received } from "./bot.ts";
import { cleanAlt, optionsText, pickReply, type Option } from "./logic.ts";

declare const __ROOM_ICON__: string; // set by build-worker.mjs: public/icon.png as a data: URL
declare const __BUILD__: string; // set by build-worker.mjs: when this bundle was built (UTC)

const POLL_MS = 15_000;
const HOME = "reserved/home";
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const short = (e: unknown) => (e instanceof Error ? e.message : typeof e === "string" ? e : JSON.stringify(e ?? null)).slice(0, 160);

// Built so that no promise is ever left to reject unwatched: an unhandled rejection can end a worker in the app.
const within = <T>(p: Promise<T>, ms: number, what: string) =>
  new Promise<T>((resolve, reject) => {
    const t = setTimeout(() => reject(new Error(`no answer to ${what}`)), ms);
    p.then((v) => { clearTimeout(t); resolve(v); }, (e) => { clearTimeout(t); reject(e); });
  });

type RoomReq = Parameters<ChatLike["registerRoom"]>[0];
type Codec = "android" | "sdk";
const g = globalThis as { __reservedRoomCodec?: Codec };

/** The app's chat, with a room request that tries the Android 1100 shape and then the SDK's. */
function chatWithFallback(raw: ChatLike, note: (e: string) => void): ChatLike {
  let works: Codec | null = null;
  const tryOne = async (c: Codec, req: RoomReq) => {
    g.__reservedRoomCodec = c;
    // Build 1100 wants no icon string (it turns one down as a malformed frame).
    const sent: RoomReq = c === "android" ? { ...req, icon: undefined as unknown as string } : req;
    const r = await within(raw.registerRoom(sent), 12_000, `the room request (${c} shape)`);
    if (!r || typeof r.roomId !== "string" || !r.roomId) throw new Error(`an empty answer to the room request (${c} shape)`);
    works = c;
    return r;
  };
  return {
    sendMessage: (roomId: string, payload: Payload, options?: { alt?: string }) => raw.sendMessage(roomId, payload, options),
    async registerRoom(req) {
      if (works) return tryOne(works, req);
      try { return await tryOne("android", req); } catch (e) { note(`room (android shape): ${short(e)}`); }
      try { return await tryOne("sdk", req); } catch (e) { note(`room (sdk shape): ${short(e)}`); throw e; }
    },
  };
}

// Android build 1100 can't draw an Actions message, so a post with options becomes words plus
// numbered options, and the person replies with the number (or the option's words, or "here").
interface RawChat {
  registerRoom: ChatLike["registerRoom"];
  sendMessage(roomId: string, payload: unknown, options?: { alt?: string }): Promise<{ messageId: string }>;
  subscribeAction(f: (a: unknown) => void): unknown;
}

const okId = (x: unknown): x is number => typeof x === "number" && Number.isInteger(x) && x >= 0 && x < 1e9;

async function main() {
  const raw = await timeout(getChatManager(), 8000, null);
  if (!raw) return; // not inside the app
  const errors: string[] = [];
  const note = (e: string) => { errors.push(`${new Date().toISOString().slice(11, 16)} UTC ${e}`); if (errors.length > 5) errors.shift(); };
  const rawChat = raw as unknown as RawChat;
  const store = await openStore(true);
  const count = { texts: 0, picks: 0 };
  const savedOffers = await store.get<Record<string, Option[]>>("offers");
  const offers: Record<string, Option[]> = savedOffers && typeof savedOffers === "object" ? savedOffers : {};
  const withOptions: ChatLike = {
    registerRoom: (req) => rawChat.registerRoom(req),
    async sendMessage(roomId, payload, options) {
      const lang = payload.tag === "Actions" && payload.value.actions.some((a) => /^(Reservar|S\u00ed|Cancelar|Mantenerla|Dejarla|Recuperar)/.test(a.title)) ? "es" : "en";
      const words = payload.tag === "Actions" ? optionsText(payload.value.text ?? "", payload.value.actions, lang) : payload.value.text;
      const alt = cleanAlt(options?.alt || words, 120);
      const r = await within(rawChat.sendMessage(roomId, { tag: "Text", value: { text: words } }, { alt }), 10_000, "a text message");
      count.texts++;
      // A plain message closes the options above it: a bare number then answers its question.
      offers[roomId] = payload.tag === "Actions" ? payload.value.actions : [];
      await store.set("offers", offers).catch(() => undefined);
      return r;
    },
  };
  const chat = chatWithFallback(withOptions, note);

  // Our own room first, so a person sees the bot is alive before anything slow happens.
  let home: string | null = null;
  try {
    home = (await chat.registerRoom({ roomIdSource: HOME, name: "Reserved", icon: __ROOM_ICON__, config: { productSource: false, reactionDetails: false, reportSeen: false } })).roomId;
    errors.length = 0;
  } catch {
    // No chat here (dot.li in a browser runs the worker too). Stay quiet: a notification now would
    // ask for permission the moment someone opens the page, before anything needs it.
    note(`home room: ${errors.join("; ") || "refused"}`);
  }
  const say = async (text: string) => {
    if (!home) return;
    await within(rawChat.sendMessage(home, { tag: "Text", value: { text } }, { alt: cleanAlt(text) }), 8000, "a message").catch((e) => note(`message: ${short(e)}`));
  };
  let lastSaid = (await store.get<string>("home-said")) ?? "";
  const tell = async (text: string) => {
    if (text === lastSaid) return;
    lastSaid = text;
    await say(text);
    await store.set("home-said", text).catch(() => undefined);
  };
  if (home && !lastSaid) await say("Hi, this is Reserved. When you book a table, you get a chat with that restaurant here: your confirmation, a reminder the day before, and a place to change the time, say you're running late, or ask them something. If you run a restaurant, its bookings come into a room of their own.");
  if (home && (await store.get<string>("build")) !== __BUILD__) {
    await say(`Bot updated (build ${__BUILD__}). When I list options, reply with the number.`);
    await store.set("build", __BUILD__).catch(() => undefined);
  }

  const session = await connect();
  let chain = null as PaseoChain | null; // set on first use (an `as` keeps TS from narrowing it to null)
  const watching = async (ch: PaseoChain) => {
    ch.setSigning(session?.signing() ?? null);
    if (session?.signing()) { ch.watching = null; return; }
    const saved = await store.get<{ h160?: string }>("account");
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
  const opened = async () => {
    const list = await store.get<unknown[]>("chat-with");
    return Array.isArray(list) ? [...new Set(list.filter(okId))].slice(-12) : [];
  };
  let keys: KeyPair | null = null;
  const random = (n: number) => crypto.getRandomValues(new Uint8Array(n));
  const myKeys = async () => (keys ??= keyPair(await sealSeed(store, random)));
  session?.onChange(() => { if (chain) void watching(chain).catch(() => undefined); });

  const bot = new Bot({
    chat, store, memoryKey: `chat-memory:${CONTRACT}`, icon: __ROOM_ICON__, backend, opened, keys: myKeys, random,
    canSign: () => !!session?.signing(),
    openPage: async (id) => { await openInApp(`${APP_URL}#r=${id}`); },
    notify: async ({ text, at, restaurant }) => {
      if (!home) return; // no chat here (dot.li in a browser): no permission sheet over the page
      const n = await timeout(getNotificationManager(), 2500, null);
      if (!n) return;
      const when = at === null ? Date.now() + 2000 : at * 1000;
      if (when < Date.now()) return;
      await timeout(n.push({ title: "Reserved", text, deeplink: `${APP_URL}#r=${restaurant}`, scheduledAt: BigInt(when) }), 6000, null);
    },
  });
  await bot.start();
  rawChat.subscribeAction((a) => {
    let got = a as Received;
    if (got.payload.tag === "MessagePosted") {
      if (home && got.roomId === home) {
        void say(lastSaid || "I'm running. Each restaurant you book at has its own room in Chats, named after it.").catch(() => undefined);
        return;
      }
      const chosen = pickReply(got.payload.value.value?.text ?? "", offers[got.roomId] ?? []);
      if (chosen) {
        count.picks++;
        got = { roomId: got.roomId, payload: { tag: "ActionTriggered", value: { messageId: "", actionId: chosen.actionId } } };
      }
    }
    void bot.onAction(got).catch((e) => note(`reply: ${short(e)}`));
  });

  let tries = 0;
  for (;;) {
    try { await bot.tick(); tries = 0; } catch (e) {
      note(`check: ${short(e)}`);
      if (++tries === 2) await tell(`Something went wrong (${short(e)}). I'll keep trying.`);
    }
    const signed = !!session?.signing();
    const anyWatch = !!chain?.watching;
    const who = signed ? "signed in" : anyWatch ? "not signed in here, reading the account you used on the Reserved page" : "not signed in, and I don't know your account yet (open Reserved once and sign in)";
    const rooms = Object.keys(bot.mem.rooms).length;
    await tell([
      `Status: ${who}. Restaurants: ${bot.seen}. Rooms open: ${rooms}. Messages sent: ${count.texts}. Options picked: ${count.picks}. Build ${__BUILD__}.`,
      errors.length ? `Last problem: ${errors[errors.length - 1]}` : "",
    ].filter(Boolean).join(" "));
    await sleep(POLL_MS);
  }
}

// Nothing may end the worker by surprise: swallow any rejection nobody caught.
try {
  (globalThis as { addEventListener?: (t: string, f: (e: { preventDefault?(): void }) => void) => void })
    .addEventListener?.("unhandledrejection", (e) => { e.preventDefault?.(); });
} catch { /* no events in this host */ }
main().catch(() => undefined);
