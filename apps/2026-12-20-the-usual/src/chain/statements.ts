// Live signals at the porch on the People chain's statement store: "Mira is here" from a regular's
// phone to the baker's, and "out of the oven" from the baker's to the regulars'. Never
// authoritative: the contract is, and the screens poll it whatever happens here.
//
// One topic per bakery and week (`the-usual/v1/porch/<bakery>/<week>`). The store keeps one
// statement per account per channel and a new one replaces the old, so each account publishes on
// one channel per kind of signal (`<bakery>/<week>/<account>/<kind>`).
//
// Everything here is best effort. Outside the Polkadot app, or when the store doesn't answer in
// time, live() is false, publish resolves false and subscribe delivers nothing; nothing throws.
// Adapted from Pens Down's and Room Draw's use of StatementStoreClient (0.7.15).

import { LABEL, insideHost, timeout } from "./host.ts";
import type { Signal } from "./types.ts";

export const topicOf = (bakery: number, week: number) => `the-usual/v1/porch/${bakery}/${week}`;
/** A statement lives this long (a pickup morning, with room to spare). */
export const LIVE_TTL = 8 * 3600;
/** Payloads longer than this (as JSON) are ignored, and never published. */
export const MAX_PAYLOAD = 1024;
const RETRY_AFTER = 30_000; // ms before trying to reach the store again after a failure

/** What goes on the wire: the signal, the publisher's contract account (not verified) and when. */
export interface Envelope { v: 1; who: string; at: number; s: Signal }

const isInt = (v: unknown, lo: number, hi: number): v is number => typeof v === "number" && Number.isInteger(v) && v >= lo && v <= hi;
const isText = (v: unknown, max: number): v is string => typeof v === "string" && v.length > 0 && v.length <= max;

/** A signal from untrusted data, or null when it is malformed in any way. Pure; exported for tests. */
export function parseSignal(x: unknown): Signal | null {
  if (typeof x !== "object" || x === null) return null;
  const o = x as Record<string, unknown>;
  if (!isInt(o.bakery, 1, 2 ** 32) || !isInt(o.week, 0, 100_000)) return null;
  const bakery = o.bakery as number;
  const week = o.week as number;
  switch (o.kind) {
    case "here":
      return isText(o.who, 66) && isText(o.name, 40) ? { kind: "here", bakery, week, who: o.who.toLowerCase(), name: o.name } : null;
    case "out":
      return { kind: "out", bakery, week };
    default:
      return null;
  }
}

/** An envelope from a statement's data (an object, or JSON text), or null. Pure; exported for tests. */
export function parseEnvelope(data: unknown): Envelope | null {
  let x = data;
  try {
    if (typeof x === "string") {
      if (x.length > MAX_PAYLOAD) return null;
      x = JSON.parse(x);
    } else if (JSON.stringify(x, (_k, v: unknown) => (typeof v === "bigint" ? v.toString() : v)).length > MAX_PAYLOAD) return null;
  } catch { return null; }
  if (typeof x !== "object" || x === null) return null;
  const o = x as Record<string, unknown>;
  if (o.v !== 1 || typeof o.who !== "string" || o.who.length > 66 || !isInt(o.at, 0, 2 ** 40)) return null;
  const s = parseSignal(o.s);
  return s ? { v: 1, who: o.who, at: o.at, s } : null;
}

type Client = InstanceType<typeof import("@parity/product-sdk-statement-store").StatementStoreClient>;
interface Sub { listeners: Set<(s: Signal, at: number) => void>; handle: { unsubscribe(): void } | null; seen: Map<string, string> }

export class LiveChannel {
  private client: Client | null = null;
  private opening: Promise<Client | null> | null = null;
  private failedAt = 0;
  private ok = false;
  private closed = false;
  private subs = new Map<string, Sub>();

  /** `who` gives the connected account (lower-case H160) or null; it names the publisher's channel. */
  constructor(private who: () => string | null, private now: () => number = () => Math.floor(Date.now() / 1000)) {}

  /** Whether the store answered and is connected right now. */
  live(): boolean {
    if (this.ok && this.client) {
      try { this.ok = this.client.isConnected(); } catch { this.ok = false; }
    }
    return this.ok;
  }

