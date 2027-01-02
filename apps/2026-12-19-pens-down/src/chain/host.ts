// Everything Pens Down asks of the Polkadot app, each behind a timeout and each optional: outside
// the app (a plain browser, CI) every function here quietly reports "not available". Shared by
// the page and the chat worker, so nothing here touches the DOM. Adapted from Reserved.
//
// Nothing here runs on load. The page calls insideHost() and openStore() early (both harmless),
// and connect() only when a screen needs the account (joining, hosting, handing in): connecting
// the signer is what makes the app show its prompts, and the send permission is asked separately,
// right before the first signature (askToSend).

import type { Signing } from "./paseo.ts";

/** The site's name in the app; the product account is derived from it. */
export const SITE_NAME = "pens-down-dec19.paseo";
export const LABEL = SITE_NAME.replace(/\.paseo$/, ""); // "pens-down-dec19"
export const SITE_URL = `https://${LABEL}.paseo.li/`;
/** The link people share and open in the Polkadot app. */
export const APP_URL = `https://${LABEL}.paseo/`;

/**
 * Resolves to `p`'s value, or to `fallback` after `ms` or when `p` fails. Settles once, clears its
 * timer, and never leaves a rejected promise behind (RECIPE 4c, step 10).
 */
export function timeout<T>(p: Promise<T>, ms: number, fallback: T): Promise<T> {
  return new Promise((resolve) => {
    let done = false;
    const settle = (v: T) => { if (done) return; done = true; clearTimeout(t); resolve(v); };
    const t = setTimeout(() => settle(fallback), ms);
    p.then(settle, () => settle(fallback));
  });
}

const hostMod = () => import("@parity/product-sdk-host");

let inside: Promise<boolean> | null = null;
/** Whether this page runs inside the Polkadot app (or dot.li). Asked once. */
export function insideHost(): Promise<boolean> {
  inside ??= (async () => {
    try {
      const h = await hostMod();
      if (h.isInsideContainerSync?.() === false) return false;
      return await timeout(h.isInsideContainer(), 2500, false);
    } catch { return false; }
  })();
  return inside;
}

// ---------------------------------------------------------------- accounts

type Manager = InstanceType<typeof import("@parity/product-sdk-signer").SignerManager>;
export type Account = import("@parity/product-sdk-signer").SignerAccount;

export interface Session {
  account: Account | null;
  username: string | null;
  manager: Manager;
  signing(): Signing | null;
  onChange(f: (a: Account | null) => void): void;
  /** The account, once the app has handed it over. Waits up to two minutes while the app is asking, and connects again when the first try failed. */
  retry(): Promise<Account | null>;
}

const SIGNALS = { tag: "StatementStoreAllowance", value: undefined } as const;

let connecting: Promise<Session | null> | null = null;

/**
 * Connects to the Polkadot app, once (later calls get the same session). Call it only when a
 * screen needs the account, never on load. The app may show several approval prompts first (the
 * account for this site, the fee and statement allowances), and people can take as long as they
 * like over them. So nothing here gives up for good: the page waits a few seconds for a first
 * answer, then carries on, and the account arrives through onChange whenever the app hands it over.
 */
export function connect(): Promise<Session | null> {
  connecting ??= open().catch(() => null).then((s) => { if (!s) connecting = null; return s; });
  return connecting;
}

