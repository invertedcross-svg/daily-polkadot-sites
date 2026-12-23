// The chat's engine. It looks at the contract, posts each event once, offers what applies now, and
// runs what the person picks. What it says and offers comes from a Script (script.ts). Everything it
// touches comes in through Deps, so the tests drive it with the fakes.

import { ChainError, toChainError, type Failure, type Sent } from "../chain/errors.ts";
import type { Call, Contract } from "../chain/ports.ts";
import type { Log } from "./log.ts";
import { pick, type Option } from "./text.ts";

/** One change worth one message. */
export interface Happening {
  /** Unique within its room, and the same every time this event is seen. */
  key: string;
  text: string;
  /** Still worth saying when the bot hears of it late (new, or the app had stopped it). */
  catchUp: boolean;
  /** Also a notification. Only for something the person asked to hear about. */
  notify?: string;
}

/** One room as it should be now. */
export interface RoomView {
  /** Names the room for good: the same source is always the same room. */
  source: string;
  name: string;
  events: Happening[];
  options: Option[];
}

export type Reply =
  | { say: string }
  /**
   * A contract call. With `review`, the bot posts it with a yes and a no, and sends after the yes:
   * always give one when money moves or something is given up. Without, the call only records what
   * the person just said (a vote, a log line), so their message is itself the yes.
   */
  | {
    call: Call;
    review?: string;
    /** Said once it has landed. */
    done: string | (() => Promise<string>);
    /** Said first when it fails, in place of the usual line about what was sent. */
    failed?(sent: Sent): string;
    /** The event that `done` already tells. */
    tells?: string;
  };

export interface Script {
  /** The rooms this person should have, from the contract as it is now. */
  look(contract: Contract, me: string): Promise<RoomView[]>;
  /** An option the person picked. It is one of `room.options`, so it applies now. */
  act(contract: Contract, me: string, room: RoomView, option: Option): Promise<Reply>;
  /** A typed message that picks no option. Never leave one without an answer. */
  read(contract: Contract, me: string, room: RoomView, text: string): Promise<Reply>;
  words: Words;
}

/** The lines the engine itself needs. */
export interface Words {
  /** The line above the numbered options. */
  ask: string;
  yes: string;
  no: string;
  /** Shown when the person says no. */
  dropped: string;
  /** After the yes, while the app asks for approval. */
  sending: string;
  /** An answer to an option that no longer applies. */
  expired: string;
  /** A call is already waiting for approval in this room. */
  busy: string;
  offline: string;
  /** It landed, and the reading after it failed. */
  landed: string;
  noAccount: string;
  failure(failure: Failure, sent: Sent, first?: string): string;
}

export interface Deps {
  script: Script;
  contract(): Promise<Contract>;
  /** False when no approval can be asked for from here. Then the page opens instead. */
  canSign(): boolean;
  openPage(): Promise<unknown>;
  registerRoom(source: string, name: string): Promise<string>;
  /** Sends a message with its options, as text or as a card. */
  post(roomId: string, text: string, options: readonly Option[]): Promise<void>;
  notify(text: string): Promise<unknown>;
  store: { get<T>(key: string): Promise<T | null>; set(key: string, value: unknown): Promise<void> };
  /** Include the contract's address: a new contract starts its ids from 1 again. */
  memoryKey: string;
  log: Log;
}

/** What must survive a restart. The app may stop the worker whenever its room is closed. */
export interface Memory {
  /** Room source to room id. */
  rooms: Record<string, string>;
  /** "<source> <event key>" to when it was posted, or passed over. */
  posted: Record<string, number>;
  /** Room id to the options its last message showed, so a number means what the person saw. */
  offers: Record<string, Option[]>;
}

const YES = "confirm:yes";
const NO = "confirm:no";
/** Seconds a question stays open. News for its room waits, or a typed "1" would answer the news instead. */
const QUESTION = 300;
/** The menu comes back after this many answers without it. */
const MENU_EVERY = 6;
const record = (x: unknown): [string, unknown][] => (typeof x === "object" && x !== null ? Object.entries(x) : []);
const isOption = (o: unknown): o is Option => typeof (o as Option | null)?.id === "string" && typeof (o as Option).title === "string";

