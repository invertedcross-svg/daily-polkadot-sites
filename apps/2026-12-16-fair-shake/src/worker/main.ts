// The product chat worker: runs inside the Polkadot app while it is alive, with no DOM.
// It shares src/domain, src/state and src/chain with the page, so the rules live in one place.

import { getChatManager, getNotificationManager, navigateTo } from "@parity/product-sdk-host";
import { askToSend, connect, LABEL, openRollCall, openStore, provePerson, SITE_URL, timeout, topUpFees, type RollCall } from "../chain/host.ts";
import { PaseoChain } from "../chain/paseo.ts";
import { makePayload, topicOf, type Signal } from "../domain/rollcall.ts";
import { Bot, type ChatLike, type Received } from "./bot.ts";

const POLL_MS = 15_000; // as Mandate's worker does
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const chat = await timeout(getChatManager(), 8000, null);
  if (!chat) return; // not inside the app
  const session = await connect();
  const store = await openStore(true);
  let chain: PaseoChain | null = null;
  while (!chain) {
    try { chain = await PaseoChain.open(); } catch { await sleep(POLL_MS); }
  }
  chain.setSigning(session?.signing() ?? null);
  chain.askToSend = askToSend;
  chain.topUpFees = topUpFees;
  session?.onChange(() => chain?.setSigning(session.signing()));

  const calls = new Map<number, RollCall | null>();
  const rollcall = async (sid: number, signal: Signal) => {
    const me = chain!.me();
    if (!me) return false;
    if (!calls.has(sid)) calls.set(sid, await openRollCall(topicOf(sid), () => undefined));
    const rc = calls.get(sid);
    return rc ? rc.publish(makePayload(signal, me, chain!.now()), me) : false;
  };

  const bot = new Bot({
    chat: chat as unknown as ChatLike,
    backend: chain,
    store,
    icon: SITE_URL + "icon.png",
    nick: () => session?.username ?? "Player",
    games: async () => {
      const follow = (await store.get<number[]>("follow")) ?? [];
      const me = chain!.me();
      const mine = me ? await chain!.gamesOf(me).catch(() => [] as number[]) : [];
      return [...new Set([...follow, ...mine])].filter((g) => Number.isInteger(g) && g > 0).slice(-12);
    },
    openPage: async (g, s) => { await timeout(navigateTo(`https://${LABEL}.paseo/#g=${g}${s ? `&w=${s}` : ""}`), 4000, null); },
    rollcall,
    provePerson: async () => (session ? provePerson(session) : { ok: false, why: "Sign in to the Polkadot app first." }),
    remind: async (text, at, g, s) => {
      const n = await timeout(getNotificationManager(), 2500, null);
      if (!n || at * 1000 < Date.now()) return;
      await timeout(n.push({ title: "Fair Shake", text, deeplink: `https://${LABEL}.paseo/#g=${g}&w=${s}`, scheduledAt: BigInt(at * 1000) }), 6000, null);
    },
  });
  await bot.start();
  chat.subscribeAction((a) => { void bot.onAction(a as unknown as Received).catch(() => undefined); });
  for (;;) {
    try { await bot.tick(); } catch { /* try again next time */ }
    await sleep(POLL_MS);
  }
}

void main();