async function open(): Promise<Session | null> {
  const { SignerManager, HostProvider, DevProvider } = await import("@parity/product-sdk-signer");
  const listeners = new Set<(a: Account | null) => void>();
  const manager = new SignerManager({
    ss58Prefix: 0, dappName: LABEL, hostTimeout: 6000, maxRetries: 1,
    createProvider: (type) => (type === "host"
      ? new HostProvider({ ss58Prefix: 0, maxRetries: 1, retryDelay: 500, dappName: LABEL, requestChainSubmitPermission: false })
      : new DevProvider({ ss58Prefix: 0 })),
    // Runs again after a sign-out and sign-in, so everything here must be safe to repeat. Not
    // awaited: the allowance prompt mustn't hold up the account.
    onConnect: async () => { void topUpFees(); void allow(SIGNALS); },
  });
  const session: Session = {
    account: null, username: null, manager,
    signing: () => {
      const a = session.account;
      if (!a) return null;
      // The product account's signer routes through the host, which adds AsPgas when asked.
      return { address: a.address, h160: a.h160Address.toLowerCase(), signer: a.getSigner(), pgas: true };
    },
    onChange: (f) => { listeners.add(f); },
    retry: () => timeout(begin().then(() => session.account ?? pick()), 120_000, null),
  };
  let connected = false;
  let asking: Promise<Account | null> | null = null;
  let round = 0; // a sign-in as someone else starts a new round; older answers are dropped
  const set = (a: Account | null) => {
    const changed = (a?.address ?? null) !== (session.account?.address ?? null);
    session.account = a;
    if (changed) for (const f of listeners) { try { f(a); } catch { /* a listener's problem stays there */ } }
  };
  // One request at a time; a late answer still lands.
  const pick = (): Promise<Account | null> => {
    if (!connected) return Promise.resolve(null);
    if (asking) return asking;
    const mine = round;
    const p: Promise<Account | null> = manager.getProductAccount(SITE_NAME, 0)
      .then((r) => (r && r.ok ? r.value : null), () => null)
      .then((a) => {
        if (mine !== round) return session.account;
        if (asking === p) asking = null;
        set(a);
        return a;
      });
    asking = p;
    return p;
  };
  let starting: Promise<void> | null = null;
  const begin = (): Promise<void> => (starting ??= meet().catch(() => undefined).finally(() => { if (!connected) starting = null; }));
  // Not in the app, or the app refused: the page says so where it matters.
  const meet = (): Promise<void> => manager.connect().then(async (res) => {
    if (!res.ok || connected) return;
    connected = true;
    let last = selectedOf(manager.getState());
    manager.subscribe((s) => {
      // Signed in, out or as someone else in the app, or signed in while the account was still missing.
      const now = selectedOf(s);
      if (now !== last) {
        last = now;
        round++; asking = null;
        if (!now) set(null); else void pick();
      } else if (now && !session.account) void pick();
    });
    await pick();
    const id = await timeout(manager.getUserId(), 4000, null);
    session.username = id && id.ok ? id.value.primaryUsername : null;
  });
  await timeout(begin(), 8000, undefined);
  return session;
}

function selectedOf(s: { selectedAccount?: unknown }): string | null {
  const a = s.selectedAccount as { address?: string } | null | undefined;
  return a ? a.address ?? "signed-in" : null;
}

/** What the app answered when it was last asked for credit. */
export let creditAnswer = "not asked";
let line: Promise<unknown> = Promise.resolve();
/** Asks the app for an allowance, after whatever was asked before has its answer. True when it gave it. */
function allow(what: unknown): Promise<boolean> {
  const mine = line.then(async () => {
    let answer = "no answer";
    try {
      const { requestResourceAllocation } = await hostMod();
      const r = await timeout(requestResourceAllocation([what] as never), 120_000, null);
      answer = r === null ? "no answer" : r.ok ? String((r.value as unknown[])[0]) : String((r.error as { message?: string } | null)?.message ?? r.error);
    } catch (e) { answer = e instanceof Error ? e.message : String(e); }
    if (what === FEES) creditAnswer = answer.slice(0, 120);
    return answer === "Allocated";
  });
  line = mine;
  return mine;
}
const FEES = { tag: "SmartContractAllowance", value: { tag: "Index", value: 0 } } as const;

/** Asks for more of the free credit that pays fees and storage deposits. */
export const topUpFees = (): Promise<boolean> => allow(FEES);

/** The Polkadot app's "send transactions" permission, asked only when someone is about to sign. */
export async function askToSend(): Promise<boolean> {
  try {
    const { requestPermission } = await hostMod();
    const r = await timeout(requestPermission({ tag: "ChainSubmit", value: undefined }), 60_000, null);
    return !!r && r.ok && r.value === true;
  } catch { return false; }
}

// ---------------------------------------------------------------- storage on this device

export interface Store {
  get<T>(key: string): Promise<T | null>;
  set(key: string, value: unknown): Promise<void>;
  readonly where: "app" | "browser" | "memory";
}

