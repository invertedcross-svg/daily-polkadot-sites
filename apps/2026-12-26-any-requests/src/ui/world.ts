// What the screens see: one night, the person's own money in it, and what the room is saying. It
// reads the contract, or the sample on the fake one, and tells the screens when something changed.

import { toChainError, type Failure } from "../chain/errors.ts";
import type { Contract, Live } from "../chain/ports.ts";
import { backedIn, forgetSongs, nightsOf, readBook, readHeld, readTonight, roomOf, type Bar, type Held, type Signal, type Tonight } from "../chain/requests.ts";
import { PEOPLE, sample, skipAhead, type Stage } from "../demo/sample.ts";
import { openStage, type Demo } from "../demo/scenario.ts";

import { lastStarted } from "../domain/night.ts";
import type { App } from "../state/app.ts";
import { createStore } from "../state/store.ts";
import type { Tx } from "../state/tx.ts";

export interface FreeAsk { who: string; name: string; title: string; at: number }
export interface Listed { id: number; player: string; name: string; place: string; closesAt: number }
export interface Seen {
  night: Tonight | null;
  held: Held[];
  /** What the player says she is playing, and when she said it. */
  said: { title: string; at: number } | null;
  asks: FreeAsk[];
  /** Nights that are open now. Null until read. */
  open: Listed[] | null;
  trouble: Failure | null;
  /** A song this account said was not played went back, so it puts no more money down tonight. */
  out: boolean;
}

const POLL_MS = 6_000;
/** A song is over by now, if nobody said anything since. */
const SONG = 8 * 60;

export class World {
  readonly state = createStore<Seen>({ night: null, held: [], said: null, asks: [], open: null, trouble: null, out: false });
  readonly stage: Stage | null;
  readonly tx: Tx;
  readonly live: Live<Signal>;
  private app: App;
  private demo: Demo<Bar, Signal> | null = null;
  private real: Contract | null = null;
  private at: number | null = null;
  private leave: () => void = () => undefined;
  private round = 0;
  private ticks = new Set<() => void>();

  constructor(app: App, stage: Stage | null) {
    this.app = app;
    this.stage = stage;
    if (stage) {
      this.demo = openStage(sample, stage, 200);
      setInterval(() => this.demo!.contract.advance(1), 1000);
    } else {
      setInterval(() => { if (!document.hidden && this.at !== null) void this.read(); }, POLL_MS);
      document.addEventListener("visibilitychange", () => { if (!document.hidden) void this.read(); });
      app.state.subscribe(() => { if (this.me() !== null) void this.read(); });
    }
    this.tx = this.demo?.tx ?? app.tx;
    this.live = this.demo?.live ?? app.live;
    setInterval(() => { for (const f of this.ticks) f(); }, 1000);
  }

  onTick(f: () => void) { this.ticks.add(f); return () => { this.ticks.delete(f); }; }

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

  private any(): Contract | null { return this.demo?.contract ?? this.real; }
  me(): string | null { return this.any()?.me() ?? null; }
  now(): number { return this.any()?.now() ?? Math.floor(Date.now() / 1000); }

  /** Shows one night from here on, or none. */
  async visit(id: number | null): Promise<void> {
    if (id !== this.at) {
      this.leave();
      this.at = id;
      this.state.set({ night: null, held: [], said: null, asks: [], trouble: null, out: false });
      if (id !== null) {
        const stops = [this.live.subscribe(roomOf(id), (s, from) => this.hear(s, from.who, from.at))];
        if (this.demo) stops.push(this.demo.playLive());
        this.leave = () => { for (const f of stops) f(); };
      } else this.leave = () => undefined;
    }
    await this.read();
  }

  /** Early signals wait here: who the player is comes with the first read. */
  private early: (() => void)[] = [];
  private hear(s: Signal, who: string, at: number): void {
    const { night } = this.state.get();
    if (!night) { this.early.push(() => this.hear(s, who, at)); return; }
    if (s.kind === "moved") { void this.read(); return; }
    // Anyone can claim an account here, so a false "now playing" is possible. It moves no money.
    if (s.kind === "now" && who.toLowerCase() === night.player) this.state.set({ said: { title: s.title, at } });
    if (s.kind === "ask" && at > night.openedAt) this.state.set((x) => ({ ...x, asks: [...x.asks.filter((a) => a.who !== who), { who, name: s.name, title: s.title, at }].slice(-12) }));
  }

  async read(): Promise<void> {
    const mine = ++this.round;
    try {
      const c = await this.contract();
      if (this.at === null) {
        const open = await openNights(c);
        if (mine === this.round) this.state.set({ open, trouble: null });
        return;
      }
      const me = c.me(), id = this.at;
      const [night, held, out] = await Promise.all([readTonight(c, id), me ? readHeld(c, id, me) : [], me ? c.read<boolean>("out", [BigInt(id), me]) : false]);
      if (mine !== this.round) return;
      this.state.set({ night, held, out, trouble: null });
      for (const f of this.early.splice(0)) f();
      if (!this.demo && night.player !== me) void this.remember(night.player);
    } catch (e) {
      if (mine === this.round) this.state.set({ trouble: toChainError(e).failure });
    }
  }
  /** After a call of ours is in a block: read it back, and tell the other phones to. */
  async moved(): Promise<void> {
    const id = this.at;
    const c = this.any();
    if (c) forgetSongs(c);
    await this.read();
    if (id !== null) void this.live.publish(roomOf(id), { kind: "moved" });
  }

