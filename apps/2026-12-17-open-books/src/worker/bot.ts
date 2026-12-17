// The product chat's engine: one room per fund this person curates or asked money from, a post
// whenever a request needs them or money moves, numbered options that sign in the Polkadot app,
// and an answer to anything typed. Everything it touches comes in through Deps, so logic.test.ts
// drives it with the demo contract and a fake chat.

import type { Backend } from "../chain/types.ts";
import { ChainError } from "../chain/types.ts";
import type { Fund } from "../domain/fund.ts";
import type { Names } from "../domain/names.ts";
import { answer, confirmRefuse, confirmSign, doneWords, emptyMemory, newPosts, parseAction, roomName, roomSource, stampOf, type Memory, type Post } from "./logic.ts";

export type Payload =
  | { tag: "Text"; value: { text: string } }
  | { tag: "Actions"; value: { text: string | undefined; actions: { actionId: string; title: string }[]; layout: "Column" | "Grid" } };

export interface ChatLike {
  registerRoom(req: { roomIdSource: string; name: string; icon: string; config: { productSource: boolean; reactionDetails: boolean; reportSeen: boolean } }): Promise<{ roomId: string }>;
  sendMessage(roomId: string, payload: Payload, options?: { alt?: string }): Promise<{ messageId: string }>;
}

export interface Received {
  roomId: string;
  payload: { tag: "MessagePosted"; value: { tag: string; value?: { text?: string } } } | { tag: "ActionTriggered"; value: { messageId: string; actionId: string } } | { tag: "Command"; value: { command: string; payload: string } };
}

export interface KV { get<T>(k: string): Promise<T | null>; set(k: string, v: unknown): Promise<void> }

export interface Deps {
  chat: ChatLike;
  /** One backend per fund address (the worker follows the demo fund and any opened on this device). */
  fund(address: string): Promise<Backend>;
  funds(): Promise<string[]>;
  store: KV;
  icon: string;
  names?: Names;
  openPage(fund: string, request: number | null): Promise<void>;
  remind?(text: string, at: number, fund: string, request: number): Promise<void>;
  approveLine?: string;
}

export class Bot {
  mem: Memory = emptyMemory();
  private saving: Promise<void> = Promise.resolve();
  private busy = new Set<string>();

  constructor(private d: Deps) {}

  async start() {
    const saved = await this.d.store.get<Memory>("chat-memory");
    if (saved && typeof saved === "object" && saved.posted && saved.rooms) this.mem = { ...emptyMemory(), ...saved };
  }

  private save() {
    const snap = JSON.parse(JSON.stringify(this.mem)) as Memory;
    this.saving = this.saving.then(() => this.d.store.set("chat-memory", snap)).catch(() => undefined);
    return this.saving;
  }

  private names() { return this.d.names ?? {}; }

  async room(f: Fund): Promise<string> {
    const key = f.info.address;
    const known = this.mem.rooms[key];
    if (known) return known;
    const r = await this.d.chat.registerRoom({ roomIdSource: roomSource(key), name: roomName(f), icon: this.d.icon, config: { productSource: false, reactionDetails: false, reportSeen: false } });
    this.mem.rooms[key] = r.roomId;
    await this.save();
    return r.roomId;
  }

  async post(roomId: string, p: Post) {
    const payload: Payload = p.actions.length
      ? { tag: "Actions", value: { text: p.text, actions: p.actions, layout: "Column" } }
      : { tag: "Text", value: { text: p.text } };
    await this.d.chat.sendMessage(roomId, payload, { alt: p.alt.slice(0, 80) });
  }

  private say(roomId: string, text: string) {
    return this.d.chat.sendMessage(roomId, { tag: "Text", value: { text } }, { alt: text.slice(0, 80) });
  }

  /** How many funds this person is part of, for the status room. */
  seen = 0;

