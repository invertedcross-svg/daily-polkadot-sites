// The quiz chat's engine: one room per quiz this person hosts or plays, drawn by the bot inside
// their own Polkadot app, so a team's room is theirs alone. It reads the chain on a timer, posts
// each change once (logic.ts says what), and answers what people type: "4 Ulaanbaatar" goes on
// the team's working sheet (the same one the page shows), "hand in" seals it to the host's key and
// sends it for approval, a number picks one of the options the room last showed. Everything it
// touches comes in through Deps, so bot.test.ts drives it with the in-memory chain and a fake chat.

import { ChainError, type Backend, type Call, type Hex, type Quiz } from "../chain/types.ts";
import { commitSalt, commitment, fitsSheet, fromHex, sealSheet, toHex } from "../domain/seal.ts";
import {
  MAX_QUIZZES, applyEdits, cantEdit, choose, cleanAlt, decide, draftKey, editReply, emptyMemory, filledCount, handedIn, handedInText,
  helpText, hostHelp, hostProgress, loadMemory, normDraft, optionsFor, optionsText, prune, quizEvents, quizOfSource, readMessage,
  roleOf, roomName, roomSource, sheetText, worthARoom, writing, type Memory, type Option,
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
  /** Where the bot keeps what it has said (keyed by contract in main.ts, since a new contract numbers quizzes from 1 again). */
  memoryKey?: string;
  /** This person's 32-byte secret for sealed sheets: sealSeed() in host.ts, the same as the page's. */
  teamSecret(): Promise<Uint8Array>;
  random(n: number): Uint8Array;
  /** Whether an approval can be asked for from here; when not, the quiz page is opened instead. */
  canSign?(): boolean;
  openPage?(quiz: number): Promise<void>;
  notify?(n: { text: string; quiz: number }): Promise<void>;
}

const short = (e: unknown) => (e instanceof Error ? e.message : typeof e === "string" ? e : "unknown").slice(0, 160);

export class Bot {
  mem: Memory = emptyMemory();
  /** Quizzes with a room (for the status room). */
  seen = 0;
  /** Problems the loop got past, for the status room. */
  lastProblem: string | null = null;
  private ticks = 0;
  private writes: Promise<void> = Promise.resolve();
  private busy = new Set<string>();

  constructor(private d: Deps) {}

  private get key() { return this.d.memoryKey ?? "chat-memory"; }

  async start() {
    this.mem = loadMemory(await this.d.store.get<unknown>(this.key).catch(() => null));
  }

  /** Every write goes through one chain, so saves never interleave. */
  private write(k: string, v: unknown): Promise<void> {
    this.writes = this.writes.then(() => this.d.store.set(k, v)).catch((e) => { this.lastProblem = `saving: ${short(e)}`; });
    return this.writes;
  }

  private save() { return this.write(this.key, JSON.parse(JSON.stringify(this.mem)) as unknown); }

  private srcOf(roomId: string) {
    return Object.entries(this.mem.rooms).find(([, r]) => r === roomId)?.[0] ?? null;
  }

  async room(q: Quiz): Promise<string> {
    const src = roomSource(q.id);
    const known = this.mem.rooms[src];
    if (known) return known;
    const got = await this.d.chat.registerRoom({ roomIdSource: src, name: roomName(q) });
    this.mem.rooms[src] = got.roomId;
    await this.save();
    return got.roomId;
  }

  /** Posts a line with the options that apply now, and remembers those options for a typed number. */
  private async post(roomId: string, text: string, options: Option[]) {
    await this.d.chat.sendText(roomId, optionsText(text, options), cleanAlt(text));
    this.mem.offers[roomId] = options;
    await this.save();
  }

  private async owedOf(b: Backend, me: string) {
    return b.owed(me).catch(() => 0n);
  }

  private async draft(q: Quiz, round: number): Promise<{ draft: string[]; stored: boolean }> {
    const raw = await this.d.store.get<unknown>(draftKey(q.id, round)).catch(() => null);
    return { draft: normDraft(raw, q.questions), stored: Array.isArray(raw) };
  }

  // ------------------------------------------------------------ the look on a timer