/** Memory read back from storage, with anything malformed left out. */
export function loadMemory(x: unknown): Memory {
  const m = (x ?? {}) as Partial<Record<keyof Memory, unknown>>;
  return {
    rooms: Object.fromEntries(record(m.rooms).filter((e): e is [string, string] => typeof e[1] === "string" && e[1] !== "")),
    posted: Object.fromEntries(record(m.posted).filter((e): e is [string, number] => typeof e[1] === "number")),
    offers: Object.fromEntries(record(m.offers).filter((e): e is [string, Option[]] => Array.isArray(e[1]) && e[1].every(isOption))),
  };
}

type Waiting = Extract<Reply, { call: Call }>;

export class Bot {
  memory: Memory = loadMemory(null);
  /** How many rooms the last look found. */
  seen = 0;
  private d: Deps;
  private looked = new Set<string>(); // rooms looked at since the worker started
  private saving: Promise<void> = Promise.resolve();
  private waiting = new Map<string, Waiting & { at: number }>(); // room id to the call its yes would send
  private busy = new Set<string>();
  private left = new Map<string, number>(); // room id to how many messages went out without the menu

  constructor(d: Deps) { this.d = d; }

  /** `home`: the worker's own room, when the script acts there (HOME.acts), so it answers before anyone signs in. */
  async start(home?: { source: string; id: string }) {
    this.memory = loadMemory(await this.d.store.get(this.d.memoryKey).catch(() => null));
    if (home) this.memory.rooms[home.source] = home.id;
  }

  /** Saves go through one chain, so an older one never lands on top of a newer one. */
  private save(): Promise<void> {
    const copy = structuredClone(this.memory);
    this.saving = this.saving.then(() => this.d.store.set(this.d.memoryKey, copy)).catch((e: unknown) => this.d.log.note("save", e));
    return this.saving;
  }

  /**
   * Posts a message with what can be done next. After a plain answer, a menu that has not changed is
   * left out, because the person has just seen it: its numbers go on working. It comes back every few
   * messages, and for "?".
   */
  private async post(roomId: string, text: string, options: readonly Option[], plain = false) {
    const same = plain && JSON.stringify(this.memory.offers[roomId] ?? []) === JSON.stringify(options), left = this.left.get(roomId) ?? 0;
    const hide = same && options.length > 0 && left < MENU_EVERY;
    await this.d.post(roomId, text, hide ? [] : options);
    this.left.set(roomId, hide ? left + 1 : 0);
    this.memory.offers[roomId] = [...options];
    await this.save(); // right after each message, so a restart never repeats one
  }

  private async room(view: RoomView): Promise<string> {
    const known = this.memory.rooms[view.source];
    if (known) return known;
    const id = await this.d.registerRoom(view.source, view.name);
    this.memory.rooms[view.source] = id;
    await this.save();
    return id;
  }

  /** One look at the contract: posts what changed since the last one. */
  async tick(): Promise<void> {
    const contract = await this.d.contract();
    const me = contract.me();
    if (!me) { this.seen = 0; return; }
    const views = await this.d.script.look(contract, me);
    for (const view of views) {
      try { await this.tell(view, contract.now()); } catch (e) { this.d.log.note(view.source, e); }
    }
    this.seen = views.length;
  }

  private async tell(view: RoomView, now: number): Promise<void> {
    const first = !(view.source in this.memory.rooms);
    const roomId = await this.room(view);
    if (this.busy.has(roomId) || now - (this.waiting.get(roomId)?.at ?? -QUESTION) < QUESTION) return;
    this.waiting.delete(roomId);
    const late = !this.looked.has(view.source);
    for (const e of view.events) {
      const key = `${view.source} ${e.key}`;
      if (key in this.memory.posted) continue;
      this.memory.posted[key] = now;
      if ((first || late) && !e.catchUp) continue; // marked as said, so a late start does not replay the past
      try { await this.post(roomId, e.text, view.options); } catch (err) { delete this.memory.posted[key]; throw err; }
      // Never on a late look: the moment has passed, and the permission prompt would cover the page.
      if (e.notify && !first && !late) void this.d.notify(e.notify).catch((err: unknown) => this.d.log.note("notify", err));
    }
    this.looked.add(view.source);
    await this.save();
  }

