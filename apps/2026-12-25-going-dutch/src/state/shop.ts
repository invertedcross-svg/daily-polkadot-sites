// What the screens see and do: the board, who is in each set, its picture and its files. No DOM. It
// runs the same on Paseo and on the sample.

import { closeCall, collectCall, doubtCall, joinCall, joinedBy, madeBy, postCall, readKey, readPeople, readPost, readShelf, readStanding, roomOf, type Signal } from "../chain/dutch.ts";
import { ChainError, toChainError, type Failure } from "../chain/errors.ts";
import type { Call, Contract, Files, Hex, Live } from "../chain/ports.ts";
import { isDue, keptTill } from "../domain/keep.ts";
import { MAX_PARCEL, readFront, seal, unseal, type File_, type Front } from "../domain/parcel.ts";
import { back, type Person, type Post, type Standing } from "../domain/split.ts";
import { createStore } from "./store.ts";

export interface Parcel {
  /** "gone": nobody keeps it now. "odd": it is not a set at all. */
  file: "looking" | "here" | "gone" | "unreachable" | "odd";
  front: Front | null;
  size: number;
  /** A smaller picture for the row, when there is one. */
  tile?: string;
}
export interface Seen {
  net: "looking" | "ready" | "offline";
  /** Why there is no answer. */
  why?: Failure;
  /** Newest first. */
  list: Post[];
  me: string | null;
  standing: Record<number, Standing>;
  people: Record<number, Person[]>;
  parcels: Record<number, Parcel>;
  /** When the network lets each set's files go. */
  until: Record<number, number>;
  now: number;
  /** Numbers no set has. */
  missing: number[];
}
export type Posting = { at: "idle" } | { at: "sealing" | "file" | "listing" } | { at: "failed"; failure: Failure; sent: "no" | "yes" | "unknown" };
export interface NewSet { title: string; by: string; what: string; bill: string; ask: bigint; first: number; picture: string; files: File_[] }

export interface Ports {
  sample: boolean;
  reader(): Promise<Contract>;
  /** The contract with the person's account. It prompts, so call it from a tap. */
  signer(): Promise<Contract>;
  /** The person asked for another try. */
  again?(): void;
  files: Files;
  /** The open part of a file, when it is known before the file is here. */
  front?(digest: Hex): { front: Front; size: number; tile?: string } | null;
  live: Live<Signal>;
  name(): Promise<string>;
  keepName(name: string): Promise<void>;
}
const LOOKING: Parcel = { file: "looking", front: null, size: 0 };

export class Shop {
  readonly state = createStore<Seen>({ net: "looking", list: [], me: null, standing: {}, people: {}, parcels: {}, until: {}, now: 0, missing: [] });
  readonly posting = createStore<Posting>({ at: "idle" });
  readonly sample: boolean;
  private p: Ports;
  private turn = 0;
  private bytes = new Map<number, Uint8Array>();
  private leave: () => void = () => undefined;
  private watched: number | null = null;

  constructor(p: Ports) { this.p = p; this.sample = p.sample; }

  find(id: number): Post | null { return this.state.get().list.find((x) => x.id === id) ?? null; }
  isMine(p: Post): boolean { return p.maker === this.state.get().me; }
  isIn(id: number): boolean { return this.state.get().standing[id]?.joined === true; }
  /** What waits for this person in every set together. */
  waiting(): { ids: number[]; total: bigint } {
    const { list, standing } = this.state.get(), ids: number[] = [];
    let total = 0n;
    for (const p of list) { const s = standing[p.id], some = s ? back(p, s) : 0n; if (some > 0n) { ids.push(p.id); total += some; } }
    return { ids: ids.slice(0, 40), total };
  }

