// Everything asked of the Polkadot app. Shared by the page and the chat worker, so no DOM.
//
// - Every call has a timeout, because some host calls never answer.
// - Outside the app each function reports "not available" and never throws.
// - Nothing here prompts on load. connect() and askToSend() do, so call them when a screen needs them.

import type { DerivationIndex } from "@parity/product-sdk-host";
import { detailOf } from "./errors.ts";
import type { Signing } from "./paseo.ts";
import type { Proof } from "./gives.ts";
import type { Hex, KV } from "./ports.ts";
import { APP_URL, LABEL, SITE_NAME } from "../site.ts";
import { bytesToHex, hexToBytes } from "viem";
import { SWITCHES } from "./switches.ts";

/**
 * `p`'s value, or `fallback` after `ms` or when `p` fails. It settles once, clears its timer and
 * leaves no rejected promise behind: an unhandled rejection can end the chat worker for good.
 */
export function timeout<T>(p: PromiseLike<T>, ms: number, fallback: T): Promise<T> {
  return new Promise((resolve) => {
    let done = false;
    const settle = (v: T) => { if (done) return; done = true; clearTimeout(timer); resolve(v); };
    const timer = setTimeout(() => settle(fallback), ms);
    p.then(settle, () => settle(fallback));
  });
}

const sdk = () => import("@parity/product-sdk-host");
/** The raw client, for calls the SDK's managers do not wrap. Null outside the app. */
export const rawHost = async () => {
  try { return await timeout((await sdk()).getTruApi(), 3000, null); } catch { return null; }
};

let inside: Promise<boolean> | null = null;
/** Whether this runs inside the Polkadot app or dot.li. Asked once. */
export function insideHost(): Promise<boolean> {
  inside ??= (async () => {
    try {
      const h = await sdk();
      if (h.isInsideContainerSync() === false) return false;
      return await timeout(h.isInsideContainer(), 2500, false);
    } catch { return false; }
  })();
  return inside;
}

export interface HostInfo { platform: string; name: string; version: string }
/** Which app and which build runs this. Put it in bug reports and the chat's status line. */
export async function hostInfo(): Promise<HostInfo | null> {
  const host = await rawHost();
  if (!host) return null;
  // UNPROVEN on a phone: system.info answers with the platform and the build.
  return timeout(host.system.info().match(({ platform, name, version }) => ({ platform, name, version }), () => null), 3000, null);
}

// ---------------------------------------------------------------- the account

const FIRST: DerivationIndex = { tag: "Index", value: 0 };
const FEES = { tag: "SmartContractAllowance", value: FIRST } as const;
/** The free allowance asked for with the account. */
const ALLOWANCES = [FEES] as const;

export interface Session {
  /** The connected account, or null until the app hands it over. */
  signing(): Signing | null;
  /** Called on sign-in, sign-out and a change of account. Returns the unsubscribe. */
  onChange(f: (s: Signing | null) => void): () => void;
  /**
   * The account, once the app has handed it over. It waits while the app is asking the person, which
   * can take minutes, connects again when the first try failed, and gives null when they are signed out.
   */
  account(ms?: number): Promise<Signing | null>;
  /** The person's name in the app. It opens a permission prompt, so call it only where the name shows. */
  username(): Promise<string | null>;
  /** A proof that one real person holds this account. It opens a prompt, so ask right before joining. */
  person(kind: "person" | "scanned", context: Hex): Promise<PersonAnswer>;
}
/** `why` is a word for the screens: no key in the app, no answer, a no, or a proof for somewhere else. */
export type PersonAnswer = { ok: true; proof: Proof } | { ok: false; why: "none" | "silent" | "refused" | "elsewhere" };

let connecting: Promise<Session | null> | null = null;

/**
 * Connects to the app's signer, once. Call it when a screen needs the account, never on load: it is
 * what makes the app prompt. People can take minutes over a prompt, so this returns after a few
 * seconds either way and the account arrives through onChange whenever the app hands it over.
 */
export function connect(): Promise<Session | null> {
  connecting ??= open().catch(() => null).then((s) => { if (!s) connecting = null; return s; });
  return connecting;
}

/** The name the product runs under: site.json's, or the host's answer behind the switch. */
export async function productName(): Promise<string> {
  if (!SWITCHES.productContext) return SITE_NAME;
  const host = await rawHost();
  return host ? timeout(host.system.getProductContext().match((c) => String(c.productId), () => SITE_NAME), 3000, SITE_NAME) : SITE_NAME;
}

