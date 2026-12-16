// The product chat's engine: reads each followed game from the backend, keeps one room per game,
// posts what changed, and acts on button presses, paying included. Everything it touches comes
// in through Deps, so logic.test.ts drives it with the demo contract and a fake chat.

import type { Backend, Call, ChainError as CE } from "../chain/types.ts";
import { ChainError } from "../chain/types.ts";
import type { PersonResult } from "../chain/host.ts";
import type { Currency } from "../domain/money.ts";
import { SIGNAL_WORDS, type Signal } from "../domain/rollcall.ts";
import { week, type Step, type WeekView } from "../state/view.ts";
import { answer, confirmCard, doneWords, emptyMemory, needsConfirm, newPosts, parseAction, roomSource, type Memory, type Post } from "./logic.ts";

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

export interface KV {
  get<T>(key: string): Promise<T | null>;
  set(key: string, value: unknown): Promise<void>;
}

export interface Deps {
  chat: ChatLike;
  backend: Backend;
  store: KV;
  icon: string;
  currency?: Currency;
  /** The name to enter under from the chat (the app username, else "Player"). */
  nick(): string;
  /** Games this person follows (written by the page) plus those they organise. */
  games(): Promise<number[]>;
  openPage(gameId: number, sid: number): Promise<void>;
  rollcall(sid: number, signal: Signal): Promise<boolean>;
  provePerson(): Promise<PersonResult>;
  remind?(text: string, at: number, gameId: number, sid: number): Promise<void>;
}

export class Bot {
  mem: Memory = emptyMemory();
  private saving: Promise<void> = Promise.resolve();
  private views = new Map<number, WeekView>(); // by game id
  private busy = new Set<string>();

  constructor(private d: Deps) {}

  async start() {
    const saved = await this.d.store.get<Memory>("chat-memory");
    if (saved && typeof saved === "object" && saved.posted) this.mem = { ...emptyMemory(), ...saved };
  }

  /** Writes go through one promise chain so they never interleave. */
  private save() {
    const snap = JSON.parse(JSON.stringify(this.mem)) as Memory;
    this.saving = this.saving.then(() => this.d.store.set("chat-memory", snap)).catch(() => undefined);
    return this.saving;
  }

  private async view(gameId: number): Promise<WeekView | null> {
    const b = this.d.backend;
    const game = await b.getGame(gameId);
    if (!game) return null;
    const ids = await b.sessionsOf(gameId);
    const sid = game.live || ids[ids.length - 1] || 0;
    const session = sid ? await b.getSession(sid) : null;
    const me = b.me();
    const v = week({
      game, session, entries: session ? await b.getEntries(session.id) : [], me,
      now: b.now(), block: await b.block(), credit: me ? await b.credit(me) : 0n, currency: this.d.currency,
    });
    this.views.set(gameId, v);
    return v;
  }

  async room(gameId: number, title: string): Promise<string> {
    const key = String(gameId);
    const known = this.mem.rooms[key];
    if (known) return known;
    const r = await this.d.chat.registerRoom({ roomIdSource: roomSource(gameId), name: title, icon: this.d.icon, config: { productSource: false, reactionDetails: false, reportSeen: false } });
    this.mem.rooms[key] = r.roomId;
    await this.save();
    return r.roomId;
  }

  async post(roomId: string, p: Post) {
    const payload: Payload = p.actions.length
      ? { tag: "Actions", value: { text: p.text, actions: p.actions, layout: "Column" } }
      : { tag: "Text", value: { text: p.text } };
    await this.d.chat.sendMessage(roomId, payload, { alt: p.alt });
  }

  private say(roomId: string, text: string) {
    return this.d.chat.sendMessage(roomId, { tag: "Text", value: { text } }, { alt: text.slice(0, 80) });
  }

  /** One look at every followed game: post what changed since last time. */
  async tick() {
    const now = this.d.backend.now();
    for (const gid of await this.d.games()) {
      let v: WeekView | null;
      try { v = await this.view(gid); } catch { continue; } // Paseo unreachable: try next time
      if (!v || !v.session) continue;
      const posts = newPosts(v, this.mem, now, this.d.currency);
      if (posts.length) {
        const roomId = await this.room(gid, v.game.title);
        for (const p of posts) {
          await this.post(roomId, p);
          this.mem.posted[p.key] = now;
        }
      }
      this.mem.seen[String(v.session.id)] = v.myStatus;
      if (posts.some((p) => p.key.endsWith(":opened")) && this.d.remind && v.myStatus === "none") {
        void this.d.remind(`Entries for ${v.game.title} close in 2 hours.`, v.session.closesAt - 7200, gid, v.session.id);
      }
      await this.save();
    }
  }

