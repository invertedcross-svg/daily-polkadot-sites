// Everything Reserved asks of the Polkadot app, each behind a timeout and each optional: outside
// the app (a plain browser, CI) every function here quietly reports "not available". Shared by
// the page and the chat worker, so nothing here touches the DOM. Adapted from Open Books.

import site from "../../site.json";
import type { Signing } from "./paseo.ts";

export const LABEL = site.name.replace(/\.paseo$/, ""); // "reserved-dec18"
export const SITE_URL = `https://${LABEL}.paseo.li/`;
/** The link people share and open in the Polkadot app. */
export const APP_URL = `https://${LABEL}.paseo/`;

export function timeout<T>(p: Promise<T>, ms: number, fallback: T): Promise<T> {
  return new Promise((resolve) => {
    const t = setTimeout(() => resolve(fallback), ms);
    p.then((v) => { clearTimeout(t); resolve(v); }, () => { clearTimeout(t); resolve(fallback); });
  });
}

const hostMod = () => import("@parity/product-sdk-host");

export async function insideHost(): Promise<boolean> {
  try {
    const h = await hostMod();
    if (h.isInsideContainerSync?.() === false) return false;
    return await timeout(h.isInsideContainer(), 2500, false);
  } catch { return false; }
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

/**
 * Connects to the Polkadot app. The app may show several approval prompts first (the account for
 * this site, the fee allowance), and people can take as long as they like over them. So nothing
 * here gives up for good: the page waits a few seconds for a first answer, then carries on, and
 * the account arrives through onChange whenever the app hands it over.
 */
export async function connect(): Promise<Session | null> {
  const { SignerManager, HostProvider, DevProvider } = await import("@parity/product-sdk-signer");
  const listeners = new Set<(a: Account | null) => void>();
  const manager = new SignerManager({
    ss58Prefix: 0, dappName: LABEL, hostTimeout: 6000, maxRetries: 1,
    createProvider: (type) => (type === "host"
      ? new HostProvider({ ss58Prefix: 0, maxRetries: 1, retryDelay: 500, dappName: LABEL, requestChainSubmitPermission: false })
      : new DevProvider({ ss58Prefix: 0 })),
    // Runs again after a sign-out and sign-in, so everything here must be safe to repeat. Not
    // awaited: the allowance prompt mustn't hold up the account.
    onConnect: async () => { void topUpFees(); },
  });
  const session: Session = {
    account: null, username: null, manager,
    signing: () => {
      const a = session.account;
      if (!a) return null;
      // The product account's signer routes through the host, which adds AsPgas when asked.
      return { address: a.address, h160: a.h160Address.toLowerCase(), signer: a.getSigner(), pgas: true };
    },
    onChange: (f) => listeners.add(f),
    retry: () => timeout(begin().then(() => session.account ?? pick()), 120_000, null),
  };
  let connected = false;
  let asking: Promise<Account | null> | null = null;
  let round = 0; // a sign-in as someone else starts a new round; older answers are dropped
  const set = (a: Account | null) => {
    const changed = (a?.address ?? null) !== (session.account?.address ?? null);
    session.account = a;
    if (changed) for (const f of listeners) f(a);
  };
  // One request at a time; a late answer still lands.
  const pick = (): Promise<Account | null> => {
    if (!connected) return Promise.resolve(null);
    if (asking) return asking;
    const mine = round;
    const p: Promise<Account | null> = manager.getProductAccount(site.name, 0)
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

export async function openStore(inHost: boolean): Promise<Store> {
  if (inHost) {
    try {
      const h = await hostMod();
      const kv = await timeout(h.getHostLocalStorage(), 3000, null);
      if (kv) {
        return {
          where: "app",
          get: async <T>(k: string) => (await timeout(kv.readJSON(k), 3000, null)) as T | null,
          set: (k, v) => timeout(kv.writeJSON(k, v), 3000, undefined),
        };
      }
    } catch { /* fall through */ }
  }
  const mem = new Map<string, string>();
  const ls = (() => {
    try { const s = globalThis.localStorage; s.setItem("reserved:probe", "1"); s.removeItem("reserved:probe"); return s; } catch { return null; }
  })();
  return {
    where: ls ? "browser" : "memory",
    get: async <T>(k: string) => { const v = ls ? ls.getItem("reserved:" + k) : mem.get(k) ?? null; try { return v ? (JSON.parse(v) as T) : null; } catch { return null; } },
    set: async (k, v) => { const s = JSON.stringify(v); if (ls) ls.setItem("reserved:" + k, s); else mem.set(k, s); },
  };
}

// ---------------------------------------------------------------- theme, reminders

export async function followHostTheme(apply: (dark: boolean) => void): Promise<boolean> {
  try {
    const h = await hostMod();
    const t = await timeout(h.getThemeProvider(), 2500, null);
    if (!t) return false;
    t.subscribeTheme((m) => apply(m.variant === "Dark"));
    return true;
  } catch { return false; }
}

/** Ask for permission (at the moment of need) and schedule a reminder. Returns its id. */
export async function remind(text: string, at: number, deeplink: string): Promise<number | null> {
  try {
    const h = await hostMod();
    const perm = await timeout(h.requestDevicePermission("Notifications"), 30_000, null);
    if (!perm || !perm.ok || !perm.value) return null;
    const n = await timeout(h.getNotificationManager(), 2500, null);
    if (!n) return null;
    return await timeout(n.push({ title: "Reserved", text, deeplink, scheduledAt: BigInt(at * 1000) }), 6000, null);
  } catch { return null; }
}

/** Opens a page inside the Polkadot app (the chat's "Open Reserved" button). */
export async function openInApp(url: string): Promise<boolean> {
  try {
    const { navigateTo } = await hostMod();
    const r = await timeout(navigateTo(url), 4000, null);
    return !!r && r.ok;
  } catch { return false; }
}

// ---------------------------------------------------------------- the key for sealed messages

/**
 * 32 bytes that seed this person's key for sealed messages, the same on the page and in the chat
 * worker: the one already kept on this device if there is one, else the app's per-site entropy
 * (the same on every device of the same wallet), else random bytes. Whatever is chosen is kept,
 * so the key never changes under a published public key.
 */
export async function sealSeed(store: Store, random: (n: number) => Uint8Array): Promise<Uint8Array> {
  const kept = await store.get<string>("seal-seed");
  if (kept && /^[0-9a-f]{64}$/.test(kept)) return Uint8Array.from(kept.match(/../g)!.map((h) => parseInt(h, 16)));
  let seed: Uint8Array | null = null;
  try {
    const h = await hostMod();
    const r = await timeout(h.deriveEntropy(new TextEncoder().encode("reserved-dec18:seal-v1")), 4000, null);
    if (r && r.ok && r.value.length >= 32) seed = r.value.slice(0, 32);
  } catch { /* not in the app */ }
  seed ??= random(32);
  await store.set("seal-seed", Array.from(seed, (b) => b.toString(16).padStart(2, "0")).join(""));
  return seed;
}