async function open(): Promise<Session | null> {
  if (!(await insideHost())) return null;
  const { SignerManager, HostProvider, DevProvider } = await import("@parity/product-sdk-signer");
  const name = await productName();
  const manager = new SignerManager({
    ss58Prefix: 0, dappName: LABEL, hostTimeout: 6000, maxRetries: 1,
    createProvider: (type) => (type === "host"
      // The SDK would ask for the send permission on connect. askToSend() asks right before the first signature.
      ? new HostProvider({ ss58Prefix: 0, maxRetries: 1, retryDelay: 500, dappName: LABEL, requestChainSubmitPermission: false })
      : new DevProvider({ ss58Prefix: 0 })),
  });

  const listeners = new Set<(s: Signing | null) => void>();
  let current: Signing | null = null;
  let connected = false;
  let asking: Promise<Signing | null> | null = null;
  let round = 0; // a sign-in as someone else starts a new round, and older answers are dropped

  const set = (next: Signing | null) => {
    if ((next?.address ?? null) === (current?.address ?? null)) return;
    current = next;
    if (next) void allowances();
    for (const f of [...listeners]) { try { f(next); } catch { /* a listener's problem stays there */ } }
  };
  // One at a time, so two screens never open two prompts. A late answer still counts.
  const ask = (): Promise<Signing | null> => {
    if (!connected) return Promise.resolve(null);
    if (asking) return asking;
    const mine = round;
    const p: Promise<Signing | null> = (async () => {
      const get = (n: string) => manager.getProductAccount(n, 0).then((r) => (r.ok ? r.value : null), () => null);
      const a = (await get(name)) ?? (name === SITE_NAME ? null : await get(SITE_NAME));
      if (mine !== round) return current;
      asking = null;
      // The product account's signer goes through the host, which adds the free-fee extension (AsPgas).
      set(a ? { address: a.address, h160: a.h160Address.toLowerCase(), signer: a.getSigner(), pgas: true } : null);
      return current;
    })();
    asking = p;
    return p;
  };
  const selected = (s: { selectedAccount?: { address: string } | null }) => s.selectedAccount?.address ?? null;

  let starting: Promise<void> | null = null;
  const begin = (): Promise<void> => (starting ??= meet().catch(() => undefined).finally(() => { if (!connected) starting = null; }));
  const meet = async () => {
    const r = await manager.connect();
    if (!r.ok) return;
    connected = true;
    let last = selected(manager.getState());
    manager.subscribe((s) => {
      const now = selected(s);
      if (now !== last) {
        last = now;
        round++;
        asking = null;
        if (now) void ask(); else set(null);
      } else if (now && !current) void ask();
    });
    await ask();
  };
  await timeout(begin(), 8000, undefined);

  return {
    signing: () => current,
    onChange: (f) => { listeners.add(f); return () => { listeners.delete(f); }; },
    account: async (ms = 120_000) => {
      await timeout(begin().then(() => current ?? ask()), ms, null);
      return current;
    },
    username: async () => {
      const r = await timeout(manager.getUserId(), 60_000, null);
      return r?.ok ? r.value.primaryUsername : null;
    },
    person: async (kind, context) => {
      const me = current;
      if (!me) return { ok: false, why: "none" };
      try {
        const { STACK_GENESIS } = await import("@parity/product-sdk-descriptors/stacks");
        const { findRingVrfKeyHandle } = await sdk();
        const { litePeopleRing, peopleRing } = await import("@parity/product-sdk-individuality");
        const ring = (kind === "person" ? litePeopleRing : peopleRing)(STACK_GENESIS.paseo.People as Hex);
        // UNPROVEN on a phone: the app shares a personhood key and makes a proof for another product's page.
        await line; // one question to the app at a time
        const keys = await timeout(manager.listRingVrfKeys("peopl.paseo"), 15_000, null);
        const handle = keys?.ok ? findRingVrfKeyHandle(keys.value as never, ring as never) : null;
        if (!handle) return { ok: false, why: "none" };
        const made = await timeout(manager.createRingVRFProof(handle, { productId: SITE_NAME, suffix: { tag: "Index", value: 0 } } as never, ring as never, hexToBytes(me.h160 as Hex)), 60_000, null);
        if (!made) return { ok: false, why: "silent" };
        if (!made.ok) return { ok: false, why: "refused" };
        const p = made.value;
        if (bytesToHex(p.contextualAlias.context) !== context) return { ok: false, why: "elsewhere" };
        return { ok: true, proof: { expectedStatus: kind === "person" ? 1 : 2, proof: bytesToHex(scaleBytes(p.proof)), expectedAlias: bytesToHex(p.contextualAlias.alias), ringIndex: p.ringIndex, context, revision: p.ringRevision, message: me.h160 as Hex } };
      } catch { return { ok: false, why: "silent" }; }
    },
  };
}

