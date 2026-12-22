// Live signals between phones that are open now, over the People chain's statement store.
// Best effort: outside the app, or when the store does not answer, live() is false, publish()
// resolves false and subscribe() delivers nothing. The contract stays the only authority.
//
// The store keeps one statement per account per channel, and a new one replaces the old. So each
// account has one channel per room and kind, and always publishes its latest state.
//
// The host signs statements with an allowance key, not with the person's contract account. The
// account in the envelope is therefore a claim. Check anything that matters against the contract.

import { LABEL } from "../site.ts";
import { insideHost, timeout } from "./host.ts";
import type { Live, SignalFrom } from "./ports.ts";

/** How long a statement lives, in seconds. */
export const LIVE_TTL = 4 * 3600;
/** Longer payloads (as JSON) are never sent, and ignored when received. */
export const MAX_PAYLOAD = 512; // the SDK's limit for one statement (recipe/ref/known-facts.md)
const RETRY_MS = 30_000;

export const topicOf = (room: string) => `${LABEL}/v1/live/${room}`;

/** What a product says about its own signals. */
export interface SignalCodec<S> {
  /** A signal from untrusted data, or null when anything about it is wrong. */
  parse(x: unknown): S | null;
  /** The channel it belongs to: a new signal replaces the sender's last one of the same kind. */
  kind(signal: S): string;
}

interface Envelope<S> { v: 1; who: string; at: number; s: S }

export function parseEnvelope<S>(data: unknown, codec: SignalCodec<S>): Envelope<S> | null {
  try {
    const text = typeof data === "string" ? data : JSON.stringify(data);
    if (!text || text.length > MAX_PAYLOAD) return null;
    const o = JSON.parse(text) as Record<string, unknown> | null;
    if (typeof o !== "object" || o === null || o.v !== 1) return null;
    if (typeof o.who !== "string" || o.who.length > 66) return null;
    if (typeof o.at !== "number" || !Number.isInteger(o.at) || o.at < 0 || o.at > 2 ** 40) return null;
    const s = codec.parse(o.s);
    return s === null ? null : { v: 1, who: o.who, at: o.at, s };
  } catch { return null; }
}

/** The part of the SDK's client this file uses. */
export interface StatementClient {
  isConnected(): boolean;
  publish(data: unknown, options: { topic2: string; channel: string; ttlSeconds: number }): Promise<{ ok: boolean }>;
  subscribe(on: (statement: { data: unknown }) => void, options: { topic2: string }): { unsubscribe(): void };
  destroy(): void;
}

async function openClient(): Promise<StatementClient | null> {
  if (!(await insideHost())) return null;
  const { StatementStoreClient } = await import("@parity/product-sdk-statement-store");
  const client = new StatementStoreClient({ appName: LABEL, defaultTtlSeconds: LIVE_TTL });
  await timeout(client.connect({ mode: "host" }), 6000, undefined);
  if (client.isConnected()) return client;
  client.destroy();
  return null;
}

interface Sub<S> { listeners: Set<(s: S, from: SignalFrom) => void>; handle: { unsubscribe(): void } | null; seen: Map<string, string> }

export class LiveChannel<S> implements Live<S> {
  private client: StatementClient | null = null;
  private opening: Promise<StatementClient | null> | null = null;
  private failedAt = 0;
  private closed = false;
  private subs = new Map<string, Sub<S>>();
  private codec: SignalCodec<S>;
  private who: () => string | null;
  private connect: () => Promise<StatementClient | null>;

  /** `who` gives the connected account, which names the sender's channel. */
  constructor(codec: SignalCodec<S>, who: () => string | null, connect: () => Promise<StatementClient | null> = openClient) {
    this.codec = codec;
    this.who = who;
    this.connect = connect;
  }

  live(): boolean {
    try { return this.client?.isConnected() ?? false; } catch { return false; }
  }

  private open(): Promise<StatementClient | null> {
    if (this.closed) return Promise.resolve(null);
    if (this.live()) return Promise.resolve(this.client);
    if (this.opening) return this.opening;
    if (this.failedAt && Date.now() - this.failedAt < RETRY_MS) return Promise.resolve(null);
    this.opening = this.connect().catch(() => null).then((c) => {
      this.opening = null;
      this.drop();
      if (this.closed) { c?.destroy(); return null; }
      this.client = c;
      this.failedAt = c ? 0 : Date.now();
      if (c) for (const [room, sub] of this.subs) this.attach(room, sub);
      return c;
    });
    return this.opening;
  }

  async publish(room: string, signal: S): Promise<boolean> {
    const who = this.who() ?? "guest";
    const envelope: Envelope<S> = { v: 1, who, at: Math.floor(Date.now() / 1000), s: signal };
    if (!parseEnvelope(envelope, this.codec)) return false;
    const client = await this.open();
    if (!client) return false;
    const r = await timeout(client.publish(envelope, { topic2: topicOf(room), channel: `${room}/${who}/${this.codec.kind(signal)}`, ttlSeconds: LIVE_TTL }), 8000, null);
    return r?.ok === true;
  }

  subscribe(room: string, on: (signal: S, from: SignalFrom) => void): () => void {
    let sub = this.subs.get(room);
    if (!sub) { sub = { listeners: new Set(), handle: null, seen: new Map() }; this.subs.set(room, sub); }
    const mine = sub;
    mine.listeners.add(on);
    if (this.live()) this.attach(room, mine); else void this.open();
    return () => {
      mine.listeners.delete(on);
      if (mine.listeners.size > 0 || this.subs.get(room) !== mine) return;
      try { mine.handle?.unsubscribe(); } catch { /* gone */ }
      this.subs.delete(room);
    };
  }

  private attach(room: string, sub: Sub<S>) {
    if (sub.handle || !this.client) return;
    try { sub.handle = this.client.subscribe((st) => this.heard(sub, st.data), { topic2: topicOf(room) }); } catch { sub.handle = null; }
  }

  private heard(sub: Sub<S>, data: unknown) {
    const e = parseEnvelope(data, this.codec);
    if (!e) return;
    // The store hands old statements over again after a reconnect: deliver each once.
    const key = `${e.who}/${this.codec.kind(e.s)}`;
    const raw = JSON.stringify(e);
    if (sub.seen.get(key) === raw) return;
    sub.seen.set(key, raw);
    for (const f of [...sub.listeners]) { try { f(e.s, { who: e.who, at: e.at }); } catch { /* a listener's problem stays there */ } }
  }

  /** Drops a dead connection. Its subscriptions attach again to the next one. */
  private drop() {
    for (const s of this.subs.values()) { try { s.handle?.unsubscribe(); } catch { /* gone */ } s.handle = null; }
    try { this.client?.destroy(); } catch { /* gone */ }
    this.client = null;
  }

  close() { this.closed = true; this.drop(); this.subs.clear(); }
}