  /** A typed message. */
  onText(roomId: string, text: string): Promise<void> {
    return this.answer(roomId, (offers) => pick(text, offers), text);
  }

  /** A pressed button. */
  onPress(roomId: string, optionId: string): Promise<void> {
    return this.answer(roomId, (offers) => offers.find((o) => o.id === optionId) ?? { id: optionId, title: "" }, "");
  }

  private async answer(roomId: string, choose: (offers: readonly Option[]) => Option | null, text: string): Promise<void> {
    const { script, log } = this.d;
    const source = Object.entries(this.memory.rooms).find(([, id]) => id === roomId)?.[0];
    if (source === undefined) return;
    if (this.busy.has(roomId)) return this.d.post(roomId, script.words.busy, []);
    const option = choose(this.memory.offers[roomId] ?? []);
    const asked = this.waiting.get(roomId);
    this.waiting.delete(roomId); // any answer closes the question
    this.busy.add(roomId);
    let room: RoomView | undefined;
    try {
      const contract = await this.d.contract();
      const me = contract.me();
      if (!me) return await this.post(roomId, script.words.noAccount, []);
      room = (await script.look(contract, me)).find((v) => v.source === source);
      if (!room) return await this.post(roomId, script.words.expired, []);
      if (option?.id === NO) return await this.post(roomId, script.words.dropped, room.options);
      if (option?.id === YES) return asked ? await this.run(contract, me, roomId, room, asked) : await this.post(roomId, script.words.expired, room.options);
      const current = option && room.options.find((o) => o.id === option.id);
      if (option && !current) return await this.post(roomId, script.words.expired, room.options);
      const reply = current ? await script.act(contract, me, room, current) : await script.read(contract, me, room, text);
      if ("say" in reply) return await this.post(roomId, reply.say, (await this.again(contract, me, room)).options, text.trim() !== "?"); // an answer can change what applies
      if (!this.d.canSign()) {
        await this.post(roomId, script.words.noAccount, room.options);
        await this.d.openPage();
        return;
      }
      if (reply.review === undefined) return await this.run(contract, me, roomId, room, reply);
      await contract.prepare(reply.call); // a call that would fail never gets as far as the question
      await this.post(roomId, reply.review, [{ id: YES, title: script.words.yes }, { id: NO, title: script.words.no }]);
      this.waiting.set(roomId, { ...reply, at: contract.now() });
    } catch (e) {
      const known = toChainError(e);
      if (!(e instanceof ChainError)) log.note("answer", e);
      await this.post(roomId, room ? script.words.failure(known.failure, known.sent) : script.words.offline, room?.options ?? []);
    } finally {
      this.busy.delete(roomId);
    }
  }

  private async run(contract: Contract, me: string, roomId: string, room: RoomView, w: Pick<Waiting, "call" | "done" | "tells" | "failed">): Promise<void> {
    const prepared = await contract.prepare(w.call); // again, because state may have moved since the question
    await this.post(roomId, this.d.script.words.sending, []);
    try { await contract.send(prepared); } catch (e) {
      if (!w.failed) throw e;
      const known = toChainError(e);
      return this.post(roomId, this.d.script.words.failure(known.failure, known.sent, w.failed(known.sent)), room.options);
    }
    if (w.tells) this.memory.posted[`${room.source} ${w.tells}`] = contract.now();
    // The call has landed: from here on, trouble with a read must not read as a failed call.
    const done = typeof w.done === "string" ? w.done : await w.done().catch(() => this.d.script.words.landed);
    await this.post(roomId, done, (await this.again(contract, me, room)).options);
  }

  /** The room as it is now, or as it was when it cannot be read. */
  private again(contract: Contract, me: string, room: RoomView): Promise<RoomView> {
    return this.d.script.look(contract, me).then((v) => v.find((x) => x.source === room.source) ?? room, () => room);
  }
}
