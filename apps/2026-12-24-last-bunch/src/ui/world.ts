// What the screens draw from: one sale and the person's place in it, on Paseo or in the sample. It
// keeps the clock, reads the contract again when something moved, and holds no words.

import type { Failure } from "../chain/errors.ts";
import { toChainError } from "../chain/errors.ts";
import type { FakeContract, FakeLive } from "../chain/fake.ts";
import { cancelNotification, notify } from "../chain/host.ts";
import { hasNoShows, newestOf, readMine, readSale, roomOf, type Market, type Mine, type Signal } from "../chain/market.ts";
import type { Contract, KV, Live } from "../chain/ports.ts";
import { ONE, PEOPLE, REST, sample, type Stage } from "../demo/sample.ts";
import { openStage } from "../demo/scenario.ts";
import { formatCash } from "../domain/cash.ts";
import { running, type Sale } from "../domain/sale.ts";
import { usd, useZone } from "../domain/words.ts";
import { APP_URL } from "../site.ts";
import type { App } from "../state/app.ts";
import { createStore } from "../state/store.ts";
import { createTx, type Tx } from "../state/tx.ts";
import type { Follow } from "../worker/script.ts";

export interface Tell { price: string; at: number; note: number | null }

export interface Seen {
  /** null until the first read answers. */
  sale: Sale | null;
  me: string | null;
  mine: Mine | null;
  /** Stalls selling right now, newest first. null until read. */
  open: Sale[] | null;
  watching: number;
  /** Buyers on their way: when each will be there. */
  walks: ReadonlyMap<string, number>;
  /** People who once found nobody at this grower's stall. */
  noShows: number;
  tell: Tell | null;
  follows: boolean;
  trouble: Failure | null;
}
const NOTHING: Seen = { sale: null, me: null, mine: null, open: null, watching: 0, walks: new Map(), noShows: 0, tell: null, follows: false, trouble: null };

const READ_MS = 6000;
const HERE_FOR = 180;

export class World {
  readonly state = createStore<Seen>(NOTHING);
  /** The write in progress. */
  readonly tx: Tx;
  /** Which stage of the sample this is, or null for the person's own data. */
  readonly stage: Stage | null;
  /** True while the sample plays its last minutes by itself. */
  playing = false;
  private demo: { contract: FakeContract<Market>; live: FakeLive<Signal>; stop: () => void } | null = null;
  private app: App;
  private id: number | null = null;
  private here = new Map<string, number>();
  private walks = new Map<string, number>();
  private leave: () => void = () => undefined;
  private round = 0;
  private ticks = new Set<() => void>();

  constructor(app: App, stage: Stage | null) {
    this.app = app;
    this.stage = stage;
    if (stage) {
      useZone("America/Los_Angeles");
      const d = openStage(sample, stage, 160);
      this.demo = { contract: d.contract, live: d.live, stop: () => undefined };
      // The stage's signals start once the screen that hears them is up.
      this.demo.stop = d.playLive();
    } else useZone(undefined);
    this.tx = createTx(() => (this.demo ? Promise.resolve(this.demo.contract as Contract) : app.signer()), () => { void this.moved(); });
    if (!stage) app.state.subscribe(() => { if (this.address() !== this.state.get().me) void this.read(); });
    setInterval(() => { if (this.demo && !this.playing) this.demo.contract.advance(1); for (const f of this.ticks) f(); }, 1000);
    setInterval(() => { if (!document.hidden && !this.demo) void this.read(); }, READ_MS);
    setInterval(() => { this.count(); if (this.id !== null && !document.hidden) void this.live().publish(roomOf(this.id), { kind: "here" }); }, 60_000);
    document.addEventListener("visibilitychange", () => { if (!document.hidden) void this.read(); });
  }

