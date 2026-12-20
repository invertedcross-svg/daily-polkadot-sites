// The bread club's chat engine: a room per bakery for each regular ("Small Hours, your usual") and
// a room for the baker ("Small Hours, bake list"), drawn by the bot inside each person's own
// Polkadot app. It reads the chain on a timer, posts each change once (logic.ts says what), and
// answers what people type: a number picks one of the options the room last showed, "skip" names
// one, "spare 1 rye" buys a spare. Everything it touches comes in through Deps, so bot.test.ts
// drives it with the in-memory club and a fake chat.

import { ChainError, type Backend, type Bakery, type Call, type Signal } from "../chain/types.ts";
import type { Clock, Usual } from "../domain/club.ts";
import {
  bakeRoomName, bakeSource, bakerEvents, bakerOptions, cleanAlt, decideBaker, decideRegular, decideSpares, emptyMemory, helpText,
  loadMemory, optionsText, prune, readMessage, regularEvents, regularOptions, roomOfSource, usualRoomName, usualSource, weekNow,
  type BakerCtx, type ChatEvent, type Decision, type Memory, type Option, type RegularCtx,
} from "./logic.ts";

/** The app's chat, as the bot needs it: rooms and plain text (the only message Android build 1100 shows). */
export interface ChatLike {
  registerRoom(req: { roomIdSource: string; name: string }): Promise<{ roomId: string }>;
  sendText(roomId: string, text: string, alt: string): Promise<void>;
}

export interface KV { get<T>(k: string): Promise<T | null>; set(k: string, v: unknown): Promise<void> }

export interface Deps {
  chat: ChatLike;
  backend(): Promise<Backend>;
  store: KV;
  /** Where the bot keeps what it has said (keyed by contract in main.ts, since a new contract numbers bakeries from 1 again). */
  memoryKey?: string;
  /** The person's clock, for "Thursday at 8 pm". */
  clock(): Clock;
  /** Whether an approval can be asked for from here; when not, the bakery page is opened instead. */
  canSign?(): boolean;
  openPage?(hash: string): Promise<void>;
  notify?(n: { text: string; hash: string }): Promise<void>;
}

const short = (e: unknown) => (e instanceof Error ? e.message : typeof e === "string" ? e : "unknown").slice(0, 160);
/** How many bakeries a person bakes for that the bot looks at. */
const BAKE_SCAN = 12;

export class Bot {
  mem: Memory = emptyMemory();
  /** Rooms the bot keeps up (for the status room). */
  seen = 0;
  lastProblem: string | null = null;
  private ticks = 0;
  private writes: Promise<void> = Promise.resolve();
  private busy = new Set<string>();
  private listening = new Map<string, () => void>();

  constructor(private d: Deps) {}

  private get key() { return this.d.memoryKey ?? "chat-memory"; }

  async start() { this.mem = loadMemory(await this.d.store.get<unknown>(this.key).catch(() => null)); }

  private write(k: string, v: unknown): Promise<void> {
    this.writes = this.writes.then(() => this.d.store.set(k, v)).catch((e) => { this.lastProblem = `saving: ${short(e)}`; });
    return this.writes;
  }

  private save() { return this.write(this.key, JSON.parse(JSON.stringify(this.mem)) as unknown); }

  private srcOf(roomId: string) { return Object.entries(this.mem.rooms).find(([, r]) => r === roomId)?.[0] ?? null; }

  private async room(src: string, name: string): Promise<string> {
    const known = this.mem.rooms[src];
    if (known) return known;
    const got = await this.d.chat.registerRoom({ roomIdSource: src, name });
    this.mem.rooms[src] = got.roomId;
    await this.save();
    return got.roomId;
  }

  private async post(roomId: string, text: string, options: Option[]) {
    await this.d.chat.sendText(roomId, optionsText(text, options), cleanAlt(text));
    this.mem.offers[roomId] = options;
    await this.save();
  }

  /** A regular's standing order at each bakery (the newest active one), and its context now. */
  private async regulars(b: Backend, me: string): Promise<RegularCtx[]> {
    const usuals = (await b.usualsOf(me)).filter((u) => u.active);
    const byBakery = new Map<number, Usual>();
    for (const u of usuals) byBakery.set(u.bakery, u);
    const allowance = await b.allowance(me).catch(() => 0n);
    const now = b.now();
    const out: RegularCtx[] = [];
    for (const u of byBakery.values()) {
      const bk = await b.bakery(u.bakery);
      out.push({ v: await b.week(u.bakery, weekNow(bk, now)), u, allowance, now, clock: this.d.clock() });
    }
    return out;
  }

