// The product chat worker: runs inside the Polkadot app while it is alive, with no DOM. It shares
// src/domain, src/state and src/chain with the page, so the rules live in one place.
//
// It also keeps a "Sign Off" room of its own in Chats that says, in plain words, whether it is
// signed in, how many jobs it can see and what went wrong last. Nobody can watch a worker run, so
// that room is how a person (and the next builder) finds out why a job's room is missing.

import { getChatManager, getNotificationManager } from "@parity/product-sdk-host";
import { APP_URL, askToSend, connect, openInApp, openStore, timeout, topUpFees } from "../chain/host.ts";
import { PaseoChain } from "../chain/paseo.ts";
import { KeyRing } from "../state/keys.ts";
import { Bot, type ChatLike, type Payload, type Received } from "./bot.ts";

declare const __ROOM_ICON__: string; // set by build-worker.mjs: public/icon.png as a data: URL

const POLL_MS = 15_000; // as Mandate's worker does
const HOME = "sign-off/home";
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const short = (e: unknown) => (e instanceof Error ? e.message : typeof e === "string" ? e : JSON.stringify(e ?? null)).slice(0, 160);

/** Like timeout(), but keeps the app's own error, which is what the status line needs. */
const within = <T>(p: Promise<T>, ms: number, what: string) =>
  Promise.race([p, sleep(ms).then((): never => { throw new Error(`no answer to ${what}`); })]);

type RoomReq = Parameters<ChatLike["registerRoom"]>[0];
type Codec = "android" | "sdk";
const g = globalThis as { __signOffRoomCodec?: Codec };

/** The app's chat, with a room request that tries the Android 1100 shape and then the SDK's. */
function chatWithFallback(raw: ChatLike, note: (e: string) => void): ChatLike & { codec(): Codec | null } {
  let works: Codec | null = null;
  const tryOne = async (c: Codec, req: RoomReq) => {
    g.__signOffRoomCodec = c;
    // Build 1100 wants the icon as an Option<ImageSource>, not a string, and turns a string down as a
    // malformed frame. Mandate's working worker sends none, so the Android shape sends none too.
    const sent: RoomReq = c === "android" ? { ...req, icon: undefined as unknown as string } : req;
    const r = await within(raw.registerRoom(sent), 12_000, `the room request (${c} shape)`);
    if (!r || typeof r.roomId !== "string" || !r.roomId) throw new Error(`an empty answer to the room request (${c} shape)`);
    works = c;
    return r;
  };
  return {
    codec: () => works,
    sendMessage: (roomId: string, payload: Payload, options?: { alt?: string }) => raw.sendMessage(roomId, payload, options),
    async registerRoom(req) {
      if (works) return tryOne(works, req);
      try { return await tryOne("android", req); } catch (e) { note(`room (android shape): ${short(e)}`); }
      try { return await tryOne("sdk", req); } catch (e) { note(`room (sdk shape): ${short(e)}`); throw e; }
    },
  };
}

// ---------------------------------------------------------------- cards with buttons
// Android build 1100 says "this host cannot render a Actions message", so a post with buttons goes
// out as a Custom message that this worker draws itself, the way Mandate's worker draws its approval
// cards (lovelaced/mandate studio/src/worker/main.ts). A press comes back through the renderer.

interface RenderReq { messageId: string; subscribeActions(f: (actionId: string) => void): () => void }
interface RawChat {
  registerRoom: ChatLike["registerRoom"];
  sendMessage(roomId: string, payload: unknown, options?: { alt?: string }): Promise<{ messageId: string }>;
  subscribeAction(f: (a: unknown) => void): unknown;
  onCustomMessageRenderingRequest?(f: (req: RenderReq) => { subscribe(o: { next?(n: unknown): void }): { unsubscribe(): void } }): unknown;
}
interface Card { roomId: string; text: string; actions: { actionId: string; title: string }[]; at: number }
type Node = Record<string, unknown>;
const textNode = (t: string, style = "BodyMediumRegular", color?: string): Node => ({
  tag: "Text",
  value: { modifiers: [], props: { style, color }, children: [{ tag: "String", value: { text: t } }] },
});
const buttonNode = (label: string, action: string, primary: boolean): Node => ({
  tag: "Button",
  value: { modifiers: [{ tag: "FillWidth", value: true }], props: { text: label, variant: primary ? "Primary" : "Secondary", enabled: true, loading: false, clickAction: action }, children: [] },
});
const columnNode = (children: Node[], gap = 0): Node => ({
  tag: "Column",
  value: {
    modifiers: gap ? [{ tag: "Padding", value: { top: gap, bottom: gap, start: 0, end: 0 } }] : [],
    props: { horizontalAlignment: undefined, verticalArrangement: undefined },
    children,
  },
});
const drawCard = (c: Card): Node => columnNode([
  ...(c.text ? [textNode(c.text)] : []),
  columnNode(c.actions.map((a, i) => buttonNode(a.title, a.actionId, i === 0)), 6),
], 4);

