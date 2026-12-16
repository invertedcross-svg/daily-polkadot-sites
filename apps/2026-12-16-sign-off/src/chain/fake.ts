// The in-memory backend: the same rules as the contract (src/domain/job.ts), with a clock the
// demo can move. Used by the demo, the tests and the chat worker's tests.

import { apply, create, RuleError, type Job, type Person, type Step, type StepKind } from "../domain/job.ts";
import { keccak, fromHex } from "../domain/crypto.ts";
import { ChainError, ERROR_WORDS, type Backend, type Call, type Files, type Prepared, type SendStatus, type Stats } from "./types.ts";

export interface FakeOptions { now: number; people?: Record<string, Person>; balances?: Record<string, bigint> }

export class FakeChain implements Backend {
  readonly kind = "demo" as const;
  private jobs: Job[] = [];
  private steps: Step[][] = [];
  private stats = new Map<string, Stats>();
  private mine = new Map<string, number[]>();
  private clock: number;
  private height = 4_210_000;
  private who: string | null = null;
  readonly people: Record<string, Person>;
  readonly balances: Map<string, bigint>;
  /** Every payout, for the tests' conservation checks. */
  readonly paid: { to: string; amount: bigint; id: number }[] = [];
  private listeners = new Set<() => void>();

  constructor(o: FakeOptions) {
    this.clock = o.now;
    this.people = o.people ?? {};
    this.balances = new Map(Object.entries(o.balances ?? {}).map(([k, v]) => [k.toLowerCase(), v]));
  }

  /** Who is acting (the demo switches between Ana and Marco). */
  as(who: string | null) { this.who = who ? who.toLowerCase() : null; this.emit(); }
  me() { return this.who; }
  now() { return this.clock; }
  /** Moves time on; a block every 6 seconds. */
  advance(secs: number) { this.clock += secs; this.height += Math.floor(secs / 6); this.emit(); }
  setNow(t: number) { if (t > this.clock) this.advance(t - this.clock); }
  onChange(f: () => void) { this.listeners.add(f); return () => this.listeners.delete(f); }
  private emit() { for (const f of this.listeners) f(); }

  async block() { return this.height; }
  async nextId() { return this.jobs.length; }
  async getJob(id: number) { const j = this.jobs[id]; return j ? { ...j } : null; }
  async trail(id: number) { if (!this.jobs[id]) throw new ChainError(ERROR_WORDS.NotFound, "NotFound"); return this.steps[id].map((s) => ({ ...s })); }
  async jobsOf(who: string) { return [...(this.mine.get(who.toLowerCase()) ?? [])]; }
  async statsOf(who: string) { return { ...(this.stats.get(who.toLowerCase()) ?? { paidJobs: 0, refundedJobs: 0, paidTotal: 0n }) }; }
  async personOf(who: string): Promise<Person> { return this.people[who.toLowerCase()] ?? 0; }
  async balance() { return this.who ? this.balances.get(this.who) ?? 0n : null; }

  /** Runs a call now, as `who`, without the prepare/send ceremony (for the demo's script). */
  run(who: string, call: Call): number {
    const by = who.toLowerCase();
    const at = this.clock;
    const log = (id: number, lines: [StepKind, number][]) => { for (const [kind, detail] of lines) this.steps[id].push({ kind, detail, at, block: this.height }); };
    try {
      if (call.fn === "create") {
        const id = this.jobs.length;
        this.jobs.push(create(id, call.terms, by, at, this.people[by] ?? 255));
        this.steps.push([]);
        log(id, [[1, 0]]);
        this.push(by, id);
        this.height += 1;
        this.emit();
        return id;
      }
      const j = this.jobs[call.id];
      if (!j) throw new ChainError(ERROR_WORDS.NotFound, "NotFound");
      const action = toAction(call, this.people[by] ?? 255);
      if (call.fn === "lock") {
        const have = this.balances.get(by) ?? 0n;
        if (have < call.value) throw new ChainError("Your Sign Off account doesn't hold enough PAS for this.", "Funds");
      }
      const out = apply(j, by, action, at);
      if (call.fn === "lock") {
        this.balances.set(by, (this.balances.get(by) ?? 0n) - call.value);
        this.push(by, call.id);
      }
      this.jobs[call.id] = out.job;
      log(call.id, out.log);
      if (out.payout) {
        this.paid.push({ ...out.payout, id: call.id });
        this.balances.set(out.payout.to, (this.balances.get(out.payout.to) ?? 0n) + out.payout.amount);
      }
      this.tally(j, out.job);
      this.height += 1;
      this.emit();
      return call.id;
    } catch (e) {
      if (e instanceof RuleError) throw new ChainError(ERROR_WORDS[e.code] ?? "Paseo turned the request down.", e.code);
      throw e;
    }
  }