  /** What the ribbon says is being played, or null. The latest word counts, the contract's or hers. */
  playing(): string | null {
    const { night, said } = this.state.get();
    if (!night || this.now() >= night.closesAt) return null;
    const last = lastStarted(night.stops);
    const chain = last && last.state !== "returned" ? { title: night.songs[last.song] ?? "", at: last.startedAt } : null;
    const word = said && (!chain || said.at >= chain.at) ? said : chain;
    return word && word.title !== "" && this.now() < word.at + SONG ? word.title : null;
  }
  async say(signal: Signal): Promise<boolean> {
    if (this.at === null) return false;
    if (this.demo) {
      this.demo.live.from = { who: this.me() ?? "guest", at: this.now() };
      return this.demo.live.publish(roomOf(this.at), signal);
    }
    await this.signIn();
    return this.live.publish(roomOf(this.at), signal);
  }
  /** A free song she has played goes off her list. */
  drop(ask: FreeAsk): void { this.state.set((x) => ({ ...x, asks: x.asks.filter((a) => a !== ask) })); }

  /** The name to put on the money: the one used last, or the one in the app. */
  async name(): Promise<string> {
    if (this.demo) return Object.entries(PEOPLE).filter(([, who]) => who === this.me()).map(([n]) => n[0]!.toUpperCase() + n.slice(1))[0] ?? "";
    const kept = await (await this.app.kv).get<unknown>("name").catch(() => null);
    if (typeof kept === "string") return kept;
    return ((await this.app.username().catch(() => null)) ?? "").split(/[.\s]/)[0]!.slice(0, 24);
  }
  /** The chat looks for the next nights of the players this person has been to. */
  private async remember(player: string): Promise<void> {
    if (this.known === player) return;
    this.known = player;
    const kv = await this.app.kv, all = await kv.get<unknown>("players").catch(() => null);
    const list = Array.isArray(all) ? all.filter((x) => typeof x === "string") : [];
    await kv.set("players", [player, ...list.filter((x) => x !== player)].slice(0, 4)).catch(() => undefined);
  }
  private known = "";
  async keepName(name: string): Promise<void> { if (!this.demo) await (await this.app.kv).set("name", name).catch(() => undefined); }

  /** This person's last night as a player, with their list, for the next one. */
  async before(): Promise<{ name: string; place: string; songs: string[] }> {
    const c = await this.contract(), me = c.me();
    if (!me) return { name: "", place: "", songs: [] };
    const [last] = await nightsOf(c, me, 1);
    const [songs, n] = await Promise.all([readBook(c, me), last ? readTonight(c, last) : null]);
    return { name: n?.name ?? "", place: n?.place ?? "", songs };
  }
  /** The night to open on: the person's own if it is open, then one they have money in, then none. */
  async ownNight(): Promise<number | null> {
    const c = await this.contract(), me = c.me();
    if (!me) return null;
    for (const id of [...await nightsOf(c, me, 1), ...await backedIn(c, me, 1)]) if (c.now() < (await readTonight(c, id)).closesAt) return id;
    return null;
  }
  async newestOf(player: string): Promise<number | null> { return (await nightsOf(await this.contract(), player, 1))[0] ?? null; }

  // ---- the sample only
  get sample(): boolean { return this.demo !== null; }
  /** On to the next chapter. False when the evening is over. */
  async skip(): Promise<boolean> {
    const c = this.demo?.contract;
    if (!c) return false;
    const more = skipAhead(c, c.me() ?? PEOPLE.grace);
    await this.read();
    return more;
  }
  /** The other phone in the story: Nina's from a guest's, Grace's from Nina's. */
  async swap(): Promise<void> {
    const c = this.demo?.contract;
    if (!c) return;
    c.as(c.me() === PEOPLE.nina ? PEOPLE.grace : PEOPLE.nina);
    await this.read();
  }
}

/** The newest dozen nights, those that are open. */
async function openNights(c: Contract): Promise<Listed[]> {
  const count = Number(await c.read<bigint>("nightCount"));
  const ids = Array.from({ length: Math.min(12, count) }, (_, i) => count - i);
  const all = await Promise.all(ids.map((id) => c.read<{ player: string; name: string; place: string; closesAt: number }>("night", [BigInt(id)]).then((n): Listed => ({ id, player: n.player.toLowerCase(), name: n.name, place: n.place, closesAt: n.closesAt }))));
  return all.filter((n) => c.now() < n.closesAt);
}
