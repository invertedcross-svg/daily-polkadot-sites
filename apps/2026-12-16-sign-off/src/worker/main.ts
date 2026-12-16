// The product chat worker: runs inside the Polkadot app while it is alive, with no DOM. It shares
// src/domain, src/state and src/chain with the page, so the rules live in one place.

import { getChatManager, getNotificationManager } from "@parity/product-sdk-host";
import { APP_URL, askToSend, connect, openInApp, openStore, SITE_URL, timeout, topUpFees } from "../chain/host.ts";
import { PaseoChain } from "../chain/paseo.ts";
import { KeyRing } from "../state/keys.ts";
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

  let tz: string | undefined;
  try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { tz = undefined; }

  const bot = new Bot({
    chat: chat as unknown as ChatLike,
    backend: chain,
    store,
    keys: new KeyRing(store),
    icon: SITE_URL + "icon.png",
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
  chat.subscribeAction((a) => { void bot.onAction(a as unknown as Received).catch(() => undefined); });
  for (;;) {
    try { await bot.tick(); } catch { /* try again next time */ }
    await sleep(POLL_MS);
  }
}

void main();
