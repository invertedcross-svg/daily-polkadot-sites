// Everything below the interface, wired together. boot() returns at once: the state fills in as the
// host answers, and the chain client loads on first use.

import { signals, type Signal } from "../chain/dutch.ts";
import { BulletinFiles } from "../chain/files.ts";
import { ChainError } from "../chain/errors.ts";
import { connect, followTheme, insideHost, openStore, type Session, type Theme } from "../chain/host.ts";
import type { PaseoContract } from "../chain/paseo.ts";
import type { Files, KV, Live } from "../chain/ports.ts";
import { LiveChannel } from "../chain/statements.ts";
import { createStore, type Store } from "./store.ts";
import { createTx, type Tx } from "./tx.ts";

export interface AppState {
  /** Where this runs. "app" is the Polkadot app or dot.li. In a plain "browser" only the demo works. */
  place: "looking" | "app" | "browser";
  /**
   * "none": nobody asked yet. "waiting": the app has not handed the account over (a prompt may be
   * open, or the person is signed out). "ready": it has.
   */
  account: { status: "none" | "waiting" } | { status: "ready"; address: string; h160: string };
  /** The app's mode, or null outside it: follow the device there. */
  theme: Theme | null;
}

export interface App {
  state: Store<AppState>;
  /** Storage shared with the chat worker. */
  kv: Promise<KV>;
  /** The contract for reading. It never prompts. */
  reader(): Promise<PaseoContract>;
  /**
   * The contract with the person's account. It prompts, so call it from the screens that write. It
   * waits for the person to answer the app, and fails with "no-account" when no account comes.
   */
  signer(): Promise<PaseoContract>;
  /** Asks the app for the account again. */
  retryAccount(): Promise<void>;
  /** The one write in progress. Make another with createTx() when a screen needs its own. */
  tx: Tx;
  live: Live<Signal>;
  /** The sets themselves, on the Bulletin chain. */
  files: Files;
  /** The person's name in the app. It prompts, so ask only where the name shows. */
  username(): Promise<string | null>;
}

/** Runs `make` once and keeps its answer, but tries again after a failure. */
function lazy<T>(make: () => Promise<T>): () => Promise<T> {
  let p: Promise<T> | null = null;
  return () => {
    if (!p) { const mine = make(); p = mine; mine.catch(() => { if (p === mine) p = null; }); }
    return p;
  };
}

export function boot(): App {
  const state = createStore<AppState>({ place: "looking", account: { status: "none" }, theme: null });
  const place = insideHost();
  const kv = place.then(openStore);
  void place.then((inHost) => {
    state.set({ place: inHost ? "app" : "browser" });
    if (inHost) void followTheme((theme) => state.set({ theme }));
  });

  const reader = lazy(async () => (await import("../chain/paseo.ts")).PaseoContract.open());
  const session = lazy(async (): Promise<Session> => {
    state.set({ account: { status: "waiting" } });
    const s = await connect();
    if (!s) throw new ChainError({ code: "no-account" });
    const show = () => {
      const a = s.signing();
      state.set({ account: a ? { status: "ready", address: a.address, h160: a.h160 } : { status: "waiting" } });
      // The worker reads this when the app gives it no account of its own.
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

  let signing: Session | null = null;
  void state.subscribe((s) => { if (s.account.status === "ready") void anyone().then((x) => { signing = x; }); });
  const h160 = () => { const { account } = state.get(); return account.status === "ready" ? account.h160 : null; };
  return {
    state, kv, reader, signer,
    retryAccount: async () => { await (await anyone())?.account(); },
    tx: createTx(signer),
    live: new LiveChannel<Signal>(signals, h160),
    files: new BulletinFiles(() => signing?.signing()?.signer ?? null),
    username: async () => (await (await anyone())?.username()) ?? null,
  };
}