  /** Reads the board again. */
  async look(): Promise<void> {
    const mine = ++this.turn;
    try {
      const c = await this.p.reader(), me = c.me()?.toLowerCase() ?? null;
      const [shelf, joined, made] = await Promise.all([readShelf(c), me ? joinedBy(c, me) : [], me ? madeBy(c, me) : []]);
      const have = new Set(shelf.map((p) => p.id)), wanted = [...new Set([...joined, ...made, ...(this.watched ? [this.watched] : [])])];
      const older = (await Promise.all(wanted.filter((id) => !have.has(id)).map((id) => readPost(c, id).catch(() => null)))).filter((p): p is Post => p !== null);
      const list = [...shelf, ...older].sort((a, b) => b.id - a.id);
      const standing = me ? Object.fromEntries(await Promise.all(joined.map(async (id) => [id, await readStanding(c, id, me)] as const))) : {};
      const people = this.watched ? { [this.watched]: await readPeople(c, this.watched).catch(() => []) } : {};
      if (mine !== this.turn) return;
      this.state.set((s) => ({ ...s, net: "ready", list, me, standing, now: c.now(), people: { ...s.people, ...people } }));
      void this.pictures();
    } catch (e) { if (mine === this.turn) this.state.set({ net: "offline", why: toChainError(e).failure }); }
  }
  /** Pictures for the rows, two at a time, newest first. */
  private busy = false;
  private async pictures(): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    const next = async (): Promise<void> => { for (;;) { const p = this.state.get().list.find((x) => !this.state.get().parcels[x.id]); if (!p) return; await this.bring(p); } };
    await Promise.all([next(), next()]);
    this.busy = false;
  }
  private set(id: number, parcel: Parcel) { this.state.set((s) => ({ ...s, parcels: { ...s.parcels, [id]: parcel } })); }
  private async bring(p: Post): Promise<void> {
    void this.when(p.id);
    const quick = this.p.front?.(p.file);
    if (quick) { this.set(p.id, { file: "here", ...quick }); return; }
    this.set(p.id, LOOKING);
    try {
      const b = await this.p.files.get(p.file);
      if (!b) { this.set(p.id, { ...LOOKING, file: "gone" }); return; }
      const front = readFront(b);
      if (front) this.bytes.set(p.id, b);
      this.set(p.id, front ? { file: "here", front, size: b.length } : { ...LOOKING, file: "odd" });
    } catch { this.set(p.id, { ...LOOKING, file: "unreachable" }); }
  }
  again(): void { this.p.again?.(); this.state.set((s) => ({ ...s, net: "looking", parcels: Object.fromEntries(Object.entries(s.parcels).filter(([, x]) => x.file === "here")) })); const id = this.watched; this.watched = null; void this.open(id).then(() => this.look()); }

  /** Follows one set while it stands open. */
  async open(id: number | null): Promise<void> {
    if (id === this.watched) return;
    this.leave();
    this.watched = id;
    if (id === null) { this.leave = () => undefined; return; }
    this.leave = this.p.live.subscribe(roomOf(id), () => { void this.look(); });
    try {
      const c = await this.p.reader(), [p, people] = await Promise.all([readPost(c, id), readPeople(c, id)]);
      this.state.set((s) => ({ ...s, net: "ready", now: c.now(), list: [...s.list.filter((x) => x.id !== id), p].sort((a, b) => b.id - a.id), people: { ...s.people, [id]: people } }));
      void this.pictures();
    } catch (e) {
      const f = toChainError(e).failure;
      if (f.code === "reverted") this.state.set((s) => ({ ...s, missing: [...s.missing, id] }));
      else this.state.set({ net: "offline", why: f });
    }
  }

  // ---------------------------------------------------------------- calls

  join(p: Post, name: string): Call { return joinCall(p, name); }
  collect(ids: readonly number[]): Call { return collectCall(ids); }
  doubt(id: number, doubts: boolean): Call { return doubtCall(id, doubts); }
  close(id: number): Call { return closeCall(id); }
  /** After a call of ours is in a block: read it back, and tell the other phones to. */
  async moved(id: number | null): Promise<void> {
    await this.look();
    if (id !== null) void this.p.live.publish(roomOf(id), { kind: "moved" });
  }
  name(): Promise<string> { return this.p.name(); }
  keepName(name: string): Promise<void> { return this.p.keepName(name); }
  signer(): Promise<Contract> { return this.p.signer(); }

  // ---------------------------------------------------------------- files

  /** The whole parcel, checked, or a failure. Called before anyone pays. */
  async fetch(id: number): Promise<Uint8Array> {
    const have = this.bytes.get(id), p = this.find(id);
    if (have) return have;
    const b = p && (await this.p.files.get(p.file).catch(() => null));
    if (!b || !readFront(b)) throw new ChainError({ code: "timeout", during: "files" });
    this.bytes.set(id, b);
    return b;
  }
  /** Asks the network again when it lets a set's files go. */
  private async when(id: number): Promise<void> {
    const p = this.find(id), t = p && (await this.p.files.until(p.file).catch(() => null));
    if (t) this.state.set((s) => ({ ...s, until: { ...s.until, [id]: t.at } }));
  }
  /** Stores the same file again, so it stays two weeks from now. Anyone who has it can. */
  async renew(id: number): Promise<void> {
    const b = await this.fetch(id);
    const c = await this.p.signer();
    await this.p.files.put(b);
    this.state.set((s) => ({ ...s, until: { ...s.until, [id]: keptTill(c.now()) } }));
  }
  /** Whether joining this set stores its files again. Yes when nobody knows how long they have. */
  due(id: number): boolean { const { until, now } = this.state.get(), t = until[id]; return t === undefined || isDue(t, now); }
  /** What everyone who joins does before paying. The answer is false when the files couldn't be stored: they are there today, so that stops nobody. Having no account does. */
  async keepUp(id: number): Promise<boolean> {
    if (!this.due(id)) return true;
    try { await this.renew(id); return true; } catch (e) {
      const { failure } = toChainError(e);
      if (failure.code === "declined" || failure.code === "no-account") throw e;
      return false;
    }
  }
  /** The zip inside, for someone who may have the key. */
  async files(id: number): Promise<Uint8Array<ArrayBuffer>> {
    const b = await this.fetch(id), c = await this.p.reader(), me = c.me() ?? "0x0000000000000000000000000000000000000000";
    const key = await readKey(c, id, me), zip = key && (await unseal(b, key));
    if (!zip) throw new ChainError({ code: "reverted", name: key ? "BadFile" : "NotIn", args: [] });
    return zip;
  }

  /** Two sends: the files, then the set. Returns its number. */
  async post(n: NewSet): Promise<number | null> {
    const at = (x: Posting) => this.posting.set(() => x);
    try {
      at({ at: "sealing" });
      const { bytes, key } = await seal(n.picture, n.files);
      if (bytes.length > MAX_PARCEL) throw new ChainError({ code: "submit", detail: "too big" });
      const c = await this.p.signer(), me = c.me();
      if (!me) throw new ChainError({ code: "no-account" });
      at({ at: "file" });
      const file = await this.p.files.put(bytes);
      at({ at: "listing" });
      const call = postCall({ title: n.title, by: n.by, what: n.what, bill: n.bill, ask: n.ask, first: n.first, file, key });
      const landed = await c.send(await c.prepare(call));
      await this.look();
      const event = landed.events?.find((e) => e.name === "Posted");
      const id = event ? Number(event.args.id) : this.state.get().list.find((x) => x.file === file)?.id ?? null;
      if (id !== null) { this.bytes.set(id, bytes); void this.when(id); }
      at({ at: "idle" });
      return id;
    } catch (e) { const f = toChainError(e); at({ at: "failed", failure: f.failure, sent: f.sent }); return null; }
  }
}