  get demoContract(): Contract | null { return this.demo?.contract ?? null; }
  onTick(f: () => void): void { this.ticks.add(f); }
  now(): number { return this.demo ? this.demo.contract.now() : this.chainNow; }
  get inApp(): boolean { return this.app.state.get().place === "app"; }
  private chainNow = Math.floor(Date.now() / 1000);
  private live(): Live<Signal> { return this.demo?.live ?? this.app.live; }
  private address(): string | null { const a = this.app.state.get().account; return a.status === "ready" ? a.h160.toLowerCase() : null; }

  private async contract(): Promise<Contract> {
    if (this.demo) return this.demo.contract;
    // Asking for the account opens the app's own prompt, so reading never waits for it.
    if (this.inApp) void this.app.signer().catch(() => undefined);
    const c = await this.app.reader();
    const tick = () => { this.chainNow = c.now(); };
    tick();
    if (!this.ticking) { this.ticking = true; this.onTick(tick); }
    return c;
  }
  private ticking = false;

  /** Shows one sale, or none (the list of stalls). */
  async visit(id: number | null): Promise<void> {
    if (this.id !== id) {
      this.leave();
      this.id = id;
      this.here.clear();
      this.walks.clear();
      this.state.set({ sale: null, watching: 0, walks: new Map(), tell: null, follows: false, trouble: null });
      if (id !== null) {
        const live = this.live(), room = roomOf(id);
        this.leave = live.subscribe(room, (s, from) => {
          if (from.who.toLowerCase() === this.state.get().me) return;
          if (s.kind === "moved") { void this.read(); return; }
          const at = Math.min(from.at, this.now() + 60);
          if (s.kind === "here") this.here.set(from.who.toLowerCase(), at);
          else this.walks.set(from.who.toLowerCase(), at + s.minutes * 60);
          this.count();
        });
        if (!this.demo) void live.publish(room, { kind: "here" });
      } else this.leave = () => undefined;
    }
    await this.read();
  }

  private count(): void {
    const now = this.now();
    this.state.set({ watching: [...this.here.values()].filter((at) => now - at < HERE_FOR).length, walks: new Map(this.walks) });
  }

  /** Reads again. A slow answer never overwrites a newer one. */
  async read(): Promise<void> {
    const mine = ++this.round;
    try {
      const c = await this.contract();
      const me = c.me();
      if (this.id !== null) {
        const s = await readSale(c, this.id);
        const [noShows, kept] = await Promise.all([s.grower === me ? hasNoShows(c, s.grower) : 0, this.kept(s)]);
        if (mine !== this.round) return;
        this.state.set({ sale: s, me, noShows, trouble: null, ...kept });
      } else {
        const [all, m] = await Promise.all([this.openNow(c), readMine(c)]);
        if (mine !== this.round) return;
        this.state.set({ open: all, mine: m, me, trouble: null });
      }
    } catch (e) {
      if (mine === this.round) this.state.set({ trouble: toChainError(e).failure });
    }
  }

  private async openNow(c: Contract): Promise<Sale[]> {
    const n = Number(await c.read<bigint>("saleCount"));
    const ids = Array.from({ length: Math.min(12, n) }, (_, i) => n - i);
    const all = await Promise.all(ids.map((id) => readSale(c, id)));
    return all.filter((s) => running(s, c.now()));
  }

  /** The newest sale at a stall, for the link on its sign. */
  async newest(grower: string): Promise<number> { return newestOf(await this.contract(), grower); }
  /** The grower's last sale, to open the same again. */
  async last(): Promise<Sale | null> { return (await readMine(await this.contract())).opened[0] ?? null; }

  private async moved(): Promise<void> {
    await this.read();
    if (this.id !== null) void this.live().publish(roomOf(this.id), { kind: "moved" });
  }

  /** The person's name in the app, or in the sample. */
  async name(): Promise<string> {
    if (this.demo) return Object.entries(PEOPLE).find(([, a]) => a === this.demo?.contract.me())?.[0].replace(/^./, (c) => c.toUpperCase()) ?? "";
    const used = await (await this.app.kv).get<unknown>("name");
    if (typeof used === "string" && used) return used;
    return ((await this.app.username()) ?? "").split(/[.\s]/)[0].slice(0, 24);
  }

