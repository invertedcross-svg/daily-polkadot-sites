// What the screens see: a page, the calls on it, and who is there now. It reads the contract, or the
// sample on the fake one, and tells the screens when something changed.

import { toChainError, type Failure } from "../chain/errors.ts";
import { cancelNotification, notify, openRoom, secretFor } from "../chain/host.ts";
import { asksBy, asksOf, FREE_FOR, pagesOf, readAsks, readPage, roomOfAsk, roomOfPage, type AskSeen, type Desk, type PageSeen, type Signal } from "../chain/minute.ts";
import type { Call, Contract, Live } from "../chain/ports.ts";
import { nameOf, NOTES, PEOPLE, sample, secretOf, type Name, type Stage } from "../demo/sample.ts";
import { openStage, type Demo } from "../demo/scenario.ts";
import { leftBehind } from "../domain/meter.ts";
import { keysFrom, unpackNote, unseal, type Keys, type Note } from "../domain/seal.ts";
import { trouble } from "../domain/words.ts";
import type { App } from "../state/app.ts";
import { createStore } from "../state/store.ts";
import type { Tx } from "../state/tx.ts";
import { still } from "./h.ts";

export interface Seen {
  page: PageSeen | null;
  /** The page's newest calls, or the one being looked at. */
  asks: AskSeen[];
  /** Until when someone on the page says they can answer. 0 for nobody. */
  free: number;
  /** When the other side of this call was last heard, and 0 for never. */
  here: number;
  trouble: Failure | null;
  /** The send under way: which control started it, and what it waits for. */
  doing: { key: string; say: string } | null;
  /** What the last send failed on. */
  failed: { key: string; text: string } | null;
}
export type Target = { page: number } | { call: number } | null;

const POLL_MS = 5_000, HERE_MS = 20_000;
const same = (a: Target, b: Target) => JSON.stringify(a) === JSON.stringify(b);
const NONE: Seen = { page: null, asks: [], free: 0, here: 0, trouble: null, doing: null, failed: null };

export class World {
  readonly state = createStore<Seen>(NONE);
  readonly stage: Stage | null;
  readonly tx: Tx;
  readonly live: Live<Signal>;
  readonly notes = new Map<number, Note>();
  private names: Record<string, string> = {};
  private app: App;
  readonly demo: Demo<Desk, Signal> | null = null;
  private real: Contract | null = null;
  private target: Target = null;
  private leave: () => void = () => undefined;
  private round = 0;
  private ticks = new Set<() => void>();
  private secret: Keys | null = null;

  constructor(app: App, stage: Stage | null) {
    this.app = app;
    this.stage = stage;
    if (stage) {
      this.demo = openStage(sample, stage, 150);
      setInterval(() => this.flow(), 250);
    } else {
      setInterval(() => { if (!document.hidden && this.target) void this.read(); }, POLL_MS);
      setInterval(() => this.hello(), HERE_MS);
      document.addEventListener("visibilitychange", () => { if (!document.hidden) { void this.read(); this.hello(); } });
      app.state.subscribe(() => { if (this.me() !== null) void this.read(); });
      void app.kv.then((kv) => kv.get<unknown>("names")).then((n) => { if (typeof n === "object" && n !== null) Object.assign(this.names, n); }).catch(() => undefined);
    }
    this.tx = this.demo?.tx ?? app.tx;
    this.live = this.demo?.live ?? app.live;
    setInterval(() => { for (const f of this.ticks) f(); }, 1000);
    this.tx.state.subscribe((t) => {
      const { doing } = this.state.get();
      const say = { checking: "Checking", review: "Checking", permission: "Let the app send it", approval: "Approve it in the app", sending: "On its way" }[t.phase as "sending"];
      if (doing && say && doing.say !== say) this.state.set({ doing: { ...doing, say } });
    });
  }

  /**
   * The sample's clock. Time stands almost still, except on a running call: there a minute passes in
   * a second, so the lines move. With reduced motion it keeps ordinary time.
   */
  private quarter = 0;
  private flow(): void {
    const c = this.demo!.contract, a = c.peek().asks.filter((x) => x.state === "running").at(-1);
    const fast = !still() && a !== undefined && this.target !== null && c.clock < a.until;
    if (fast) { c.advance(Math.min(15, a.until - c.clock)); for (const f of this.ticks) f(); return; }
    if (++this.quarter % 4 === 0) c.advance(1);
  }

  onTick(f: () => void): void { this.ticks.add(f); }