/** The precompile reads the proof as a SCALE `Vec<u8>`: its length, then its bytes. */
export function scaleBytes(b: Uint8Array): Uint8Array {
  const n = b.length;
  if (n >= 1 << 30) throw new Error("too long");
  const head = n < 1 << 6 ? [n << 2] : n < 1 << 14 ? [((n << 2) | 1) & 255, n >> 6] : [((n << 2) | 2) & 255, (n >> 6) & 255, (n >> 14) & 255, n >> 22];
  const out = new Uint8Array(head.length + n);
  out.set(head);
  out.set(b, head.length);
  return out;
}

/** One request per allowance: Android nightlies 1106 and 1107 time out when asked for several at once. */
async function allowances(): Promise<void> {
  for (const a of ALLOWANCES) await allow(a);
}
type Allowance = (typeof ALLOWANCES)[number] | { readonly tag: "BulletinAllowance"; readonly value: undefined };
let line: Promise<unknown> = Promise.resolve();
/** What the app answered when it was last asked for credit. */
export let creditAnswer = "not asked";
/** Asks the app for an allowance, after whatever was asked before has its answer. True when it gave it. */
export function allow(what: Allowance): Promise<boolean> {
  const mine = line.then(async () => {
    let answer = "no answer";
    try {
      const h = await sdk();
      const r = await timeout(h.requestResourceAllocation([what]), 120_000, null);
      answer = r === null ? "no answer" : r.ok ? (r.value[0] ?? "nothing") : detailOf(r.error);
    } catch (e) { answer = detailOf(e); }
    if (what.tag === "SmartContractAllowance") creditAnswer = answer;
    return answer === "Allocated";
  });
  line = mine;
  return mine;
}

/** Asks for more of the free credit that pays fees and storage deposits. */
export const topUpFees = (): Promise<boolean> => allow(FEES);

/** The app's "send transactions" permission. The contract adapter asks right before the first signature. */
export async function askToSend(): Promise<boolean> {
  try {
    const h = await sdk();
    const r = await timeout(h.requestPermission({ tag: "ChainSubmit", value: undefined }), 60_000, null);
    return r?.ok === true && r.value === true;
  } catch { return false; }
}

// ---------------------------------------------------------------- storage on this device

const POLL_MS = 5000;
const toText = (v: unknown) => JSON.stringify(v, (_k, x: unknown) => (typeof x === "bigint" ? x.toString() : x));
const parse = <T>(s: string | null | undefined): T | null => { try { return s ? (JSON.parse(s) as T) : null; } catch { return null; } };

/**
 * The app's storage inside the host (the page and the worker share it), else the browser's, else
 * memory. bigint values are saved as decimal text.
 */
export async function openStore(inHost: boolean): Promise<KV> {
  if (inHost) {
    try {
      const kv = await timeout((await sdk()).getHostLocalStorage(), 3000, null);
      if (kv) {
        const text = (k: string) => timeout(kv.readString(k), 3000, "");
        return {
          where: "app",
          get: async <T>(k: string) => parse<T>(await text(k)),
          set: (k, v) => timeout(kv.writeString(k, toText(v)), 3000, undefined),
          watch: (k, on) => watchHost(k, () => text(k), (s) => on(parse(s))),
        };
      }
    } catch { /* fall through */ }
  }
  return localStore();
}

/** Host storage changes: the app's own subscription, and a slow poll whenever that is not answering. */
function watchHost(key: string, read: () => Promise<string>, on: (text: string) => void): () => void {
  let stopped = false;
  let pushed = false;
  let last: string | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let sub: { unsubscribe(): void } | null = null;
  const tell = (s: string) => { if (!stopped && s !== last) { last = s; on(s); } };
  const poll = async () => {
    if (stopped || pushed) return;
    tell(await read());
    clearTimeout(timer);
    if (!stopped && !pushed) timer = setTimeout(() => void poll(), POLL_MS);
  };
  void (async () => {
    const host = await rawHost();
    if (!host || stopped) return;
    try {
      // UNPROVEN on a phone: localStorage.subscribe delivers the chat worker's writes to an open page.
      sub = host.localStorage.subscribe({ request: { key } }).subscribe({
        next: (item) => { pushed = true; tell(item.value ? hexText(item.value) : ""); },
        error: () => { if (pushed) { pushed = false; void poll(); } },
      });
      if (stopped) sub.unsubscribe();
    } catch { /* the poll carries on */ }
  })();
  void poll();
  return () => { stopped = true; clearTimeout(timer); try { sub?.unsubscribe(); } catch { /* gone */ } };
}

const hexText = (hex: string) => new TextDecoder().decode(Uint8Array.from(hex.slice(2).match(/../g) ?? [], (b) => parseInt(b, 16)));