  private async bakerCtx(b: Backend, bk: Bakery): Promise<BakerCtx> {
    const now = b.now();
    return { v: await b.week(bk.id, weekNow(bk, now)), now, clock: this.d.clock() };
  }

  // ------------------------------------------------------------ the look on a timer

  async tick() {
    const b = await this.d.backend();
    const me = b.me();
    if (!me) { this.seen = 0; return; }
    const startup = this.ticks === 0;
    let rooms = 0;
    for (const x of await this.regulars(b, me)) {
      rooms++;
      try {
        const src = usualSource(x.v.bakery.id);
        await this.postEvents(src, usualRoomName(x.v.bakery), regularEvents(x), regularOptions(x, this.refunded(x.v.bakery.id, x.v.week.index)), startup, `b=${x.v.bakery.id}`);
      } catch (e) { this.lastProblem = `bakery ${x.v.bakery.id}: ${short(e)}`; }
    }
    for (const bk of await b.bakeriesOf(me, BAKE_SCAN)) {
      rooms++;
      try {
        const x = await this.bakerCtx(b, bk);
        const src = bakeSource(bk.id);
        await this.postEvents(src, bakeRoomName(bk), bakerEvents(x), bakerOptions(x), startup, `bake=${bk.id}`);
        this.listenAtDoor(b, bk, x.v.week.index);
      } catch (e) { this.lastProblem = `bake list ${bk.id}: ${short(e)}`; }
    }
    this.seen = rooms;
    this.mem = prune(this.mem, b.now());
    this.ticks++;
    await this.save();
  }

  private refunded(bakery: number, week: number) { return `refunded:${bakery}:${week}` in this.mem.posted; }

  /** Posts each event not posted before. A room seen for the first time gets only its newest line. */
  private async postEvents(src: string, name: string, events: ChatEvent[], options: Option[], startup: boolean, hash: string) {
    const first = !(src in this.mem.seen);
    const fresh = events.filter((e) => !(e.key in this.mem.posted));
    const now = Math.floor(Date.now() / 1000);
    // First sight: the welcome and the newest state, not a replay of the week.
    const send = first ? [events[0], ...(events.length > 1 ? [events[events.length - 1]] : [])].filter((e, i, a) => e && a.indexOf(e) === i && fresh.includes(e)) : fresh;
    if (first || send.length) {
      const roomId = await this.room(src, name);
      for (const [i, e] of send.entries()) {
        await this.post(roomId, e.text, i === send.length - 1 ? options : []);
        if (e.notify && !first && !startup && this.d.notify) void this.d.notify({ text: e.notify, hash }).catch(() => undefined);
      }
    }
    for (const e of events) this.mem.posted[e.key] ??= now;
    this.mem.seen[src] ??= now;
  }

  /** The baker hears when a regular says they're at the door (a live signal, never stored). */
  private listenAtDoor(b: Backend, bk: Bakery, week: number) {
    const k = `${bk.id}/${week}`;
    if (this.listening.has(k)) return;
    for (const [old, stop] of this.listening) if (old.startsWith(`${bk.id}/`)) { stop(); this.listening.delete(old); }
    const stop = b.listen(bk.id, week, (s: Signal) => {
      if (s.kind !== "here") return;
      const roomId = this.mem.rooms[bakeSource(bk.id)];
      if (!roomId) return;
      const who = s.name.trim() || "A regular";
      void this.d.chat.sendText(roomId, `${who} is at the door.`, `${who} is at the door.`).catch(() => undefined);
    });
    this.listening.set(k, stop);
  }

  // ------------------------------------------------------------ what people type