  private gameOfRoom(roomId: string): number | null {
    for (const [g, r] of Object.entries(this.mem.rooms)) if (r === roomId) return Number(g);
    return null;
  }

  async onAction(a: Received) {
    const gid = this.gameOfRoom(a.roomId);
    if (gid === null) return;
    if (a.payload.tag === "MessagePosted") {
      const text = a.payload.value.value?.text ?? "";
      const v = await this.view(gid).catch(() => null);
      if (!v) return this.say(a.roomId, "I can't reach Paseo just now. Try again in a minute.");
      return this.post(a.roomId, answer(v, text, this.d.backend.now(), this.d.currency));
    }
    if (a.payload.tag !== "ActionTriggered") return;
    const parsed = parseAction(a.payload.value.actionId);
    if (!parsed || parsed.kind === "dismiss") return;
    if (parsed.kind === "page") return this.d.openPage(parsed.gameId, parsed.sid);
    if (parsed.kind === "rollcall") {
      const ok = await this.d.rollcall(parsed.sid, parsed.signal);
      return this.say(a.roomId, ok ? `Told everyone: ${SIGNAL_WORDS[parsed.signal].toLowerCase()}.` : "That didn't reach the others. Try again from the page.");
    }
    const v = await this.view(parsed.gameId).catch(() => null);
    if (!v) return this.say(a.roomId, "I can't reach Paseo just now. Try again in a minute.");
    const step = v.steps.find((s) => s.id === parsed.step);
    if (!step || (parsed.sid !== (v.session?.id ?? 0) && parsed.step !== "collect")) {
      return this.post(a.roomId, { key: "moved", text: `That button is out of date: ${v.headline.toLowerCase()}. Here's what you can do now.`, alt: v.headline, actions: answer(v, "", this.d.backend.now()).actions });
    }
    if (step.id === "open") return this.d.openPage(parsed.gameId, parsed.sid);
    if (needsConfirm(step) && !parsed.confirmed) return this.post(a.roomId, confirmCard(v, step, this.d.currency));
    const busyKey = `${step.id}:${parsed.sid}`;
    if (this.busy.has(busyKey)) return;
    this.busy.add(busyKey);
    try {
      await this.act(a.roomId, v, step);
    } finally {
      this.busy.delete(busyKey);
    }
  }

  private async act(roomId: string, v: WeekView, step: Step) {
    const sid = v.session?.id ?? 0;
    let call: Call;
    switch (step.id) {
      case "enter": {
        const nick = this.d.nick().slice(0, 24) || "Player";
        if (v.game.personOnly) {
          const pr = await this.d.provePerson();
          if (!pr.ok) return this.say(roomId, `${pr.why} Nothing was sent.`);
          call = { fn: "enterAsPerson", sid, nick, level: 3, fee: v.game.fee, proof: pr.request };
        } else call = { fn: "enter", sid, nick, level: 3, fee: v.game.fee };
        break;
      }
      case "collect": call = { fn: "withdraw" }; break;
      case "leave": case "close": case "draw": case "settle": case "cancel": call = { fn: step.id, sid }; break;
      default: return;
    }
    try {
      const prepared = await this.d.backend.prepare(call);
      await this.say(roomId, "Check the Polkadot app to approve it.");
      await this.d.backend.send(prepared);
      const after = await this.view(v.game.id).catch(() => v);
      await this.say(roomId, doneWords(step.id, after ?? v, this.d.currency));
      await this.tick();
    } catch (e) {
      const why = e instanceof ChainError ? (e as CE).message : "Something went wrong, so nothing changed.";
      const sent = e instanceof ChainError && !(e as CE).nothingSent ? "" : " Nothing was sent.";
      await this.say(roomId, `${why}${why.includes("Nothing was sent") || why.includes("nothing was sent") ? "" : sent}`);
    }
  }
}