  async tick() {
    const b = await this.d.backend();
    const me = b.me();
    if (!me) { this.seen = 0; return; }
    const now = b.now();
    const startup = this.ticks === 0;
    const list = await b.mine(me, MAX_QUIZZES);
    const owed = await this.owedOf(b, me);
    const kept = new Set<number>();
    for (const q of list) {
      if (!worthARoom(q, now, roomSource(q.id) in this.mem.rooms)) continue;
      kept.add(q.id);
      try { await this.quizTick(b, q, me, now, owed, startup); } catch (e) { this.lastProblem = `quiz ${q.id}: ${short(e)}`; }
    }
    this.seen = kept.size;
    this.mem = prune(this.mem, kept, now);
    this.ticks++;
    await this.save();
  }

  /** Posts what changed in one quiz. Returns how many messages went out. */
  private async quizTick(b: Backend, q: Quiz, me: string, now: number, owed: bigint, startup: boolean): Promise<number> {
    const role = roleOf(q, me);
    if (!role.team && !role.host) return 0;
    let filled: number | null = null;
    if (role.team && writing(q)) {
      const d = await this.draft(q, q.currentRound);
      filled = d.stored ? filledCount(d.draft) : null;
    }
    const first = !(String(q.id) in this.mem.seen);
    const { post, quiet } = choose(q.id, quizEvents(q, me, { filled, owed }), this.mem.posted, first);
    let sent = 0;
    for (const e of post) {
      const roomId = await this.room(q);
      await this.post(roomId, e.text, optionsFor(q, me, owed));
      this.mem.posted[`${q.id}:${e.key}`] = now;
      await this.save();
      sent++;
      // Never at start-up (a restart, or the page opening the worker in a browser), never on first
      // sight, and never for a moment already past (the phone slept through it).
      if (e.notify && e.catchUp && !first && !startup && this.d.notify) void this.d.notify({ text: e.notify, quiz: q.id }).catch(() => undefined);
    }
    for (const k of quiet) this.mem.posted[k] ??= now;
    if (role.host) {
      const p = hostProgress(q, now, this.mem.progress[q.id]);
      if (p.next) this.mem.progress[q.id] = p.next;
      else delete this.mem.progress[q.id];
      if (p.text) {
        await this.post(await this.room(q), p.text, optionsFor(q, me, owed));
        sent++;
      }
    }
    this.mem.seen[q.id] ??= now;
    if (first) await this.room(q); // a quiz seen for the first time always gets its room
    return sent;
  }

  // ------------------------------------------------------------ what people type

  async onText(roomId: string, text: string): Promise<void> {
    const src = this.srcOf(roomId);
    const id = src === null ? null : quizOfSource(src);
    if (id === null) return;
    let b: Backend;
    let q: Quiz;
    try {
      b = await this.d.backend();
      q = await b.quiz(id);
    } catch {
      return this.d.chat.sendText(roomId, "I can't reach Paseo just now. Try again in a minute.", "I can't reach Paseo just now.");
    }
    const me = b.me();
    if (!me) return this.d.chat.sendText(roomId, "Open Pens Down once and sign in, then write here again.", "Open Pens Down once and sign in.");
    const owed = await this.owedOf(b, me);
    const reply = (line: string) => this.post(roomId, line, optionsFor(q, me, owed));
    const role = roleOf(q, me);
    const intent = readMessage(text, q, this.mem.offers[roomId] ?? []);
    switch (intent.kind) {
      case "help": return reply(helpText(q, role));
      case "noOption": return reply(`There's no option ${intent.n} just now.${role.team && writing(q) ? " To answer a question, write its number and the answer, like 4 Ulaanbaatar." : ""}`);
      case "sheet": return this.act(roomId, b, q, me, owed, { id: "sheet", title: "" });
      case "handin": return this.act(roomId, b, q, me, owed, { id: `handin:${q.currentRound}`, title: "" });
      case "option": return this.act(roomId, b, q, me, owed, intent.option);
      case "edit": {
        if (!role.team || !writing(q)) return reply(cantEdit(q, role));
        const r = q.currentRound;
        const { draft } = await this.draft(q, r);
        const e = applyEdits(draft, intent.cmds);
        await this.write(draftKey(q.id, r), e.draft);
        await reply(editReply(e, q.questions, handedIn(q, r, role.team.index)));
        if (intent.handIn) return this.handIn(roomId, b, q, me, owed, r);
        return;
      }
    }
  }