/** The app's local storage inside the host (readJSON/writeJSON), else localStorage, else memory. */
export async function openStore(inHost: boolean): Promise<Store> {
  if (inHost) {
    try {
      const h = await hostMod();
      const kv = await timeout(h.getHostLocalStorage(), 3000, null);
      if (kv) {
        return {
          where: "app",
          get: async <T>(k: string) => (await timeout(kv.readJSON(k), 3000, null)) as T | null,
          set: (k, v) => timeout(kv.writeJSON(k, v as never), 3000, undefined),
        };
      }
    } catch { /* fall through */ }
  }
  const mem = new Map<string, string>();
  const ls = (() => {
    try { const s = globalThis.localStorage; s.setItem("pens-down:probe", "1"); s.removeItem("pens-down:probe"); return s; } catch { return null; }
  })();
  return {
    where: ls ? "browser" : "memory",
    get: async <T>(k: string) => {
      const v = ls ? ls.getItem("pens-down:" + k) : mem.get(k) ?? null;
      try { return v ? (JSON.parse(v) as T) : null; } catch { return null; }
    },
    set: async (k, v) => {
      const s = JSON.stringify(v, (_k, x: unknown) => (typeof x === "bigint" ? x.toString() : x));
      try { if (ls) ls.setItem("pens-down:" + k, s); else mem.set(k, s); } catch { mem.set(k, s); }
    },
  };
}

// ---------------------------------------------------------------- theme, notifications, navigation

/** Follows the app's light or dark mode. Resolves false outside the app. */
export async function followHostTheme(apply: (dark: boolean) => void): Promise<boolean> {
  try {
    const h = await hostMod();
    const t = await timeout(h.getThemeProvider(), 2500, null);
    if (!t) return false;
    t.subscribeTheme((m) => apply(m.variant === "Dark"));
    return true;
  } catch { return false; }
}

/**
 * Asks for the notification permission (at the moment of need) and pushes a notification, now or
 * at `at` (unix seconds). Returns its id, or null when it couldn't.
 */
export async function remind(text: string, at: number | null, deeplink: string): Promise<number | null> {
  try {
    const h = await hostMod();
    const perm = await timeout(h.requestDevicePermission("Notifications"), 30_000, null);
    if (!perm || !perm.ok || !perm.value) return null;
    const n = await timeout(h.getNotificationManager(), 2500, null);
    if (!n) return null;
    const when = at === null ? {} : { scheduledAt: BigInt(at * 1000) };
    return await timeout(n.push({ title: "Pens Down", text, deeplink, ...when } as never), 6000, null);
  } catch { return null; }
}

export async function cancelReminder(id: number): Promise<void> {
  try {
    const h = await hostMod();
    const n = await timeout(h.getNotificationManager(), 2500, null);
    if (n) await timeout(Promise.resolve(n.cancel(id as never)).then(() => undefined), 4000, undefined);
  } catch { /* fine */ }
}

/** Opens a page inside the Polkadot app (the chat's "Open Pens Down" button). */
export async function openInApp(url: string): Promise<boolean> {
  try {
    const { navigateTo } = await hostMod();
    const r = await timeout(navigateTo(url), 4000, null);
    return !!r && r.ok;
  } catch { return false; }
}

// ---------------------------------------------------------------- the key for sealed sheets

/**
 * 32 bytes that seed this person's key for sealed sheets, the same on the page and in the chat
 * worker: the one already kept on this device if there is one, else the app's per-site entropy
 * (the same on every device of the same wallet), else random bytes. Whatever is chosen is kept,
 * so the key never changes under a published public key (a quiz's hostKey).
 */
export async function sealSeed(store: Store, random: (n: number) => Uint8Array): Promise<Uint8Array> {
  const kept = await store.get<string>("seal-seed");
  if (kept && /^[0-9a-f]{64}$/.test(kept)) return Uint8Array.from(kept.match(/../g)!.map((h) => parseInt(h, 16)));
  let seed: Uint8Array | null = null;
  try {
    const h = await hostMod();
    const r = await timeout(h.deriveEntropy(new TextEncoder().encode(`${LABEL}:seal-v1`)), 4000, null);
    if (r && r.ok && r.value.length >= 32) seed = r.value.slice(0, 32);
  } catch { /* not in the app */ }
  seed ??= random(32);
  await store.set("seal-seed", Array.from(seed, (b) => b.toString(16).padStart(2, "0")).join(""));
  return seed;
}