/** Storage in a plain browser, or in memory where the browser refuses it. Also used by the tests. */
export function localStore(area: Storage | null = browserStorage()): KV {
  const mem = new Map<string, string>();
  const prefix = `${LABEL}:`;
  const watchers = new Map<string, Set<(text: string | null) => void>>();
  const read = (k: string) => mem.get(k) ?? area?.getItem(prefix + k) ?? null;
  return {
    where: area ? "browser" : "memory",
    get: async <T>(k: string) => parse<T>(read(k)),
    set: async (k, v) => {
      const s = toText(v);
      // A full or blocked store must not lose the value for this visit.
      try { if (area) { area.setItem(prefix + k, s); mem.delete(k); } else mem.set(k, s); } catch { mem.set(k, s); }
      for (const f of [...(watchers.get(k) ?? [])]) f(s);
    },
    watch: (k, on) => {
      const f = (s: string | null) => on(parse(s));
      const set = watchers.get(k) ?? new Set();
      watchers.set(k, set.add(f));
      f(read(k));
      return () => { set.delete(f); };
    },
  };
}

function browserStorage(): Storage | null {
  try {
    const s = globalThis.localStorage;
    s.setItem(`${LABEL}:probe`, "1");
    s.removeItem(`${LABEL}:probe`);
    return s;
  } catch { return null; }
}

/**
 * 32 secret bytes for one purpose, the same on the page and in the worker. The one kept on this
 * device wins, then the app's entropy (the same on every device of the wallet), then random bytes.
 * The choice is kept, so a key never changes under something already published with it.
 */
export async function secretFor(kv: KV, purpose: string): Promise<Uint8Array> {
  const kept = await kv.get<string>(`secret:${purpose}`);
  if (kept && /^[0-9a-f]{64}$/.test(kept)) return Uint8Array.from(kept.match(/../g)!, (b) => parseInt(b, 16));
  let seed: Uint8Array | null = null;
  try {
    const r = await timeout((await sdk()).deriveEntropy(new TextEncoder().encode(`${LABEL}:${purpose}`)), 4000, null);
    if (r?.ok && r.value.length >= 32) seed = r.value.slice(0, 32);
  } catch { /* not in the app */ }
  seed ??= crypto.getRandomValues(new Uint8Array(32));
  await kv.set(`secret:${purpose}`, Array.from(seed, (b) => b.toString(16).padStart(2, "0")).join(""));
  return seed;
}

// ---------------------------------------------------------------- theme, notifications, links

export type Theme = "light" | "dark";
/** Follows the app's light or dark mode, which is all a product can read of its look. False outside the app. */
export async function followTheme(on: (theme: Theme) => void): Promise<boolean> {
  try {
    const t = await timeout((await sdk()).getThemeProvider(), 2500, null);
    if (!t) return false;
    t.subscribeTheme((m) => on(m.variant === "Dark" ? "dark" : "light"));
    return true;
  } catch { return false; }
}

/**
 * Sends a notification, now or at `at` (Unix seconds). It asks for the permission first, so call it
 * from something the person just did. The app replaces a title with the product's id, so start
 * `text` with the product's name. Every product on the phone shares one queue of 64, so schedule few.
 * Returns the id for cancelNotification, or null.
 */
export async function notify(text: string, deeplink: string = APP_URL, at: number | null = null): Promise<number | null> {
  try {
    const h = await sdk();
    const allowed = await timeout(h.requestDevicePermission("Notifications"), 60_000, null);
    if (!allowed?.ok || !allowed.value) return null;
    const n = await timeout(h.getNotificationManager(), 2500, null);
    if (!n) return null;
    // UNPROVEN on a phone: a scheduled notification arrives on time with the app closed.
    return await timeout(n.push({ text, deeplink, ...(at === null ? {} : { scheduledAt: BigInt(at) * 1000n }) }), 6000, null);
  } catch { return null; }
}

export async function cancelNotification(id: number): Promise<void> {
  try {
    const n = await timeout((await sdk()).getNotificationManager(), 2500, null);
    if (n) await timeout(n.cancel(id), 4000, undefined);
  } catch { /* already gone */ }
}

/** Opens a link in the app. From the worker it works only while the person is looking at the product's chat. */
export async function openLink(url: string): Promise<boolean> {
  try {
    const r = await timeout((await sdk()).navigateTo(url), 4000, null);
    return r?.ok === true;
  } catch { return false; }
}

/** The app's address for one of the product's rooms on Android. An internal format that may change. */
export function roomLink(productId: string, roomId: string): string {
  const bytes = new TextEncoder().encode(`ChatExtension:ProductBot_${productId}:${roomId}`);
  return `polkadotapp://chat?chatId=${Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("")}`;
}

/**
 * Opens the product's room. False when it cannot: then say in words where the room is. Offer it only
 * once the worker has saved a room id (the worker writes storage key "home-room").
 */
export async function openRoom(roomId: string): Promise<boolean> {
  if (!SWITCHES.roomLink) return false;
  const info = await hostInfo();
  if (!info || info.platform !== "Android") return false;
  return openLink(roomLink(await productName(), roomId));
}