  /** The contract to read from. It never prompts. */
  async contract(): Promise<Contract> {
    if (this.demo) return this.demo.contract;
    const c = await this.app.reader();
    // Until the app hands the account over, look as the account this page last used.
    if (c.me() === null) {
      const saved = await (await this.app.kv).get<{ h160?: unknown }>("account").catch(() => null);
      if (typeof saved?.h160 === "string" && /^0x[0-9a-f]{40}$/.test(saved.h160)) c.watching = saved.h160;
    }
    return (this.real = c);
  }
  /** Asks the app for the account. It may prompt, so call it from a tap. */
  async signIn(): Promise<Contract> { return this.demo ? this.demo.contract : this.app.signer(); }
  /** Whether the app has handed the account over. me() can also be the account this page last used. */
  private signed(): boolean { return this.demo ? this.me() !== null : this.app.state.get().account.status === "ready"; }
  /** Before a form is filled in: whether this person can send it at all. Says what is missing beside the button. */
  async enter(key: string): Promise<boolean> {
    if (this.signed()) return true;
    this.state.set({ doing: { key, say: "Say yes in the app" }, failed: null });
    try { await this.signIn(); this.state.set({ doing: null }); return true; }
    catch (e) { this.state.set({ doing: null, failed: { key, text: trouble(toChainError(e).failure) } }); return false; }
  }
  private any(): Contract | null { return this.demo?.contract ?? this.real; }
  me(): string | null { return this.any()?.me() ?? null; }
  now(): number { return this.any()?.now() ?? Math.floor(Date.now() / 1000); }
  get sample(): boolean { return this.demo !== null; }

  /** This person's keys. In the sample each phone has its own. */
  async keys(): Promise<Keys> {
    if (this.demo) return keysFrom(secretOf(this.me()!));
    return (this.secret ??= keysFrom(await secretFor(await this.app.kv, "notes")));
  }

  // ---------------------------------------------------------------- reading

  async visit(target: Target): Promise<void> {
    if (!same(target, this.target)) {
      this.leave();
      this.target = target;
      this.state.set({ ...NONE });
      const room = target === null ? null : "page" in target ? roomOfPage(target.page) : roomOfAsk(target.call);
      const stops = room === null ? [] : [this.live.subscribe(room, (s, from) => this.hear(s, from.who.toLowerCase(), from.at))];
      if (this.demo && target) stops.push(this.demo.playLive());
      this.leave = () => { for (const f of stops) f(); };
    }
    await this.read();
  }
  /** What came before the first read waits for it: who may say "free now" is on the page. */
  private early: (() => void)[] = [];
  private hear(s: Signal, who: string, at: number): void {
    const { page } = this.state.get();
    if (!page) { this.early.push(() => this.hear(s, who, at)); return; }
    if (s.kind === "moved") { void this.read(); return; }
    // Anyone can claim an account here, so a false "free now" is possible. It moves no money.
    if (s.kind === "free" && page.people.some((p) => p.who === who)) this.state.set({ free: s.till });
    if (s.kind === "here" && who !== this.me()) this.state.set({ here: Math.max(at, this.demo ? this.now() : at) });
  }

  async read(): Promise<void> {
    const { target } = this, mine = ++this.round;
    if (!target) return;
    try {
      const c = await this.contract();
      const [page, asks] = "page" in target
        ? await Promise.all([readPage(c, target.page), asksOf(c, target.page)])
        : await readAsks(c, [target.call]).then(async (list) => [await readPage(c, list[0]!.page), list] as const);
      if (page.people.some((p) => p.who === c.me())) await this.open(asks);
      if (mine !== this.round) return;
      const was = this.state.get();
      this.state.set({ page, asks: [...asks], trouble: null });
      for (const f of this.early.splice(0)) f();
      if (was.page === null) this.hello();
    } catch (e) {
      if (mine === this.round) this.state.set({ trouble: toChainError(e).failure });
    }
  }
  /** Reads the callers' notes, and keeps their names for when the note is gone. */
  private async open(asks: readonly AskSeen[]): Promise<void> {
    const fresh = asks.filter((a) => a.sealed !== "0x" && !this.notes.has(a.id));
    if (fresh.length === 0) return;
    const { secret } = await this.keys();
    for (const a of fresh) {
      const note = unpackNote(unseal(a.sealed, secret));
      if (note) { this.notes.set(a.id, note); this.names[a.id] = note.name; }
    }
    if (!this.demo) await (await this.app.kv).set("names", Object.fromEntries(Object.entries(this.names).slice(-200))).catch(() => undefined);
  }

  /** The caller's name, for the seller. */
  caller(a: AskSeen): string {
    if (this.demo) return nameOf(a.caller) || "Someone";
    return this.notes.get(a.id)?.name || this.names[a.id] || "Someone";
  }
  /** The seller's name, for the caller: whoever answered, or the page's. */
  static seller(p: PageSeen, who: string | null = null): string {
    const one = who ?? (p.people.length === 1 ? p.owner : null);
    return p.people.find((x) => x.who === one)?.name || p.terms.name;
  }

  // ---------------------------------------------------------------- sending

