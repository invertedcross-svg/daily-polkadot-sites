// Everything Fair Shake asks of the Polkadot app, each behind a timeout and each optional:
// outside the app (a plain browser, CI) every function here quietly reports "not available".
// Shared by the page and the chat worker, so nothing here touches the DOM.

import site from "../../site.json";
import { PERSON_CONTEXT, PRODUCT_ID } from "../domain/context.ts";
import type { Hex, ProofRequest } from "./types.ts";
import type { Signing } from "./paseo.ts";

export const LABEL = site.name.replace(/\.paseo$/, ""); // "fair-shake-dec16"
export const SITE_URL = `https://${LABEL}.paseo.li/`;
/** The product that owns the personhood ring keys on Paseo (Parity host-playground, Apache-2.0). */
export const PERSONHOOD_OWNER = "peopl.paseo";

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
          { tag: "StatementStoreAllowance", value: undefined },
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

// ---------------------------------------------------------------- personhood

/** SCALE `Vec<u8>`: compact length, then the bytes. The precompile decodes the proof this way. */
export function scaleBytes(b: Uint8Array): Uint8Array {
  const n = b.length;
  let head: number[];
  if (n < 1 << 6) head = [n << 2];
  else if (n < 1 << 14) head = [((n << 2) | 1) & 0xff, (n >> 6) & 0xff];
  else if (n < 1 << 30) head = [((n << 2) | 2) & 0xff, (n >> 6) & 0xff, (n >> 14) & 0xff, (n >> 22) & 0xff];
  else throw new Error("proof too large");
  const out = new Uint8Array(head.length + n);
  out.set(head, 0);
  out.set(b, head.length);
  return out;
}

const hex = (b: Uint8Array): Hex => ("0x" + Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("")) as Hex;
const unhex = (h: string): Uint8Array => {
  const s = h.replace(/^0x/, "");
  const out = new Uint8Array(s.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(s.slice(i * 2, i * 2 + 2), 16);
  return out;
};

export type PersonResult = { ok: true; request: ProofRequest } | { ok: false; why: string };

/**
 * A Ring VRF proof that the signed-in person is in the People Lite ring, bound to their Fair
 * Shake account (the contract re-binds `message` to msg.sender) and to Fair Shake's own context,
 * so the alias it carries is the same every week and no other product can reuse it.
 */
export async function provePerson(session: Session): Promise<PersonResult> {
  const a = session.account;
  if (!a) return { ok: false, why: "Sign in to the Polkadot app first." };
  try {
    const { STACK_GENESIS } = await import("@parity/product-sdk-descriptors/stacks");
    const ring = {
      chainId: STACK_GENESIS.paseo.People as Hex,
      junctions: [
        { tag: "PalletInstance" as const, value: 67 },
        { tag: "CollectionId" as const, value: hex(new TextEncoder().encode("pop:polkadot.network/people-lite")) },
      ],
    };
    const { findRingVrfKeyHandle } = await hostMod();
    const keys = await timeout(session.manager.listRingVrfKeys(PERSONHOOD_OWNER), 10_000, null);
    if (!keys || !keys.ok) return { ok: false, why: "The Polkadot app didn't share a personhood key with Fair Shake." };
    const handle = findRingVrfKeyHandle(keys.value as never, ring as never);
    if (!handle) return { ok: false, why: "This Polkadot account isn't a verified person yet, so it can't take a people-only place." };
    const message = unhex(a.h160Address);
    // An unprovisioned host never answers, so cap the wait (as Parity's playground does).
    const proof = await timeout(session.manager.createRingVRFProof(handle, { productId: PRODUCT_ID, suffix: { tag: "Index", value: 0 } } as never, ring as never, message), 20_000, null);
    if (!proof) return { ok: false, why: "The Polkadot app didn't answer the personhood request in time." };
    if (!proof.ok) return { ok: false, why: "The Polkadot app turned down the personhood request." };
    const p = proof.value;
    const context = hex(p.contextualAlias.context);
    if (context.toLowerCase() !== PERSON_CONTEXT) return { ok: false, why: "The personhood proof came back for a different product, so Fair Shake can't use it." };
    return {
      ok: true,
      request: {
        expectedStatus: 1,
        proof: hex(scaleBytes(p.proof)),
        expectedAlias: hex(p.contextualAlias.alias),
        ringIndex: p.ringIndex,
        context,
        revision: p.ringRevision,
        message: hex(message),
      },
    };
  } catch (e) {
    return { ok: false, why: "The personhood check failed: " + (e instanceof Error ? e.message : String(e)).slice(0, 120) };
  }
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
    try { const s = globalThis.localStorage; s.setItem("fair-shake:probe", "1"); s.removeItem("fair-shake:probe"); return s; } catch { return null; }
  })();
  return {
    where: ls ? "browser" : "memory",
    get: async <T>(k: string) => { const v = ls ? ls.getItem("fair-shake:" + k) : mem.get(k) ?? null; try { return v ? (JSON.parse(v) as T) : null; } catch { return null; } },
    set: async (k, v) => { const s = JSON.stringify(v); if (ls) ls.setItem("fair-shake:" + k, s); else mem.set(k, s); },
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
    return await timeout(n.push({ title: "Fair Shake", text, deeplink, scheduledAt: BigInt(at * 1000) }), 6000, null);
  } catch { return null; }
}

// ---------------------------------------------------------------- game-day roll call

export interface RollCall {
  publish(data: unknown, me: string): Promise<boolean>;
  close(): void;
}

/** One statement per player on the session's topic; the store keeps the latest per channel. */
export async function openRollCall(topic: string, onHeard: (data: unknown, signerHex?: string) => void): Promise<RollCall | null> {
  try {
    const { StatementStoreClient } = await import("@parity/product-sdk-statement-store");
    const client = new StatementStoreClient({ appName: LABEL, defaultTtlSeconds: 6 * 3600 });
    await timeout(client.connect({ mode: "host" }), 6000, undefined);
    if (!client.isConnected()) { client.destroy(); return null; }
    const sub = client.subscribe<unknown>((s) => onHeard(s.data, s.signerHex), { topic2: topic });
    return {
      publish: async (data, me) => {
        const r = await timeout(client.publish(data as never, { topic2: topic, channel: `${topic}/${me}`, ttlSeconds: 6 * 3600 }), 8000, null);
        return !!r && r.ok;
      },
      close: () => { sub.unsubscribe(); client.destroy(); },
    };
  } catch { return null; }
}
