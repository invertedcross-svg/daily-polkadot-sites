// Everything below the interface, wired together. boot() returns at once: the state fills in as the
// host answers, and the chain client loads on first use.

import { BulletinFiles } from "../chain/files.ts";
import { ChainError } from "../chain/errors.ts";
import { connect, insideHost, openStore, type Session } from "../chain/host.ts";
import type { PaseoContract } from "../chain/paseo.ts";
import type { Hex, KV } from "../chain/ports.ts";
import { createShop, type Shop } from "./shop.ts";
import { createStore, type Store } from "./store.ts";

export interface AppState {
  /** Where this runs. "app" is the Polkadot app or dot.li. In a plain "browser" only the sample works. */
  place: "looking" | "app" | "browser";
  /** "waiting": the app has not handed the account over (a prompt may be open, or the person is signed out). */
  account: { status: "none" | "waiting" } | { status: "ready"; address: string; h160: string };
}

export interface App {
  state: Store<AppState>;
  /** The product on the person's own data. */
  shop(): Promise<Shop>;
  /** Asks the app for the account again. */
  retryAccount(): Promise<void>;
  openChat(): Promise<boolean>;
}

/** Runs `make` once and keeps its answer, but tries again after a failure. */
function lazy<T>(make: () => Promise<T>): () => Promise<T> {
  let p: Promise<T> | null = null;
  return () => {
    if (!p) { const mine = make(); p = mine; mine.catch(() => { if (p === mine) p = null; }); }
    return p;
  };
}

/** The product's own puzzles travel with the page, each in a file named by its fingerprint. */
const own = async (digest: Hex): Promise<Uint8Array | null> => {
  const r = await fetch(`./puzzles/${digest.slice(2)}.json`);
  return r.ok && !/html/.test(r.headers.get("content-type") ?? "") ? new Uint8Array(await r.arrayBuffer()) : null;
};

export function boot(): App {
  const state = createStore<AppState>({ place: "looking", account: { status: "none" } });
  const place = insideHost();
  const kv: Promise<KV> = place.then(openStore);
  void place.then((inHost) => state.set({ place: inHost ? "app" : "browser" }));

  const reader = lazy(async () => (await import("../chain/paseo.ts")).PaseoContract.open());
  const session = lazy(async (): Promise<Session> => {
    state.set({ account: { status: "waiting" } });
    const s = await connect();
    if (!s) throw new ChainError({ code: "no-account" });
    const show = () => {
      const a = s.signing();
      state.set({ account: a ? { status: "ready", address: a.address, h160: a.h160 } : { status: "waiting" } });
      // The page and the chat worker read as this account when the app gives them none.
      if (a) void kv.then((k) => k.set("account", { h160: a.h160 }));
    };
    s.onChange(show);
    show();
    return s;
  });
  const wired = lazy(async () => {
    const [contract, s] = await Promise.all([reader(), session()]);
    contract.setSigning(s.signing());
    s.onChange((a) => contract.setSigning(a));
    return { contract, s };
  });
  const signer = async (): Promise<PaseoContract> => {
    const { contract, s } = await wired();
    if (!s.signing() && !(await s.account())) throw new ChainError({ code: "no-account" });
    return contract;
  };
  const anyone = () => session().catch(() => null);
  const watched = lazy(async () => {
    const c = await reader(), saved = await (await kv).get<{ h160?: unknown }>("account");
    if (typeof saved?.h160 === "string" && /^0x[0-9a-f]{40}$/.test(saved.h160)) c.watching = saved.h160;
    return c;
  });
  let signing: Session | null = null;
  void state.subscribe((s) => { if (s.account.status === "ready") void anyone().then((x) => { signing = x; }); });

  return {
    state,
    shop: lazy(async () => createShop({
      sample: false, reader: watched, signer, kv: await kv,
      files: new BulletinFiles(() => signing?.signing()?.signer ?? null, own),
      username: async () => (await anyone())?.username() ?? null,
      allowNews: async () => (await import("../chain/host.ts")).allowNotifications(),
    })),
    retryAccount: async () => { await (await anyone())?.account(); },
    openChat: async () => {
      const { openRoom } = await import("../chain/host.ts");
      const room = await (await kv).get<string>("home-room");
      return room ? openRoom(room) : false;
    },
  };
}
