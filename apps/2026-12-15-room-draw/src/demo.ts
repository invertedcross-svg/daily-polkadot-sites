// Demo mode: a whole draw played out in this page with no chain and no account. A copy of the
// contract runs in memory (FakeChain) and three flatmates join, bid, reveal and sign on their
// own, so every step of Room Draw can be seen in any browser.

import { FakeChain } from "./chain/fake.ts";
import { keccak256 } from "./chain/hash.ts";
import { gateAddress, signInvite, checkInviteSig } from "./chain/gate.ts";
import type { Store } from "./chain/host.ts";
import { deriveKeys, newKey, packMeta, packName, packBid, openBid, toHex, type Meta, type DrawKeys, type Bid } from "./domain/codec.ts";
import { settle } from "./domain/settle.ts";

export const DEMO_ME = "0x7e57a11ce0000000000000000000000000000001";
const BOTS = [
  { who: "0xbea0000000000000000000000000000000000002", name: "Bea", values: [72000, 70000, 56000, 42000], cap: null },
  { who: "0xc0f1000000000000000000000000000000000003", name: "Kofi", values: [64000, 78000, 55000, 43000], cap: 70000 },
  { who: "0x3a1a000000000000000000000000000000000004", name: "Mira", values: [69000, 66000, 62000, 43000], cap: null },
] as const;
const YOUR_RESULT_BID = [70000, 68000, 58000, 44000];

export const DEMO_META: Meta = {
  title: "Sliema flat, from February",
  currency: "EUR",
  rent: 240000,
  period: "month",
  rooms: [
    { name: "Front room", tags: ["big", "balcony", "street"], size: 16 },
    { name: "Garden room", tags: ["ensuite", "quiet"], size: 13 },
    { name: "Middle room", tags: ["light"], size: 11 },
    { name: "Box room", tags: ["small"], size: 8 },
  ],
};

export type DemoStart = "invite" | "bid" | "result";

export interface Demo {
  chain: FakeChain;
  id: number;
  key: Uint8Array;
  store: Store;
  stop(): void;
}

function memoryStore(): Store {
  const m = new Map<string, string>();
  return {
    where: "memory",
    get: async <T>(k: string) => { const v = m.get(k); return v ? (JSON.parse(v) as T) : null; },
    set: async (k, v) => { m.set(k, JSON.stringify(v)); },
    del: async (k) => { m.delete(k); },
  };
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function sealFor(chain: FakeChain, keys: DrawKeys, id: number, round: number, who: string, bid: Bid, asMe = false) {
  const ct = await packBid(keys, id, round, who, bid);
  if (asMe) return ct;
  await chain.act(who, { fn: "seal", id, commitment: keccak256(ct) });
  return ct;
}

export async function startDemo(start: DemoStart): Promise<Demo> {
  const key = newKey();
  const keys = await deriveKeys(key);
  const gate = await gateAddress(keys.gatePrivateKey);
  const chain: FakeChain = new FakeChain(DEMO_ME, async (id, who, v, r, s, g) => checkInviteSig(await chain.inviteHash(id, who), v, r, s, g));
  chain.latency = 750;
  const store = memoryStore();
  const meta = await packMeta(keys, DEMO_META);
  const [bea, kofi, mira] = BOTS;
  const now = chain.now();

  await chain.act(bea.who, { fn: "create", gate, rooms: 4, sealBy: now + 3 * 86400 + 4 * 3600, revealWindow: 2 * 86400, meta, name: await packName(keys, bea.who, bea.name) });
  const id = 1;
  for (const b of [kofi, mira]) {
    const sig = await signInvite(keys.gatePrivateKey, await chain.inviteHash(id, b.who));
    await chain.act(b.who, { fn: "join", id, name: await packName(keys, b.who, b.name), ...sig });
  }
  const sealed = new Map<string, Uint8Array>();
  for (const b of [bea, kofi]) sealed.set(b.who, await sealFor(chain, keys, id, 0, b.who, { values: [...b.values], cap: b.cap }));

  if (start !== "invite") {
    const sig = await signInvite(keys.gatePrivateKey, await chain.inviteHash(id, DEMO_ME));
    await chain.act(DEMO_ME, { fn: "join", id, name: await packName(keys, DEMO_ME, "Alex"), ...sig });
  }
  if (start === "result") {
    sealed.set(mira.who, await sealFor(chain, keys, id, 0, mira.who, { values: [...mira.values], cap: null }));
    const mine = await sealFor(chain, keys, id, 0, DEMO_ME, { values: YOUR_RESULT_BID, cap: null }, true);
    await chain.act(DEMO_ME, { fn: "seal", id, commitment: keccak256(mine) });
    await store.set(`bid:${id}:0:${DEMO_ME}`, { ct: toHex(mine), values: YOUR_RESULT_BID, cap: null });
    for (const b of BOTS) await chain.act(b.who, { fn: "reveal", id, bid: sealed.get(b.who)! });
    await chain.act(DEMO_ME, { fn: "reveal", id, bid: mine });
    const hash = await resultHash(chain, keys, id);
    for (const b of [bea, kofi]) await chain.act(b.who, { fn: "agree", id, resultHash: hash });
  }

  // The flatmates react to what you do, a beat later, like people on their phones.
  let busy = false;
  let again = false;
  let stopped = false;
  const tick = async (): Promise<void> => {
    if (stopped) return;
    if (busy) { again = true; return; }
    busy = true;
    again = false;
    try {
      const d = await chain.getDraw(id);
      const members = await chain.getMembers(id);
      if (!d) return;
      const me = members.find((m) => m.who === DEMO_ME);
      if (d.phase === "sealing" && me?.hasSealed && !sealed.has(mira.who)) {
        await wait(1400);
        sealed.set(mira.who, await sealFor(chain, keys, id, d.round, mira.who, { values: [...mira.values], cap: null }));
      } else if (d.phase === "revealing") {
        for (const b of BOTS) {
          if (stopped) return;
          const m = members.find((x) => x.who === b.who);
          if (m && !m.revealed && sealed.has(b.who)) { await wait(900); await chain.act(b.who, { fn: "reveal", id, bid: sealed.get(b.who)! }); }
        }
      } else if (d.phase === "agreeing") {
        const hash = await resultHash(chain, keys, id);
        for (const b of BOTS) {
          if (stopped) return;
          const m = members.find((x) => x.who === b.who);
          if (m && /^0x0+$/.test(m.agreed) && (b !== mira || me?.agreed && !/^0x0+$/.test(me.agreed))) {
            await wait(1100);
            await chain.act(b.who, { fn: "agree", id, resultHash: hash });
          }
        }
      }
    } catch { /* the demo carries on */ } finally { busy = false; }
    if (again) return tick();
  };
  const off = chain.onChange(() => { void tick(); });
  return { chain, id, key, store, stop: () => { stopped = true; off(); } };
}

async function resultHash(chain: FakeChain, keys: DrawKeys, id: number) {
  const d = (await chain.getDraw(id))!;
  const members = await chain.getMembers(id);
  const bids = await Promise.all(members.map((m) => openBid(keys, id, d.round, m.who, m.bid)));
  const s = settle({ drawId: id, round: d.round, meta: DEMO_META, members: members.map((m, i) => ({ who: m.who, bid: bids[i] ?? null })) });
  return keccak256(new TextEncoder().encode(s.text));
}
