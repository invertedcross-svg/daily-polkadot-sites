// Everything Room Draw asks of the Polkadot app, each behind a timeout and each optional:
// outside the app (a plain browser, CI) every function here quietly reports "not available".

import site from "../../site.json";

export const LABEL = site.name.replace(/\.paseo$/, ""); // "room-draw-dec15"
export const SITE_URL = `https://${LABEL}.paseo.li/`;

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

export type Account = import("@parity/product-sdk-signer").SignerAccount;
export interface Session {
  account: Account | null;
  username: string | null;
  onChange(f: (a: Account | null) => void): void;
}

export async function connect(): Promise<Session | null> {
  const { SignerManager, HostProvider, DevProvider } = await import("@parity/product-sdk-signer");
  const listeners = new Set<(a: Account | null) => void>();
  const manager = new SignerManager({
    ss58Prefix: 0, dappName: LABEL, hostTimeout: 6000, maxRetries: 1,
    createProvider: (type) => (type === "host" ? new HostProvider({ ss58Prefix: 0, maxRetries: 1, retryDelay: 500, dappName: LABEL, requestChainSubmitPermission: false }) : new DevProvider({ ss58Prefix: 0 })),
    // Runs again after a sign-out and sign-in, so everything here must be safe to repeat.
    onConnect: async (_a, { requestResourceAllocation, signal }) => {
      try {
        await requestResourceAllocation([
          { tag: "SmartContractAllowance", value: 0 },
          { tag: "StatementStoreAllowance", value: undefined },
        ] as never);
      } catch { /* allowances are a convenience; signing still asks */ }
      if (signal.aborted) return;
    },
  });
  const res = await timeout(manager.connect(), 8000, { ok: false } as Awaited<ReturnType<typeof manager.connect>>);
  if (!res.ok) return null;
  const session: Session = { account: null, username: null, onChange: (f) => listeners.add(f) };
  const pick = async () => {
    const acct = await timeout(manager.getProductAccount(site.name, 0), 8000, null);
    session.account = acct && acct.ok ? acct.value : null;
    for (const f of listeners) f(session.account);
  };
  await pick();
  const id = await timeout(manager.getUserId(), 4000, null);
  session.username = id && id.ok ? id.value.primaryUsername : null;
  let had = !!manager.getState().selectedAccount;
  manager.subscribe((s) => {
    const has = !!s.selectedAccount;
    if (has !== had) { had = has; void pick(); }
  });
  return session;
}

// ---------------------------------------------------------------- storage on this device

export interface Store {
  get<T>(key: string): Promise<T | null>;
  set(key: string, value: unknown): Promise<void>;
  del(key: string): Promise<void>;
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
          del: (k) => timeout(kv.clear(k), 3000, undefined),
        };
      }
    } catch { /* fall through */ }
  }
  const mem = new Map<string, string>();
  const ls = (() => { try { localStorage.setItem("room-draw:probe", "1"); localStorage.removeItem("room-draw:probe"); return localStorage; } catch { return null; } })();
  return {
    where: ls ? "browser" : "memory",
    get: async <T>(k: string) => { const v = ls ? ls.getItem("room-draw:" + k) : mem.get(k) ?? null; try { return v ? (JSON.parse(v) as T) : null; } catch { return null; } },
    set: async (k, v) => { const s = JSON.stringify(v); if (ls) ls.setItem("room-draw:" + k, s); else mem.set(k, s); },
    del: async (k) => { if (ls) ls.removeItem("room-draw:" + k); else mem.delete(k); },
  };
}

// ---------------------------------------------------------------- theme, links, reminders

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
 * Open another daily site. Inside the Polkadot app that's navigateTo("https://<label>.paseo/#..."),
 * which hands over to the other product; outside it, a normal tab on <label>.paseo.li.
 */
export async function openSite(label: string, hash = ""): Promise<void> {
  try {
    const h = await hostMod();
    if (h.isInsideContainerSync?.() !== false) {
      const r = await timeout(h.navigateTo(`https://${label}.paseo/${hash}`), 4000, null);
      if (r && r.ok) return;
    }
  } catch { /* fall through */ }
  window.open(`https://${label}.paseo.li/${hash}`, "_blank", "noopener");
}

export async function canNotify(): Promise<boolean> {
  try { return (await timeout((await hostMod()).getNotificationManager(), 2500, null)) !== null; } catch { return false; }
}

/** Ask for permission (at the moment of need) and schedule a reminder. Returns its id. */
export async function remind(text: string, at: number, deeplink: string): Promise<number | null> {
  try {
    const h = await hostMod();
    const perm = await timeout(h.requestDevicePermission("Notifications"), 30_000, null);
    if (!perm || !perm.ok || !perm.value) return null;
    const n = await timeout(h.getNotificationManager(), 2500, null);
    if (!n) return null;
    return await timeout(n.push({ title: "Room Draw", text, deeplink, scheduledAt: BigInt(at * 1000) }), 6000, null);
  } catch { return null; }
}
export async function cancelReminder(id: number): Promise<void> {
  try { const n = await (await hostMod()).getNotificationManager(); await n?.cancel(id); } catch { /* fine */ }
}

// ---------------------------------------------------------------- live presence

export interface Live {
  publish(data: string): Promise<boolean>;
  close(): void;
}

/** Encrypted presence pings on the statement store, one slot per account per draw. */
export async function openLive(drawId: number, me: string, onData: (data: string) => void): Promise<Live | null> {
  try {
    const { StatementStoreClient } = await import("@parity/product-sdk-statement-store");
    const client = new StatementStoreClient({ appName: LABEL, defaultTtlSeconds: 45 });
    await timeout(client.connect({ mode: "host" }), 6000, undefined);
    if (!client.isConnected()) { client.destroy(); return null; }
    const topic2 = `room-draw/v1/${drawId}`;
    const sub = client.subscribe<{ p?: string }>((s) => { if (typeof s.data?.p === "string") onData(s.data.p); }, { topic2 });
    return {
      publish: async (p) => {
        const r = await timeout(client.publish({ p }, { topic2, channel: `${drawId}/${me}`, ttlSeconds: 45 }), 6000, null);
        return !!r && r.ok;
      },
      close: () => { sub.unsubscribe(); client.destroy(); },
    };
  } catch { return null; }
}

/** The Polkadot app's "send transactions" permission, asked only when someone is about to sign. */
export async function askToSend(): Promise<boolean> {
  try {
    const { requestPermission } = await import("@parity/product-sdk-host");
    const r = await requestPermission({ tag: "ChainSubmit", value: undefined });
    return r.ok && r.value === true;
  } catch { return false; }
}