  /**
   * One tap, one send, with no second question: starting, keeping on, stopping, answering. What it
   * waits for shows on the control that started it. True once it is in a block.
   */
  async send(key: string, make: (c: Contract) => Call | Promise<Call>): Promise<boolean> {
    if (this.state.get().doing) return false;
    this.state.set({ doing: { key, say: this.signed() ? "Checking" : "Say yes in the app" }, failed: null });
    try {
      this.tx.reset();
      // The account comes first, before the call is even made.
      const c = await this.signIn();
      await this.tx.check(await make(c));
      await this.tx.confirm();
    } catch (e) {
      this.state.set({ doing: null, failed: { key, text: trouble(toChainError(e).failure) } });
      return false;
    }
    const t = this.tx.state.get();
    if (t.phase === "failed") {
      await this.read(); // what it failed on may already be true
      this.state.set({ doing: null, failed: { key, text: trouble(t.failure, t.sent) } });
      return false;
    }
    await this.moved();
    this.state.set({ doing: null });
    return true;
  }
  forget(): void { if (this.state.get().failed) this.state.set({ failed: null }); }

  /** After a call of ours is in a block: read it back, and tell the other phones to. */
  async moved(): Promise<void> {
    await this.read();
    const { page, asks } = this.state.get();
    if (page) void this.live.publish(roomOfPage(page.id), { kind: "moved" });
    if (asks.length === 1) void this.live.publish(roomOfAsk(asks[0]!.id), { kind: "moved" });
  }
  /** Says "I'm here" to the other side while the clock runs. */
  private hello(): void {
    const { asks } = this.state.get(), a = asks[0];
    if (this.demo || document.hidden || !this.target || !("call" in this.target) || a?.state !== "running" || this.me() === null) return;
    void this.live.publish(roomOfAsk(a.id), { kind: "here" });
  }
  /** "Free now" for an hour, or not any more. */
  async sayFree(on: boolean): Promise<void> {
    const { page } = this.state.get();
    if (!page) return;
    const till = on ? this.now() + FREE_FOR : 0;
    if (this.demo) this.demo.live.from = { who: this.me() ?? "", at: this.now() }; else if (!(await this.enter("free"))) return;
    this.state.set({ free: till });
    if (!(await this.live.publish(roomOfPage(page.id), { kind: "free", till })) && !this.demo) this.state.set({ free: 0, failed: { key: "free", text: "Callers can’t see that right now. They can still ask." } });
  }

  /** A notification a minute before the clock stands still, for a caller whose phone is away. */
  private reminder: Promise<number | null> = Promise.resolve(null);
  remind(until: number | null): void {
    if (this.demo) return;
    const old = this.reminder;
    this.reminder = old.then((id) => { if (id !== null) void cancelNotification(id); return until === null ? null : notify("By the Minute: still talking? The clock is about to pause.", undefined, until - 60); }).catch(() => null);
  }
  /** Opens the product's room in Chats. False when it can only be found by hand. */
  async chat(): Promise<boolean> {
    if (this.demo) return false;
    const room = await (await this.app.kv).get<string>("home-room").catch(() => null);
    return typeof room === "string" && openRoom(room);
  }

  // ---------------------------------------------------------------- this person

  /** What this person last left as a caller. */
  async saved(): Promise<Note> {
    if (this.demo) return { ...(NOTES[(Object.keys(PEOPLE) as Name[]).find((n) => PEOPLE[n] === this.me())!] ?? { name: "", reach: "", about: "" }) };
    const m = await (await this.app.kv).get<Partial<Note>>("me").catch(() => null);
    if (typeof m?.name === "string") return { name: m.name, reach: typeof m.reach === "string" ? m.reach : "", about: "" };
    return { name: ((await this.username()) ?? "").split(/[.\s]/)[0]!.slice(0, 40), reach: "", about: "" };
  }
  async save(n: Note): Promise<void> { if (!this.demo) await (await this.app.kv).set("me", { name: n.name, reach: n.reach }).catch(() => undefined); }
  private known: Promise<string | null> | null = null;
  /** The app asks before it gives a name away, so it is asked once, and a no is kept. */
  private username(): Promise<string | null> { return (this.known ??= this.app.username().catch(() => null)); }
  /** The person's name in the app, for a page of their own. */
  async appName(): Promise<string> { return this.demo ? nameOf(this.me()) : ((await this.username()) ?? "").split(/[.\s]/)[0]!.slice(0, 24); }

  /** Their newest page, or null. */
  async ownPage(): Promise<PageSeen | null> {
    const c = await this.contract(), me = c.me();
    return me ? (await pagesOf(c, me))[0] ?? null : null;
  }
  /** Their own call that isn't over: on one page, or on any. */
  async openCall(page: number | null = null): Promise<number | null> {
    const c = await this.contract(), me = c.me();
    if (!me) return null;
    return (await asksBy(c, me)).find((a) => a.state !== "over" && (page === null || a.page === page))?.id ?? null;
  }
  /** The call a seller should look at first: one that runs, then one they answered, then the oldest that waits. */
  static first(asks: readonly AskSeen[], me: string | null, now: number): AskSeen | null {
    const live = asks.filter((a) => a.state !== "over");
    return live.find((a) => a.state === "running" && (a.who === me || a.who === null)) ?? live.find((a) => a.state === "ready" && a.who === me)
      ?? live.filter((a) => a.state === "asked" && !leftBehind(a, now)).at(-1) ?? null;
  }
}