async function main() {
  const raw = await timeout(getChatManager(), 8000, null);
  if (!raw) return; // not inside the app
  const errors: string[] = [];
  const note = (e: string) => { errors.push(`${new Date().toISOString().slice(11, 16)} UTC ${e}`); if (errors.length > 5) errors.shift(); };
  const rawChat = raw as unknown as RawChat;
  const store = await openStore(true);
  const saved = await store.get<Record<string, Card>>("cards");
  const cards: Record<string, Card> = saved && typeof saved === "object" ? saved : {};
  const canDraw = typeof rawChat.onCustomMessageRenderingRequest === "function";
  const count = { cards: 0, texts: 0, drawn: 0, missing: 0, presses: 0 };
  const pending: Card[] = [];
  const keepCard = async (messageId: string, c: Card) => {
    cards[messageId] = c;
    const ids = Object.keys(cards).sort((a, b) => cards[a]!.at - cards[b]!.at);
    for (const id of ids.slice(0, Math.max(0, ids.length - 200))) delete cards[id];
    await store.set("cards", cards).catch(() => undefined);
  };
  // Posts with buttons become cards this worker draws; if the app takes no cards either, the words
  // still go out, with a pointer to the page for the buttons.
  const withCards: ChatLike = {
    registerRoom: (req) => rawChat.registerRoom(req),
    async sendMessage(roomId, payload, options) {
      if (payload.tag !== "Actions") {
        const r = await within(rawChat.sendMessage(roomId, payload, options), 10_000, "a text message");
        count.texts++;
        return r;
      }
      const { text = "", actions } = payload.value;
      const alt = (options?.alt || text).slice(0, 120);
      if (canDraw) {
        try {
          // Kept before the send too, so a render request that comes before the answer finds it.
          const card: Card = { roomId, text, actions, at: Date.now() };
          pending.push(card);
          const r = await within(rawChat.sendMessage(roomId, { tag: "Custom", value: { messageType: "card", payload: "0x01" } }, { alt }), 10_000, "a card");
          pending.splice(pending.indexOf(card), 1);
          await keepCard(r.messageId, card);
          count.cards++;
          return r;
        } catch (e) { note(`card: ${short(e)}`); }
      }
      const words = [text, `On the Sign Off page: ${actions.map((a) => a.title).join(", ")}.`].filter(Boolean).join("\n\n");
      const r = await within(rawChat.sendMessage(roomId, { tag: "Text", value: { text: words } }, { alt }), 10_000, "a text message");
      count.texts++;
      return r;
    },
  };
  const chat = chatWithFallback(withCards, note);

  // Our own room first, so a person sees the bot is alive before anything slow happens.
  let home: string | null = null;
  try {
    home = (await chat.registerRoom({ roomIdSource: HOME, name: "Sign Off", icon: __ROOM_ICON__, config: { productSource: false, reactionDetails: false, reportSeen: false } })).roomId;
    errors.length = 0; // a refused first shape isn't a problem once the other one works
  } catch {
    // No room at all: try a notification once per app start, so there is some sign of life.
    const n = await timeout(getNotificationManager(), 2500, null);
    if (n) await timeout(n.push({ title: "Sign Off", text: `The Sign Off bot is running, but the app turned down its chat room. ${errors.join("; ")}`.slice(0, 200), deeplink: APP_URL, scheduledAt: BigInt(Date.now() + 2000) }), 6000, null).catch(() => null);
  }
  const say = async (text: string) => {
    if (!home) return;
    await within(rawChat.sendMessage(home, { tag: "Text", value: { text } }, { alt: text.slice(0, 80) }), 8000, "a message").catch((e) => note(`message: ${short(e)}`));
  };
  // Say a status line only when it changes, so the room doesn't fill up with repeats.
  let lastSaid = (await store.get<string>("home-said")) ?? "";
  const tell = async (text: string) => {
    if (text === lastSaid) return;
    lastSaid = text;
    await say(text);
    await store.set("home-said", text).catch(() => undefined);
  };
  if (home && !lastSaid) await say("Hi, this is Sign Off. I open a room here for each job you're in, and post in it when it's your move or money has moved.");

  const session = await connect();
  let chain: PaseoChain | null = null;
  let tries = 0;
  while (!chain) {
    try { chain = await PaseoChain.open(); } catch (e) {
      if (++tries === 2) await tell(`I can't reach Paseo yet (${short(e)}). I'll keep trying.`);
      await sleep(POLL_MS);
    }
  }
  const ch = chain;
  const watch = async () => {
    ch.setSigning(session?.signing() ?? null);
    if (ch.me() && session?.signing()) { ch.watching = null; return; }
    const saved = await store.get<{ h160?: string }>("account");
    ch.watching = saved && typeof saved.h160 === "string" && /^0x[0-9a-f]{40}$/i.test(saved.h160) ? saved.h160.toLowerCase() : null;
  };
  await watch();
  ch.askToSend = askToSend;
  ch.topUpFees = topUpFees;
  session?.onChange(() => { void watch(); });

  let tz: string | undefined;
  try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { tz = undefined; }

  const keys = new KeyRing(store);
  const bot = new Bot({
    chat,
    backend: ch,
    store,
    keys,
    icon: __ROOM_ICON__,
    tz,
    nick: () => session?.username ?? null,
    openPage: async (id) => { await openInApp(`${APP_URL}#j=${id}`); },
    remind: async (text, at, id) => {
      const n = await timeout(getNotificationManager(), 2500, null);
      if (!n || at * 1000 < Date.now()) return;
      await timeout(n.push({ title: "Sign Off", text, deeplink: `${APP_URL}#j=${id}`, scheduledAt: BigInt(at * 1000) }), 6000, null);
    },
  });
  await bot.start();
  raw.subscribeAction((a) => { void bot.onAction(a as unknown as Received).catch((e) => note(`action: ${short(e)}`)); });
  rawChat.onCustomMessageRenderingRequest?.((req) => ({
    subscribe(observer) {
      let off: (() => void) | null = null;
      let gone = false;
      const show = (c: Card) => {
        count.drawn++;
        observer.next?.(drawCard(c));
        off = req.subscribeActions((actionId) => {
          count.presses++;
          const press: Received = { roomId: c.roomId, payload: { tag: "ActionTriggered", value: { messageId: req.messageId, actionId } } };
          void bot.onAction(press).catch((e) => note(`button: ${short(e)}`));
        });
      };
      // The app can ask to draw a card before sendMessage has told us its id: wait for it briefly.
      const find = (left: number) => {
        if (gone) return;
        const c = cards[req.messageId];
        if (c) return show(c);
        if (left > 0) { setTimeout(() => find(left - 1), 250); return; }
        count.missing++;
        observer.next?.(textNode(pending[0]?.text || "This card is no longer on this phone. Open Sign Off to carry on.", "BodyMediumRegular"));
      };
      find(20);
      return { unsubscribe() { gone = true; off?.(); } };
    },
  }));

  for (;;) {
    let seen = 0;
    try {
      if (!ch.me()) await watch();
      seen = (await bot.jobs()).length;
      await bot.tick();
    } catch (e) { note(`check: ${short(e)}`); }
    const who = session?.signing() ? "signed in" : ch.watching ? "not signed in here, reading the account you used on the Sign Off page" : "not signed in, and I don't know your account yet (open Sign Off once and sign in)";
    const rooms = Object.keys(bot.mem.rooms).length;
    await tell([
      `Status: ${who}. Jobs I can see: ${seen}. Job rooms open: ${rooms}. Cards sent: ${count.cards}, drawn: ${count.drawn}, not found: ${count.missing}, presses: ${count.presses}. Texts sent: ${count.texts}.${canDraw ? "" : " This app gives me no way to draw cards."}`,
      errors.length ? `Last problem: ${errors[errors.length - 1]}` : "",
    ].filter(Boolean).join(" "));
    await sleep(POLL_MS);
  }
}

void main();
