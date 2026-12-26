// What the screens see: one teacher, the class that is on or next, the person's own pack, and who
// says they are coming. It reads the contract, or the sample on the fake one.

import { ChainError, toChainError, type Failure } from "../chain/errors.ts";
import { classesOf, guestsOf, packsBy, packsWith, readTeacher, roomOf, teacherOf, type Guest, type Hall, type Signal } from "../chain/nineleft.ts";
import type { Contract, Live } from "../chain/ports.ts";
import { nameOf, PEOPLE, sample, skipAhead, type Stage } from "../demo/sample.ts";
import { openStage, type Demo } from "../demo/scenario.ts";
import { left, nextClass, until, type Class, type Pack, type Teacher } from "../domain/pack.ts";
import type { App } from "../state/app.ts";
import { createStore } from "../state/store.ts";
import type { Tx } from "../state/tx.ts";

export interface Coming { who: string; name: string; lesson: number; late: number }
export interface Seen {
  teacher: Teacher | null;
  /** Every class that is not over, called off or not. */
  classes: Class[];
  next: Class | null;
  guests: Guest[];
  /** The person's newest pack with this teacher, open or closed. */
  pack: Pack | null;
  coming: Coming[];
  trouble: Failure | null;
}
const NOTHING: Seen = { teacher: null, classes: [], next: null, guests: [], pack: null, coming: [], trouble: null };
const LOOK = 6000;

export class Desk {
  readonly state = createStore<Seen>(NOTHING);
  readonly tx: Tx;
  readonly sample: boolean;
  private app: App;
  private live: Live<Signal>;
  private demo: Demo<Hall, Signal> | null = null;
  private real: Contract | null = null;
  private id: number | null = null;
  private turn = 0;
  private cut: boolean;
  private leave: () => void = () => undefined;
  private beats = new Set<() => void>();

  constructor(app: App, stage: Stage | null) {
    this.app = app;
    this.sample = stage !== null;
    this.cut = stage === "offline";
    if (stage) {
      this.demo = openStage(sample, stage, 210);
      setInterval(() => this.demo!.contract.advance(1), 1000);
    } else {
      const look = () => { if (!document.hidden && this.id !== null) void this.read(); };
      setInterval(look, LOOK);
      document.addEventListener("visibilitychange", look);
      app.state.subscribe(() => { if (this.id !== null) void this.read(); });
    }
    this.tx = this.demo?.tx ?? app.tx;
    this.live = this.demo?.live ?? app.live;
    setInterval(() => { for (const f of this.beats) f(); }, 1000);
  }
  /** Once a second, for what changes with the clock. */
  onBeat(f: () => void): void { this.beats.add(f); }

  async contract(): Promise<Contract> {
    if (this.demo) return this.demo.contract;
    const c = await this.app.reader();
    if (c.me() === null) {
      const kept = await (await this.app.kv).get<{ h160?: unknown }>("account").catch(() => null);
      if (typeof kept?.h160 === "string" && /^0x[0-9a-f]{40}$/.test(kept.h160)) c.watching = kept.h160;
    }
    return (this.real = c);
  }
  /** Asks the app for the account, so call it from a tap. */
  async signIn(): Promise<Contract> { return this.demo?.contract ?? this.app.signer(); }
  private get any(): Contract | null { return this.demo?.contract ?? this.real; }
  me(): string | null { return this.any?.me() ?? null; }
  now(): number { return this.any?.now() ?? Math.floor(Date.now() / 1000); }

  /** Shows this teacher from here on. */
  async visit(id: number): Promise<void> {
    if (id !== this.id) {
      this.leave();
      this.id = id;
      this.state.set({ ...NOTHING });
      const off = this.live.subscribe(roomOf(id), (s, from) => this.hear(s, from.who));
      const quiet = this.demo?.playLive() ?? (() => undefined);
      this.leave = () => { off(); quiet(); };
    }
    await this.read();
  }

  private hear(s: Signal, from: string): void {
    if (s.kind === "moved") { void this.read(); return; }
    // Anyone can claim a name here. It fills no mat and moves no money.
    this.state.set((x) => ({ ...x, coming: [...x.coming.filter((c) => c.who !== from), { who: from, name: s.name, lesson: s.lesson, late: s.late }].slice(-24) }));
  }
  /** Who is on the way to the next class and not in yet. */
  coming(): Coming[] {
    const { coming, next, guests } = this.state.get();
    return coming.filter((c) => c.lesson === next?.id && !guests.some((g) => g.who === c.who));
  }

