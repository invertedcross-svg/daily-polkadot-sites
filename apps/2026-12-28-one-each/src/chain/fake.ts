// The contract, the live signals and their clock in memory, for tests and the demo. A product writes
// its contract's rules once as a `Rules` object, and prepare(), send() and read() behave as Paseo
// would: a call that would revert fails in prepare() with the same error name, and changes nothing.

import { sha256 } from "viem";
import { ChainError } from "./errors.ts";
import type { Call, Contract, ContractEvent, Files, Hex, Landed, Live, Prepared, SignalFrom, Step } from "./ports.ts";

/** What a rule can see and do while it runs. */
export interface Ctx {
  me: string;
  now: number;
  /** Takes CASH from the caller, or fails as `shortError`. */
  pull(amount: bigint, shortError: string): void;
  pay(to: string, amount: bigint): void;
  emit(name: string, args: Record<string, unknown>): void;
  /** Reverts with a Solidity error's name. */
  fail(name: string, ...args: unknown[]): never;
}

/** A contract's rules over a state `S` of plain data (Maps, Sets and bigints are fine). */
export interface Rules<S> {
  initial(): S;
  views: Record<string, (state: S, args: readonly unknown[], now: number) => unknown>;
  /** Each changes `state` in place. A failed call's changes are thrown away. */
  calls: Record<string, (state: S, args: readonly unknown[], ctx: Ctx) => void>;
}

interface World<S> { state: S; cash: Map<string, bigint> }

export class FakeContract<S> implements Contract {
  readonly kind = "demo" as const;
  /** Unix seconds. Only advance() moves it. */
  clock: number;
  /** Milliseconds between the steps of a send, so the demo can show them. */
  delay = 0;
  /** Makes the next send fail this way, for error states. */
  failNext: ChainError | null = null;
  private rules: Rules<S>;
  private world: World<S>;
  private who: string | null = null;
  private block = 1000;
  private asked = false;

  constructor(rules: Rules<S>, start: number) {
    this.rules = rules;
    this.clock = start;
    this.world = { state: rules.initial(), cash: new Map() };
  }

  // Seeding. Each returns `this`, so a scenario reads as one chain of steps.
  as(who: string | null) { this.who = who?.toLowerCase() ?? null; return this; }
  advance(seconds: number) { this.clock += seconds; return this; }
  fund(who: string, amount: bigint) { this.credit(this.world, who, amount); return this; }
  /** Applies a call now, as the current person. */
  run(call: Call) { this.apply(call); return this; }

  me() { return this.who; }
  now() { return this.clock; }
  async cash() { return this.who === null ? null : this.world.cash.get(this.who) ?? 0n; }

  /** A view's answer at once, for telling a story that depends on it. */
  peek<T>(fn: string, args: readonly unknown[] = []): T { return structuredClone(this.rules.views[fn]!(this.world.state, args, this.clock)) as T; }
  async read<T>(fn: string, args: readonly unknown[] = []): Promise<T> {
    const view = this.rules.views[fn];
    if (!view) throw new Error(`the fake has no view "${fn}"`);
    return structuredClone(view(this.world.state, args, this.clock)) as T;
  }

  async prepare(call: Call): Promise<Prepared> {
    const have = await this.cash();
    if (have === null) throw new ChainError({ code: "no-account" });
    const takes = call.takes ?? 0n;
    if (have < takes) throw new ChainError({ code: "cash-short", need: takes, have });
    this.attempt(call);
    return { call, takes, deposit: 0n, checked: true, token: null };
  }

  async send(prepared: Prepared, onStep: (step: Step) => void = () => undefined): Promise<Landed> {
    if (this.who === null) throw new ChainError({ code: "no-account" });
    const steps: Step[] = [...(this.asked ? [] : [{ at: "permission" } as const]), { at: "approval" }, { at: "sending" }];
    this.asked = true;
    for (const s of steps) {
      onStep(s);
      await this.pause();
      if (s.at === "approval" && this.failNext) { const e = this.failNext; this.failNext = null; throw e; }
    }
    const events = this.apply(prepared.call); // checked again, as the chain does when it lands
    const block = ++this.block;
    return { block, events, finalized: this.pause().then(() => ({ ok: true, block })) };
  }

  private pause(): Promise<void> { return this.delay > 0 ? new Promise((r) => setTimeout(r, this.delay)) : Promise.resolve(); }
  private credit(w: World<S>, who: string, amount: bigint) { const k = who.toLowerCase(); w.cash.set(k, (w.cash.get(k) ?? 0n) + amount); }

  /** Runs a call on a copy. The copy becomes the world only through apply(). */
  private attempt(call: Call): { world: World<S>; events: ContractEvent[] } {
    const rule = this.rules.calls[call.fn];
    if (!rule) throw new Error(`the fake has no call "${call.fn}"`);
    const me = this.who;
    if (me === null) throw new ChainError({ code: "no-account" });
    const world = structuredClone(this.world);
    const events: ContractEvent[] = [];
    const fail = (name: string, ...args: unknown[]): never => { throw new ChainError({ code: "reverted", name, args }); };
    rule(world.state, call.args, {
      me, now: this.clock, fail,
      pull: (amount, shortError) => {
        const have = world.cash.get(me) ?? 0n;
        if (have < amount) fail(shortError);
        world.cash.set(me, have - amount);
      },
      pay: (to, amount) => this.credit(world, to, amount),
      emit: (name, args) => { events.push({ name, args }); },
    });
    return { world, events };
  }

  private apply(call: Call): ContractEvent[] {
    const { world, events } = this.attempt(call);
    this.world = world;
    return events;
  }
}

/** Live signals in memory. Phones that share one hear each other. */
export class FakeLive<S> implements Live<S> {
  /** False acts as if the statement store cannot be reached. */
  works = true;
  /** Whose signals publish() sends. */
  from: SignalFrom = { who: "guest", at: 0 };
  private rooms = new Map<string, Set<(s: S, from: SignalFrom) => void>>();

  live() { return this.works; }
  async publish(room: string, signal: S): Promise<boolean> {
    if (!this.works) return false;
    for (const f of [...(this.rooms.get(room) ?? [])]) f(structuredClone(signal), { ...this.from });
    return true;
  }
  subscribe(room: string, on: (s: S, from: SignalFrom) => void): () => void {
    const set = this.rooms.get(room) ?? new Set();
    this.rooms.set(room, set.add(on));
    return () => { set.delete(on); };
  }
}

/** Files in memory, named by their real fingerprint. */
export class FakeFiles implements Files {
  private kept = new Map<Hex, Uint8Array>();
  async put(bytes: Uint8Array): Promise<Hex> { const id = sha256(bytes); this.kept.set(id, bytes.slice()); return id; }
  async get(digest: Hex): Promise<Uint8Array | null> { return this.kept.get(digest)?.slice() ?? null; }
}