  /** One look at every fund: post what changed since last time. */
  async tick() {
    let seen = 0;
    for (const addr of await this.d.funds()) {
      let b: Backend, f: Fund;
      try { b = await this.d.fund(addr); f = await b.load(); } catch { continue; } // Paseo unreachable: next time
      const me = b.me();
      const now = b.now();
      const involved = !!me && (f.info.curators.includes(me) || f.requests.some((r) => r.payee === me));
      if (!involved) continue;
      seen++;
      const posts = newPosts(f, this.mem, me, now, this.names());
      if (!posts.length) continue;
      const roomId = await this.room(f);
      for (const p of posts) {
        await this.post(roomId, p);
        this.mem.posted[p.key] = now;
        await this.save();
      }
      // A reminder a few days before an open request this curator hasn't marked runs out.
      if (this.d.remind && me && f.info.curators.includes(me)) {
        const i = f.info.curators.indexOf(me);
        for (const r of f.requests) {
          if (r.state !== "open" || (r.signedMask | r.refusedMask) & (1 << i)) continue;
          const at = r.expiresAt - 3 * 86_400;
          const key = `${f.info.address}:r${r.id}:remind`;
          if (at > now && !this.mem.posted[key]) {
            this.mem.posted[key] = now;
            void this.d.remind(`${f.info.name}: a request for money runs out in 3 days without your signature.`, at, f.info.address, r.id).catch(() => undefined);
          }
        }
      }
      await this.save();
    }
    this.seen = seen;
  }

  private fundOfRoom(roomId: string): string | null {
    for (const [a, r] of Object.entries(this.mem.rooms)) if (r === roomId) return a;
    return null;
  }

  async onAction(a: Received) {
    const addr = this.fundOfRoom(a.roomId);
    if (!addr) return;
    let b: Backend, f: Fund;
    try { b = await this.d.fund(addr); f = await b.load(); } catch { return this.say(a.roomId, "I can't reach Paseo just now. Try again in a minute."); }
    const me = b.me();
    if (a.payload.tag === "MessagePosted") return this.post(a.roomId, answer(f, me, b.now(), this.names()));
    if (a.payload.tag !== "ActionTriggered") return;
    const p = parseAction(a.payload.value.actionId);
    if (!p || p.kind === "dismiss") return;
    if (p.kind === "status") return this.post(a.roomId, answer(f, me, b.now(), this.names()));
    if (p.kind === "page") return this.d.openPage(addr, p.id);
    const r = f.requests.find((x) => x.id === p.id);
    if (!r) return this.say(a.roomId, "I can't find that request any more.");
    if (stampOf(r) !== p.stamp || r.state !== "open") {
      const now = answer(f, me, b.now(), this.names());
      return this.post(a.roomId, { ...now, text: `That option is out of date: the request has changed since. ${now.text}` });
    }
    const last = r.signatures + 1 >= r.needed;
    if (p.kind === "sign" && last && !p.confirmed) return this.post(a.roomId, confirmSign(f, r, me, this.names()));
    if (p.kind === "refuse" && !p.confirmed) return this.post(a.roomId, confirmRefuse(f, r, me, this.names()));
    return this.run(a.roomId, b, p.kind, r.id);
  }

  private async run(roomId: string, b: Backend, kind: "sign" | "refuse", id: number) {
    const busyKey = `${kind}:${b.fundAddress()}:${id}`;
    if (this.busy.has(busyKey)) return;
    this.busy.add(busyKey);
    try {
      const prepared = await b.prepare({ fn: kind, id });
      await this.say(roomId, this.d.approveLine ?? "Check the Polkadot app to approve it.");
      await b.send(prepared);
      const f = await b.load();
      const r = f.requests.find((x) => x.id === id)!;
      await this.say(roomId, doneWords(f, r, kind, b.me(), this.names()));
      // The room already said it: mark it so tick() doesn't repeat it.
      if (r.state !== "open") this.mem.posted[`${f.info.address}:r${id}:${r.state}`] = b.now();
      await this.save();
    } catch (e) {
      const why = e instanceof ChainError ? e.message : "Something went wrong, so nothing changed.";
      const sent = e instanceof ChainError && !e.nothingSent ? "" : /nothing (was sent|changed)/i.test(why) ? "" : " Nothing was sent.";
      await this.say(roomId, `${why}${sent}`);
    } finally {
      this.busy.delete(busyKey);
    }
  }
}