  /** The chat uses the same first name for a yes said there. */
  async keepName(name: string): Promise<void> { await (await this.kv()).set("name", name); }

  async walk(minutes: number): Promise<boolean> {
    const { me } = this.state.get();
    if (this.id === null || !me) return false;
    this.walks.set(me, this.now() + minutes * 60);
    this.count();
    if (this.demo) this.demo.live.from = { who: me, at: this.now() };
    return this.live().publish(roomOf(this.id), { kind: "walk", minutes });
  }

  // ---------------------------------------------------------------- what this phone remembers

  private memory: Map<string, unknown> = new Map(); // the sample forgets when it closes
  private async kv(): Promise<Pick<KV, "get" | "set">> {
    if (!this.demo) return this.app.kv;
    return { get: async <T>(k: string) => (this.memory.get(k) as T) ?? null, set: async (k, v) => { this.memory.set(k, v); } };
  }
  private async kept(s: Sale): Promise<Pick<Seen, "tell" | "follows">> {
    const kv = await this.kv();
    const [tells, follow] = await Promise.all([kv.get<Record<string, Tell>>("tells"), kv.get<Follow[]>("follow")]);
    return { tell: tells?.[s.id] ?? null, follows: (follow ?? []).some((f) => f.grower === s.grower) };
  }

  /** A note on this phone at the exact minute the price gets there. False when the phone refused. */
  async tellAt(s: Sale, price: bigint, at: number): Promise<boolean> {
    const kv = await this.kv();
    const tells = (await kv.get<Record<string, Tell>>("tells")) ?? {};
    const old = tells[s.id];
    const note = this.demo ? null : await notify(`Last Bunch: ${s.stall} is at ${usd(price)} now, if any are left.`, `${APP_URL}#sale=${s.id}`, at);
    if (!this.demo && note === null) return false;
    if (old?.note) await cancelNotification(old.note);
    await kv.set("tells", { ...tells, [s.id]: { price: formatCash(price), at, note } });
    await this.read();
    return true;
  }
  async forget(s: Sale): Promise<void> {
    const kv = await this.kv();
    const tells = { ...((await kv.get<Record<string, Tell>>("tells")) ?? {}) };
    const old = tells[s.id];
    delete tells[s.id];
    if (old?.note) await cancelNotification(old.note);
    await kv.set("tells", tells);
    await this.read();
  }
  /** The chat worker reads this list and says when one of these stalls opens again. */
  async follow(s: Sale, on: boolean): Promise<void> {
    const kv = await this.kv();
    const rest = ((await kv.get<Follow[]>("follow")) ?? []).filter((f) => f.grower !== s.grower);
    await kv.set("follow", on ? [...rest, { grower: s.grower, stall: s.stall, after: s.id }] : rest);
    await this.read();
  }

  // ---------------------------------------------------------------- the sample

  /** The next four yeses, as fast as they can be followed. Each one is a real call on the sample's contract. */
  async play(each: number): Promise<void> {
    const c = this.demo?.contract;
    const me = c?.me();
    if (!c || !me || this.playing) return;
    this.playing = true;
    for (const r of REST) {
      // Whoever looked at the sample for a while before skipping is past some of these times.
      const at = Math.max(c.clock, ONE + r.min * 60 + r.sec);
      if ((await c.read<bigint>("placeOf", [1n, r.by])) !== 0n) continue;
      const falls = Math.floor((at - ONE) / 180) > Math.floor((c.clock - ONE) / 180);
      c.clock = at;
      c.as(r.by).run(r.call).as(me);
      await this.read();
      await new Promise((done) => setTimeout(done, falls ? each : each * 0.6));
    }
    this.playing = false;
    await this.read();
  }
  /** Hands the sample over to the other person at the stall. */
  async swap(): Promise<void> {
    const c = this.demo?.contract;
    if (!c) return;
    c.as(c.me() === PEOPLE.wren ? PEOPLE.nora : PEOPLE.wren);
    this.tx.reset();
    await this.read();
  }
}
