// Everything Sign Off asks of the Polkadot app, each behind a timeout and each optional: outside
// the app (a plain browser, CI) every function here quietly reports "not available". Shared by
// the page and the chat worker, so nothing here touches the DOM. Adapted from Fair Shake.

import site from "../../site.json";
import type { Signing } from "./paseo.ts";

export const LABEL = site.name.replace(/\.paseo$/, ""); // "sign-off-dec16"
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
}

export async function connect(): Promise<Session | null> {
  const { SignerManager, HostProvider, DevProvider } = await import("@parity/product-sdk-signer");
  const listeners = new Set<(a: Account | null) => void>();
  const manager = new SignerManager({
    ss58Prefix: 0, dappName: LABEL, hostTimeout: 6000, maxRetries: 1,
    createProvider: (type) => (type === "host"
      ? new HostProvider({ ss58Prefix: 0, maxRetries: 1, retryDelay: 500, dappName: LABEL, requestChainSubmitPermission: false })
      : new DevProvider({ ss58Prefix: 0 })),
    // Runs again after a sign-out and sign-in, so everything here must be safe to repeat.
    onConnect: async (_a, { requestResourceAllocation }) => {
      try {
        await requestResourceAllocation([
          { tag: "SmartContractAllowance", value: { tag: "Index", value: 0 } },
        ] as never);
      } catch { /* allowances are a convenience; signing still asks */ }
    },
  });
  const res = await timeout(manager.connect(), 8000, { ok: false } as Awaited<ReturnType<typeof manager.connect>>);
  if (!res.ok) return null;
  const session: Session = {
    account: null, username: null, manager,
    signing: () => {
      const a = session.account;
      if (!a) return null;
      // The product account's signer routes through the host, which adds AsPgas when asked.
      return { address: a.address, h160: a.h160Address.toLowerCase(), signer: a.getSigner(), pgas: true };
    },
    onChange: (f) => listeners.add(f),
  };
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

export async function topUpFees(): Promise<void> {
  try {
    const { requestResourceAllocation } = await hostMod();
    await timeout(requestResourceAllocation([{ tag: "SmartContractAllowance", value: { tag: "Index", value: 0 } }] as never), 60_000, null);
  } catch { /* the send will say if fees are short */ }
}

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
    try { const s = globalThis.localStorage; s.setItem("sign-off:probe", "1"); s.removeItem("sign-off:probe"); return s; } catch { return null; }
  })();
  return {
    where: ls ? "browser" : "memory",
    get: async <T>(k: string) => { const v = ls ? ls.getItem("sign-off:" + k) : mem.get(k) ?? null; try { return v ? (JSON.parse(v) as T) : null; } catch { return null; } },
    set: async (k, v) => { const s = JSON.stringify(v); if (ls) ls.setItem("sign-off:" + k, s); else mem.set(k, s); },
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
    return await timeout(n.push({ title: "Sign Off", text, deeplink, scheduledAt: BigInt(at * 1000) }), 6000, null);
  } catch { return null; }
}

/** Bulletin storage for the delivered files, asked when the freelancer first delivers. */
export async function askBulletin(): Promise<boolean> {
  try {
    const { requestResourceAllocation } = await hostMod();
    const r = await timeout(requestResourceAllocation([{ tag: "BulletinAllowance", value: undefined }] as never), 60_000, null);
    return !!r && r.ok && (r.value as unknown[])[0] === "Allocated";
  } catch { return false; }
}

/** Opens a page inside the Polkadot app (the chat's "Open the job" button). */
export async function openInApp(url: string): Promise<boolean> {
  try {
    const { navigateTo } = await hostMod();
    const r = await timeout(navigateTo(url), 4000, null);
    return !!r && r.ok;
  } catch { return false; }
}