  async read(): Promise<void> {
    const mine = ++this.turn, id = this.id;
    if (id === null) return;
    try {
      if (this.cut) throw new ChainError({ code: "timeout", during: "read" });
      const c = await this.contract(), me = c.me();
      const [teacher, classes, packs] = await Promise.all([readTeacher(c, id), classesOf(c, id, c.now()), me ? packsBy(c, me) : []]);
      const next = nextClass(classes, c.now());
      const guests = next && next.came > 0 ? await guestsOf(c, next.id) : [];
      if (mine !== this.turn) return;
      this.state.set({ teacher, classes, next, guests, pack: packs.find((p) => p.teacher === id) ?? null, trouble: null });
    } catch (e) {
      if (mine === this.turn) this.state.set({ trouble: toChainError(e).failure });
    }
  }
  /** Tries again after no answer. */
  again(): void { this.cut = false; void this.read(); }

  /** After a call of ours is in a block: read it back, and tell the other phones to. */
  async moved(): Promise<void> {
    await this.read();
    if (this.id !== null) void this.live.publish(roomOf(this.id), { kind: "moved" });
  }
  async say(late: number, name: string): Promise<boolean> {
    const { next } = this.state.get();
    if (!next || this.id === null) return false;
    if (this.demo) this.demo.live.from = { who: this.me() ?? "", at: this.now() };
    else await this.signIn();
    return this.live.publish(roomOf(this.id), { kind: "coming", lesson: next.id, name, late });
  }

  /** Classes this pack paid for, newest first. */
  async visits(p: Pack): Promise<{ at: number }[]> {
    const c = await this.contract();
    const past = (await classesOf(c, p.teacher, p.boughtAt, 60)).filter((x) => x.came > 0 && x.start < c.now() + 1800);
    const lists = await Promise.all(past.map(async (x) => ((await guestsOf(c, x.id)).some((g) => g.pack === p.id) ? [{ at: x.start }] : [])));
    return lists.flat().reverse();
  }
  /** The other teachers this person has classes left with. */
  async others(): Promise<{ id: number; name: string; left: number }[]> {
    const c = await this.contract(), me = c.me();
    if (!me) return [];
    const open = (await packsBy(c, me)).filter((p) => p.state === "open" && p.teacher !== this.id).slice(0, 3);
    return Promise.all(open.map(async (p) => ({ id: p.teacher, name: (await readTeacher(c, p.teacher)).name, left: left(p) })));
  }
  packs(id: number): Promise<Pack[]> { return this.contract().then((c) => packsWith(c, id, 50)); }

  /** Where to open for someone who came with no link: their own page, or their newest pack. */
  async own(): Promise<number | null> {
    const c = await this.contract(), me = c.me();
    if (!me) return null;
    const [taught, packs] = await Promise.all([teacherOf(c, me), packsBy(c, me, 5)]);
    if (taught > 0 && (await readTeacher(c, taught)).stoppedAt === 0) return taught;
    return (packs.find((p) => p.state === "open") ?? packs[0])?.teacher ?? (taught || null);
  }
  async taught(): Promise<number> { const c = await this.contract(), me = c.me(); return me ? teacherOf(c, me) : 0; }

  /** The name to give a teacher: the one used last, or the one in the app. */
  async name(): Promise<string> {
    if (this.demo) return nameOf(this.me());
    const kept = await (await this.app.kv).get<unknown>("name").catch(() => null);
    if (typeof kept === "string" && kept) return kept;
    return ((await this.app.username().catch(() => null)) ?? "").split(/[.\s]/)[0]!.slice(0, 24);
  }
  async keepName(name: string): Promise<void> { if (!this.demo) await (await this.app.kv).set("name", name).catch(() => undefined); }

  // ---- the sample only
  /** The other phone in the story. */
  async swap(): Promise<void> {
    const c = this.demo!.contract, t = this.state.get().teacher;
    c.as(c.me() === t?.who ? PEOPLE.Maren : t?.who ?? PEOPLE.Ines);
    await this.read();
  }
  async skip(): Promise<void> { if (this.id !== null) skipAhead(this.demo!.contract, this.id); this.state.set({ coming: [] }); await this.read(); }
}
export const over = (c: Class, now: number): boolean => until(c) <= now;