  private push(who: string, id: number) {
    const list = this.mine.get(who) ?? [];
    list.push(id);
    this.mine.set(who, list);
  }

  private tally(before: Job, after: Job) {
    const s = this.stats.get(after.freelancer) ?? { paidJobs: 0, refundedJobs: 0, paidTotal: 0n };
    if (before.phase !== "paid" && after.phase === "paid") { s.paidJobs += 1; s.paidTotal += after.amount; }
    if (before.phase !== "refunded" && after.phase === "refunded") s.refundedJobs += 1;
    this.stats.set(after.freelancer, s);
  }

  async prepare(call: Call): Promise<Prepared> {
    if (!this.who) throw new ChainError("Sign in to the Polkadot app to take part.", "NoAccount");
    // A dry run: apply to a copy and throw what the contract would.
    const snapshot = this.clone();
    snapshot.run(this.who, call);
    return { call, value: call.fn === "lock" ? call.value : 0n, deposit: call.fn === "create" ? 20_000_000n : 0n, token: null };
  }

  async send(p: Prepared, onStatus?: (s: SendStatus) => void) {
    if (!this.who) throw new ChainError("Sign in to the Polkadot app to take part.", "NoAccount");
    onStatus?.("signing");
    await new Promise((r) => setTimeout(r, 350));
    onStatus?.("in-block");
    this.run(this.who, p.call);
    onStatus?.("done");
    return { block: this.height };
  }

  private clone(): FakeChain {
    const c = new FakeChain({ now: this.clock, people: this.people });
    c.jobs = this.jobs.map((j) => ({ ...j }));
    c.steps = this.steps.map((s) => [...s]);
    c.mine = new Map([...this.mine].map(([k, v]) => [k, [...v]]));
    c.stats = new Map([...this.stats].map(([k, v]) => [k, { ...v }]));
    for (const [k, v] of this.balances) c.balances.set(k, v);
    c.height = this.height;
    return c;
  }

  /** Money still held by the contract, in planck (the tests check it adds up). */
  /** The phase of a job right now, without waiting (the demo's Skip ahead label). */
  phaseNow(id: number): Job["phase"] | null { return this.jobs[id]?.phase ?? null; }

  held(): bigint {
    let locked = 0n;
    for (const j of this.jobs) if (j.client) locked += j.amount;
    return locked - this.paid.reduce((n, p) => n + p.amount, 0n);
  }
}

function toAction(c: Call, person: Person) {
  switch (c.fn) {
    case "lock": return { kind: "lock" as const, inviteHash: keccak(fromHex(c.invite)), value: c.value, person, note: c.note };
    case "deliver": return { kind: "deliver" as const, previewCid: c.previewCid, filesCid: c.filesCid, keyHash: c.keyHash };
    case "collect": return { kind: "collect" as const, keyHashOfSecret: keccak(fromHex(c.secret)), secret: c.secret };
    case "flag": return { kind: "flag" as const, item: c.item };
    case "reshare": return { kind: "reshare" as const, filesCid: c.filesCid };
    case "cancel": case "askChanges": case "giveBack": case "signOff": case "reclaim": return { kind: c.fn };
    case "create": throw new Error("create is handled before");
  }
}

/** Content-addressed memory store: the CID is a hash of the bytes, as on Bulletin. */
export class MemoryFiles implements Files {
  readonly kind = "memory" as const;
  private map = new Map<string, Uint8Array>();
  async put(bytes: Uint8Array, onStatus?: (s: string) => void) {
    onStatus?.("Storing");
    const cid = "bafkdemo" + keccak(bytes).slice(2, 42);
    this.map.set(cid, bytes.slice());
    return cid;
  }
  async get(cid: string) {
    const b = this.map.get(cid);
    if (!b) throw new ChainError("Those files aren't stored any more.", "Gone");
    return b.slice();
  }
}