  /** An option the person picked (by number or words), checked against the quiz as it is now. */
  private async act(roomId: string, b: Backend, q: Quiz, me: string, owed: bigint, option: Option): Promise<void> {
    const d = decide(option, q, me, owed);
    const reply = (line: string) => this.post(roomId, line, optionsFor(q, me, owed));
    switch (d.kind) {
      case "say": return reply(d.text);
      case "sheet": {
        const role = roleOf(q, me);
        if (!role.team) return reply(hostHelp());
        if (q.currentRound === 0) return reply(cantEdit(q, role));
        const r = q.currentRound;
        const { draft } = await this.draft(q, r);
        return reply(sheetText(r, draft, handedIn(q, r, role.team.index), writing(q)));
      }
      case "handin": return this.handIn(roomId, b, q, me, owed, d.round);
      case "call": return this.run(roomId, b, q, me, d.call, d.asking, d.done);
    }
  }

  /** Seals the working sheet to the host's key and sends it for approval. */
  private async handIn(roomId: string, b: Backend, q: Quiz, me: string, owed: bigint, round: number): Promise<void> {
    const reply = (line: string) => this.post(roomId, line, optionsFor(q, me, owed));
    const { draft } = await this.draft(q, round);
    const filled = filledCount(draft);
    if (filled === 0) return reply("Your sheet is empty. Write answers first, like 4 Ulaanbaatar.");
    if (!fitsSheet(draft)) return reply("This sheet is too long to seal. Shorten a few answers, then hand in again.");
    const hostPublic = fromHex(q.hostKey);
    if (hostPublic.length !== 32) return reply("The host's key is missing, so the sheet can't be sealed. Ask the host to check the quiz page.");
    const go = async (secret: Uint8Array): Promise<Call> => {
      const sheet = toHex(sealSheet({ quiz: q.id, round, answers: draft }, secret, hostPublic, this.d.random(24))) as Hex;
      return { fn: "handIn", quiz: q.id, round, sheet, commitment: commitment(q.id, round, me, draft, commitSalt(secret, q.id, round)) };
    };
    let call: Call;
    try { call = await go(await this.d.teamSecret()); } catch (e) {
      this.lastProblem = `sealing: ${short(e)}`;
      return reply("I couldn't seal your sheet just now, so nothing was sent. Try again, or hand in on the quiz page.");
    }
    await this.run(roomId, b, q, me, call, `Approve handing in round ${round} in the Polkadot app.`, handedInText(round, filled, q.questions), `${q.id}:t:in:${round}`);
  }

  /**
   * Prepares and sends a call with the person's Pens Down account (the app shows its approval
   * prompt), then posts what changed. `doneKey` marks the event the done line stands for.
   */
  private async run(roomId: string, b: Backend, q: Quiz, me: string, call: Call, asking: string, done: string, doneKey?: string): Promise<void> {
    const busyKey = `${roomId}:${call.fn}`;
    if (this.busy.has(busyKey)) return this.d.chat.sendText(roomId, "I'm still waiting for your approval in the Polkadot app.", "Waiting for your approval.");
    if (this.d.canSign && !this.d.canSign()) {
      await this.post(roomId, "I can't ask for your approval from here yet, so I'm opening Pens Down. Do it there and I'll post here when it's done.", optionsFor(q, me, await this.owedOf(b, me)));
      await this.d.openPage?.(q.id).catch(() => undefined);
      return;
    }
    this.busy.add(busyKey);
    try {
      const prepared = await b.prepare(call);
      await this.d.chat.sendText(roomId, asking, cleanAlt(asking));
      await b.send(prepared);
      if (doneKey) { this.mem.posted[doneKey] = b.now(); await this.save(); }
      const fresh = await b.quiz(q.id).catch(() => q);
      const owed = await this.owedOf(b, me);
      // The change itself (round open, pens down) is usually an event the room would post anyway.
      const sent = doneKey ? 0 : await this.quizTick(b, fresh, me, b.now(), owed, false).catch(() => 0);
      if (!sent) await this.post(roomId, done, optionsFor(fresh, me, owed));
    } catch (e) {
      const why = e instanceof ChainError ? e.message : "Something went wrong, so nothing changed.";
      const tail = e instanceof ChainError && e.nothingSent && !/nothing (was sent|changed)/i.test(why) ? " Nothing was sent." : "";
      if (!(e instanceof ChainError)) this.lastProblem = `${call.fn}: ${short(e)}`;
      const latest = await b.quiz(q.id).catch(() => q);
      await this.post(roomId, `${why}${tail}`, optionsFor(latest, me, await this.owedOf(b, me)));
    } finally {
      this.busy.delete(busyKey);
    }
  }
}