  async onText(roomId: string, text: string): Promise<void> {
    const src = this.srcOf(roomId);
    const room = src === null ? null : roomOfSource(src);
    if (!room) return;
    let b: Backend;
    try { b = await this.d.backend(); } catch {
      return this.d.chat.sendText(roomId, "I can't reach Paseo just now. Try again in a minute.", "I can't reach Paseo just now.");
    }
    const me = b.me();
    if (!me) return this.d.chat.sendText(roomId, "Open The Usual once and sign in, then write here again.", "Open The Usual once and sign in.");
    try {
      if (room.kind === "usual") {
        const x = (await this.regulars(b, me)).find((r) => r.v.bakery.id === room.bakery);
        if (!x) return this.post(roomId, "You don't have a usual here any more. Open the bakery page to start one.", [{ id: "page", title: "Open the bakery page" }]);
        const options = regularOptions(x, this.refunded(room.bakery, x.v.week.index));
        const intent = readMessage(text, this.mem.offers[roomId] ?? options, x.v.bakery.items);
        if (intent.kind === "help" || intent.kind === "unknown") return this.post(roomId, helpText("usual"), options);
        if (intent.kind === "noOption") return this.post(roomId, `There's no option ${intent.n} just now.`, options);
        const d = intent.kind === "spare" ? decideSpares(intent.qty, x) : decideRegular(intent.option, x);
        return this.act(roomId, b, d, `b=${room.bakery}`, async () => {
          const fresh = (await this.regulars(b, me)).find((r) => r.v.bakery.id === room.bakery);
          return fresh ? regularOptions(fresh, this.refunded(room.bakery, fresh.v.week.index)) : [];
        }, x);
      }
      const bk = await b.bakery(room.bakery);
      if (bk.baker !== me) return;
      const x = await this.bakerCtx(b, bk);
      const options = bakerOptions(x);
      const intent = readMessage(text, this.mem.offers[roomId] ?? options, []);
      if (intent.kind !== "option") return this.post(roomId, intent.kind === "noOption" ? `There's no option ${intent.n} just now.` : helpText("bake"), options);
      return this.act(roomId, b, decideBaker(intent.option, x), `bake=${bk.id}`, async () => bakerOptions(await this.bakerCtx(b, bk)));
    } catch (e) {
      this.lastProblem = `reply: ${short(e)}`;
      return this.d.chat.sendText(roomId, "I couldn't read the bakery just now. Try again in a minute.", "I couldn't read the bakery just now.");
    }
  }

  private async act(roomId: string, b: Backend, d: Decision, hash: string, optionsNow: () => Promise<Option[]>, reg?: RegularCtx): Promise<void> {
    switch (d.kind) {
      case "say": return this.post(roomId, d.text, await optionsNow());
      case "page":
        await this.post(roomId, "Opening the page.", []);
        await this.d.openPage?.(hash).catch(() => undefined);
        return;
      case "signal": {
        if (!reg) return;
        const ok = await b.signal({ kind: "here", bakery: reg.v.bakery.id, week: d.week, who: b.me() ?? "", name: "" }).catch(() => false);
        return this.post(roomId, ok ? "I've told the baker you're at the door." : "I couldn't reach the baker just now. Knock.", await optionsNow());
      }
      case "call": return this.run(roomId, b, d.call, d.asking, d.done, hash, optionsNow);
    }
  }

  /** Prepares and sends a call with the person's The Usual account (the app shows its approval prompt), then posts what changed. */
  private async run(roomId: string, b: Backend, call: Call, asking: string, done: string, hash: string, optionsNow: () => Promise<Option[]>): Promise<void> {
    const busyKey = `${roomId}:${call.fn}`;
    if (this.busy.has(busyKey)) return this.d.chat.sendText(roomId, "I'm still waiting for your approval in the Polkadot app.", "Waiting for your approval.");
    if (this.d.canSign && !this.d.canSign()) {
      await this.post(roomId, "I can't ask for your approval from here yet, so I'm opening The Usual. Do it there and I'll post here when it's done.", []);
      await this.d.openPage?.(hash).catch(() => undefined);
      return;
    }
    this.busy.add(busyKey);
    try {
      const prepared = await b.prepare(call);
      await this.d.chat.sendText(roomId, asking, cleanAlt(asking));
      await b.send(prepared);
      if (call.fn === "refund") this.mem.posted[`refunded:${call.bakery}:${call.week}`] = b.now();
      if (call.fn === "buyUsuals") {
        // The bake list line is the "done": post this week's events now rather than on the next tick.
        await this.tick().catch(() => undefined);
        return;
      }
      await this.post(roomId, done, await optionsNow());
    } catch (e) {
      const why = e instanceof ChainError ? e.message : "Something went wrong, so nothing changed.";
      const tail = e instanceof ChainError && e.nothingSent && !/nothing (was sent|changed)/i.test(why) ? " Nothing was sent." : "";
      if (!(e instanceof ChainError)) this.lastProblem = `${call.fn}: ${short(e)}`;
      await this.post(roomId, `${why}${tail}`, await optionsNow().catch(() => []));
    } finally {
      this.busy.delete(busyKey);
    }
  }
}

