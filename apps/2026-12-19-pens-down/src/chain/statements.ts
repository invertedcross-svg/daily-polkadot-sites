// Live signals between phones on the People chain's statement store: "round 3 is open, pens down
// at 21:40", "Sofa So Good handed in", "The Mitochondria are on question 7", "a phone was away
// 40 s". Never authoritative: the contract is, and the screens poll it whatever happens here.
//
// One topic per quiz (`pens-down/v1/live/<quiz>`). The store keeps one statement per account per
// channel and a new one replaces the old, so each account publishes on one channel per kind of
// signal (`<quiz>/<account>/<kind>`) and always publishes its latest state: a team's "writing"
// doesn't wipe its "handed in", and a newer "writing" replaces the older one.
//
// Everything here is best effort. Outside the Polkadot app, or when the store doesn't answer in
// time, live() is false, publish resolves false and subscribe delivers nothing; nothing throws.
// Adapted from Room Draw's and Fair Shake's use of StatementStoreClient (0.7.15).

import { LABEL, insideHost, timeout } from "./host.ts";
import type { Signal } from "./types.ts";

export const topicOf = (quiz: number) => `pens-down/v1/live/${quiz}`;
/** A statement lives this long (a quiz night, with room to spare). */
export const LIVE_TTL = 4 * 3600;
/** Payloads longer than this (as JSON) are ignored, and never published. */
export const MAX_PAYLOAD = 1024;
const RETRY_AFTER = 30_000; // ms before trying to reach the store again after a failure

/** What goes on the wire: the signal, the publisher's contract account (not verified) and when. */
export interface Envelope { v: 1; who: string; at: number; s: Signal }

const isInt = (v: unknown, lo: number, hi: number): v is number => typeof v === "number" && Number.isInteger(v) && v >= lo && v <= hi;
const isTeam = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.length <= 64;

/** A signal from untrusted data, or null when it is malformed in any way. Pure; exported for tests. */
export function parseSignal(x: unknown): Signal | null {
  if (typeof x !== "object" || x === null) return null;
  const o = x as Record<string, unknown>;
  if (!isInt(o.quiz, 1, 2 ** 32) || !isInt(o.round, 0, 255)) return null;
  const quiz = o.quiz as number;
  const round = o.round as number;
  switch (o.kind) {
    case "round":
      if (o.closesAt !== null && !isInt(o.closesAt, 0, 2 ** 40)) return null;
      return { kind: "round", quiz, round, closesAt: o.closesAt as number | null };
    case "handed-in":
      return isTeam(o.team) ? { kind: "handed-in", quiz, round, team: o.team } : null;
    case "writing":
      return isTeam(o.team) && isInt(o.filled, 0, 255) ? { kind: "writing", quiz, round, team: o.team, filled: o.filled } : null;
    case "away":
      return isTeam(o.team) && isInt(o.seconds, 0, 86_400) ? { kind: "away", quiz, round, team: o.team, seconds: o.seconds } : null;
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
interface Sub { listeners: Set<(s: Signal) => void>; handle: { unsubscribe(): void } | null; seen: Map<string, string> }

export class LiveChannel {
  private client: Client | null = null;
  private opening: Promise<Client | null> | null = null;
  private failedAt = 0;
  private ok = false;
  private closed = false;
  private subs = new Map<number, Sub>();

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
        for (const [quiz, sub] of this.subs) this.attach(quiz, sub);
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
        client.publish(env as never, { topic2: topicOf(signal.quiz), channel: `${signal.quiz}/${me}/${signal.kind}`, ttlSeconds: LIVE_TTL }),
        8000, null,
      );
      const ok = !!r && (r as { ok?: unknown }).ok === true;
      if (!ok) this.live();
      return ok;
    } catch { return false; }
  }

  /** Delivers this quiz's signals (valid ones only, each new statement once) until the returned function is called. */
  subscribe(quiz: number, on: (s: Signal) => void): () => void {
    let sub = this.subs.get(quiz);
    if (!sub) {
      sub = { listeners: new Set(), handle: null, seen: new Map() };
      this.subs.set(quiz, sub);
    }
    sub.listeners.add(on);
    if (this.client && this.ok) this.attach(quiz, sub);
    else void this.open().catch(() => null);
    return () => {
      const s = this.subs.get(quiz);
      if (!s) return;
      s.listeners.delete(on);
      if (s.listeners.size === 0) {
        try { s.handle?.unsubscribe(); } catch { /* gone */ }
        this.subs.delete(quiz);
      }
    };
  }

  private attach(quiz: number, sub: Sub) {
    if (sub.handle || !this.client) return;
    try {
      sub.handle = this.client.subscribe<unknown>((st) => this.heard(quiz, st.data), { topic2: topicOf(quiz) });
    } catch { sub.handle = null; }
  }

  private heard(quiz: number, data: unknown) {
    const sub = this.subs.get(quiz);
    if (!sub) return;
    const env = parseEnvelope(data);
    if (!env || env.s.quiz !== quiz) return;
    // The store may hand the same statement over again (on resubscribe): deliver each once.
    const key = `${env.who}/${env.s.kind}`;
    const raw = JSON.stringify(env);
    if (sub.seen.get(key) === raw) return;
    sub.seen.set(key, raw);
    for (const f of [...sub.listeners]) {
      try { f(env.s); } catch { /* a listener's problem stays there */ }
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