  private open(): Promise<Client | null> {
    if (this.closed) return Promise.resolve(null);
    if (this.client && this.live()) return Promise.resolve(this.client);
    if (this.opening) return this.opening;
    if (this.failedAt && Date.now() - this.failedAt < RETRY_AFTER) return Promise.resolve(null);
    const p = (async (): Promise<Client | null> => {
      try {
        if (!(await insideHost())) return null;
        const { StatementStoreClient } = await import("@parity/product-sdk-statement-store");
        const client = new StatementStoreClient({ appName: LABEL, defaultTtlSeconds: LIVE_TTL });
        await timeout(client.connect({ mode: "host" }), 6000, undefined);
        if (!client.isConnected() || this.closed) { try { client.destroy(); } catch { /* gone */ } return null; }
        return client;
      } catch { return null; }
    })().then((c) => {
      this.opening = null;
      if (this.client && this.client !== c) { try { this.client.destroy(); } catch { /* gone */ } }
      this.client = c;
      this.ok = c !== null;
      if (!c) this.failedAt = Date.now();
      else {
        this.failedAt = 0;
        for (const [key, sub] of this.subs) this.attach(key, sub);
      }
      return c;
    });
    this.opening = p;
    return p;
  }

  /** Publishes the latest state of one kind of signal for this account. False when not live. */
  async publish(signal: Signal): Promise<boolean> {
    if (!parseSignal(signal)) return false;
    const me = this.who() ?? "guest";
    const env: Envelope = { v: 1, who: me, at: this.now(), s: signal };
    if (JSON.stringify(env).length > MAX_PAYLOAD) return false;
    const client = await this.open();
    if (!client) return false;
    try {
      const r = await timeout(
        client.publish(env as never, { topic2: topicOf(signal.bakery, signal.week), channel: `${signal.bakery}/${signal.week}/${me}/${signal.kind}`, ttlSeconds: LIVE_TTL }),
        8000, null,
      );
      const ok = !!r && (r as { ok?: unknown }).ok === true;
      if (!ok) this.live();
      return ok;
    } catch { return false; }
  }

  /** Delivers this week's porch signals (valid ones only, each new statement once) until the returned function is called. */
  subscribe(bakery: number, week: number, on: (s: Signal, at: number) => void): () => void {
    const key = `${bakery}/${week}`;
    let sub = this.subs.get(key);
    if (!sub) {
      sub = { listeners: new Set(), handle: null, seen: new Map() };
      this.subs.set(key, sub);
    }
    sub.listeners.add(on);
    if (this.client && this.ok) this.attach(key, sub);
    else void this.open().catch(() => null);
    return () => {
      const s = this.subs.get(key);
      if (!s) return;
      s.listeners.delete(on);
      if (s.listeners.size === 0) {
        try { s.handle?.unsubscribe(); } catch { /* gone */ }
        this.subs.delete(key);
      }
    };
  }

  private attach(key: string, sub: Sub) {
    if (sub.handle || !this.client) return;
    const [bakery, week] = key.split("/").map(Number);
    try {
      sub.handle = this.client.subscribe<unknown>((st) => this.heard(key, st.data), { topic2: topicOf(bakery, week) });
    } catch { sub.handle = null; }
  }

  private heard(key: string, data: unknown) {
    const sub = this.subs.get(key);
    if (!sub) return;
    const env = parseEnvelope(data);
    if (!env || `${env.s.bakery}/${env.s.week}` !== key) return;
    // The store may hand the same statement over again (on resubscribe): deliver each once.
    const k = `${env.who}/${env.s.kind}`;
    const raw = JSON.stringify(env);
    if (sub.seen.get(k) === raw) return;
    sub.seen.set(k, raw);
    for (const f of [...sub.listeners]) {
      try { f(env.s, env.at); } catch { /* a listener's problem stays there */ }
    }
  }

  /** Drops every subscription and the connection. */
  close() {
    this.closed = true;
    for (const s of this.subs.values()) { try { s.handle?.unsubscribe(); } catch { /* gone */ } }
    this.subs.clear();
    try { this.client?.destroy(); } catch { /* gone */ }
    this.client = null;
    this.ok = false;
  }
}
