// The product chat's engine: one room per job, a post whenever it becomes someone's move, buttons
// that sign in the Polkadot app, and an answer to anything typed. Everything it touches comes in
// through Deps, so logic.test.ts drives it with the demo contract and a fake chat.

import type { Backend } from "../chain/types.ts";
import { ChainError } from "../chain/types.ts";
import { callFor } from "../state/calls.ts";
import type { KeyRing, KV } from "../state/keys.ts";
import { loadView } from "../state/load.ts";
import type { Act, JobView } from "../state/view.ts";
import { answer, confirmCard, doneWords, emptyMemory, flagConfirm, flagPicker, needsConfirm, newPosts, parseAction, roomSource, type Memory, type Post } from "./logic.ts";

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

export interface Deps {
  chat: ChatLike;
  backend: Backend;
  store: KV;
  keys: KeyRing;
  icon: string;
  tz?: string;
  /** The person's name for a lock made from the room (their app username). */
  nick(): string | null;
  openPage(jobId: number): Promise<void>;
  remind?(text: string, at: number, jobId: number): Promise<void>;
  /** What the room says before the app asks for an approval. */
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

  /** Writes go through one promise chain so they never interleave (as Mandate's worker does). */
  private save() {
    const snap = JSON.parse(JSON.stringify(this.mem)) as Memory;
    this.saving = this.saving.then(() => this.d.store.set("chat-memory", snap)).catch(() => undefined);
    return this.saving;
  }

  private view(id: number) { return loadView(this.d.backend, id, this.d.keys, this.d.tz); }

  /** Jobs this person is in, plus jobs opened from a link on this device. */
  async jobs(): Promise<number[]> {
    const me = this.d.backend.me();
    const mine = me ? await this.d.backend.jobsOf(me).catch(() => [] as number[]) : [];
    const followed = await this.d.keys.followed();
    return [...new Set([...mine, ...followed])].sort((a, b) => a - b).slice(-20);
  }

  async room(v: JobView): Promise<string> {
    const key = String(v.job.id);
    const known = this.mem.rooms[key];
    if (known) return known;
    const r = await this.d.chat.registerRoom({ roomIdSource: roomSource(v.job.id), name: v.title.slice(0, 60), icon: this.d.icon, config: { productSource: false, reactionDetails: false, reportSeen: false } });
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

  /** One look at every job: post what changed since last time. */
  async tick() {
    const now = this.d.backend.now();
    for (const id of await this.jobs()) {
      let v: JobView | null;
      try { v = await this.view(id); } catch { continue; } // Paseo unreachable: next time
      if (!v || v.role === "visitor") continue;
      const posts = newPosts(v, this.mem, now);
      if (!posts.length) { await this.save(); continue; }
      const roomId = await this.room(v);
      for (const p of posts) {
        await this.post(roomId, p);
        this.mem.posted[p.key] = now;
        await this.save(); // so a restart doesn't say it twice
      }
      // A reminder from the app: a day before the clock that's this person's runs out, or, for the
      // freelancer waiting on a review, when it ends and the money is hers to collect.
      const c = v.clock;
      if (c && !c.over && this.d.remind && v.role !== "invitee") {
        const mine = (c.whose === "client") === (v.role === "client");
        const at = mine ? c.end - 86_400 : v.role === "freelancer" ? c.end + 60 : 0;
        const key = `${id}:remind:${c.end}`;
        if (at > now && !this.mem.posted[key]) {
          this.mem.posted[key] = now;
          void this.d.remind(mine ? `${v.title}: ${c.label}. ${c.then}` : `${v.title}: the review time is over. Collect what's yours.`, at, id).catch(() => undefined);
        }
      }
      await this.save();
    }
  }

  private jobOfRoom(roomId: string): number | null {
    for (const [j, r] of Object.entries(this.mem.rooms)) if (r === roomId) return Number(j);
    return null;
  }

  async onAction(a: Received) {
    const id = this.jobOfRoom(a.roomId);
    if (id === null) return;
    if (a.payload.tag === "MessagePosted") {
      const text = a.payload.value.value?.text ?? "";
      const v = await this.view(id).catch(() => null);
      if (!v) return this.say(a.roomId, "I can't reach Paseo just now. Try again in a minute.");
      return this.post(a.roomId, answer(v, text, this.d.backend.now()));
    }
    if (a.payload.tag !== "ActionTriggered") return;
    const p = parseAction(a.payload.value.actionId);
    if (!p || p.kind === "dismiss") return;
    if (p.kind === "page") return this.d.openPage(p.jobId);
    const v = await this.view(p.jobId).catch(() => null);
    if (!v) return this.say(a.roomId, "I can't reach Paseo just now. Try again in a minute.");
    if (p.stamp !== v.trail.length) {
      return this.post(a.roomId, { key: "moved", text: `That button is out of date: ${v.status.charAt(0).toLowerCase()}${v.status.slice(1)}. Here's what you can do now.`, alt: v.status, actions: answer(v, "", this.d.backend.now()).actions });
    }
    if (p.kind === "flag") {
      const act = v.acts.find((x) => x.id === "flag");
      if (!act) return this.say(a.roomId, "That isn't open to you just now.");
      if (!p.confirmed) return this.post(a.roomId, flagConfirm(v, p.item));
      return this.run(a.roomId, v, act, p.item);
    }
    if (p.act === "remind") return this.remindNow(a.roomId, v);
    const act = v.acts.find((x) => x.id === p.act);
    if (!act) return this.say(a.roomId, "That isn't open to you just now.");
    if (act.id === "flag") return this.post(a.roomId, flagPicker(v));
    if (needsConfirm(act) && !p.confirmed) return this.post(a.roomId, confirmCard(v, act));
    return this.run(a.roomId, v, act);
  }

  private async remindNow(roomId: string, v: JobView) {
    const c = v.clock;
    if (!c || c.over || !this.d.remind) return this.say(roomId, "There's no clock to remind you about just now.");
    const at = Math.max(this.d.backend.now() + 60, c.end - 86_400);
    await this.d.remind(`${v.title}: ${c.label}. ${c.then}`, at, v.job.id);
    return this.say(roomId, "I'll remind you a day before it runs out.");
  }

  private async run(roomId: string, v: JobView, act: Act, item?: number) {
    const busyKey = `${act.id}:${v.job.id}`;
    if (this.busy.has(busyKey)) return;
    this.busy.add(busyKey);
    try {
      const call = await callFor(act.id, v, this.d.keys, { item, clientName: this.d.nick() ?? undefined, tz: this.d.tz });
      const prepared = await this.d.backend.prepare(call);
      await this.say(roomId, this.d.approveLine ?? "Check the Polkadot app to approve it.");
      await this.d.backend.send(prepared);
      const after = (await this.view(v.job.id).catch(() => null)) ?? v;
      await this.say(roomId, doneWords(act.id, after));
      // The post for the new step is already said by doneWords: mark it so tick() doesn't repeat it.
      this.mem.posted[`${v.job.id}:t${after.trail.length - 1}`] = this.d.backend.now();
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
