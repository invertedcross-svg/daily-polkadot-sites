// What every screen reads: things for sale from the contract, their posters from Bulletin, and the
// one thing only this phone knows, what its owner offered.

import { listCall, offerCall, openCall, readFull, readOwed, readSelling, readWanting, type Full, type Listed } from "../chain/bestoffer.ts";
import type { Clock } from "../chain/clock.ts";
import { ChainError, toChainError, type Failure } from "../chain/errors.ts";
import type { Call, Contract, Files, Hex, KV } from "../chain/ports.ts";
import { fits, type Seen } from "../domain/lot.ts";
import { packPoster, tidy, unpackPoster, type Poster } from "../domain/poster.ts";
import { NAME_MAX, commitOf, roundFor, secondOf, shut, unshut, type Inside } from "../domain/seal.ts";
import { createStore } from "./store.ts";

export interface Deps {
  sample: boolean;
  /** Reads without asking anyone. */
  reader(): Promise<Contract>;
  /** The contract with the person's account. It may prompt. */
  signer(): Promise<Contract>;
  kv: KV;
  files: Files;
  clock: Clock;
  username(): Promise<string | null>;
  random(bytes: number): Uint8Array;
}
export interface Mine { amount: bigint; salt: Hex; name: string }
export interface View {
  me: string | null;
  now: number;
  /** The thing on screen. "gone": the contract has no such number. */
  full: Full | "gone" | null;
  /** What this phone's owner offered for it. */
  mine: Mine | null;
  /** The offers, once the clock has opened them. Null before. */
  seen: Seen[] | null;
  selling: Listed[] | null;
  wanting: Listed[] | null;
  owed: bigint;
  trouble: Failure | null;
}
export interface Draft { name: string; by: string; note: string; place: string; floor: bigint; hold: bigint; opensAt: number; collectBy: number }

const kept = (id: number) => `offer:${id}`;
const hex = (b: Uint8Array): Hex => `0x${Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("")}`;

export class World {
  readonly sample: boolean;
  readonly state = createStore<View>({ me: null, now: 0, full: null, mine: null, seen: null, selling: null, wanting: null, owed: 0n, trouble: null });
  private d: Deps;
  private id: number | null = null;
  private posters = new Map<string, Promise<Poster | null>>();
  private opened = new Map<string, Inside | null>();

  constructor(d: Deps) { this.d = d; this.sample = d.sample; }

  private turn(id: number | null): void { if (id !== this.id) { this.id = id; this.state.set({ full: null, mine: null, seen: null }); } }
  /** Reads a thing, and its numbers when they are out. */
  async show(id: number | null): Promise<void> { this.turn(id); await this.look(); }
  /** The same for a screen: it is done once the thing itself is here, and the numbers follow. */
  async put(id: number | null): Promise<void> {
    this.turn(id);
    const full = await this.fetch();
    if (full) void this.reveal(full, this.state.get().now).catch(() => undefined); // the clock can take a while
  }
  /** Reads everything again. It never throws: `trouble` says what is wrong. */
  async look(): Promise<void> {
    const full = await this.fetch();
    if (full) await this.reveal(full, this.state.get().now).catch(() => undefined);
  }
  /** What the chain says now. */
  private async fetch(): Promise<Full | null> {
    const id = this.id;
    try {
      const c = await this.d.reader(), me = c.me();
      const full = id === null ? null : await readFull(c, id).catch((e: unknown) => { if (toChainError(e).failure.code === "reverted") return "gone" as const; throw e; });
      const mine = id === null ? null : await this.mine(id);
      if (this.id !== id) return null;
      const same = this.state.get().full, before = this.state.get().seen;
      // What the chain has written down already shows at once. The rest waits for the clock.
      const told = full && full !== "gone" ? (full.lot.state !== "selling" ? this.read(full, mine, me) : same && same !== "gone" && same.id === full.id ? before : null) : null;
      this.state.set({ me, now: c.now(), full, mine, seen: told, trouble: null });
      if (me) {
        const [selling, wanting, owed] = await Promise.all([readSelling(c, me), readWanting(c, me), readOwed(c, me)]);
        this.state.set({ selling, wanting, owed });
      } else this.state.set({ selling: [], wanting: [], owed: 0n });
      return full === "gone" ? null : full;
    } catch (e) { this.state.set({ trouble: toChainError(e).failure }); return null; }
  }
  /** What a seller has up. */
  async stall(who: string): Promise<Listed[]> { return readSelling(await this.d.reader(), who); }
  async cash(): Promise<bigint | null> { return (await this.d.signer()).cash(); }
  async account(): Promise<string | null> { return (await this.d.signer()).me(); }
  /** The person's address, for a step that needs it. */
  private async signedIn(): Promise<string> {
    const me = await this.account();
    if (!me) throw new ChainError({ code: "no-account" });
    return me;
  }
  /** The second the offers of a thing come open. */
  static opensFor(opensAt: number): number { return secondOf(roundFor(opensAt)); }

  // ---------------------------------------------------------------- posters

  poster(digest: string): Promise<Poster | null> {
    const have = this.posters.get(digest);
    if (have) return have;
    const p = this.d.files.get(digest as Hex).then((b) => (b ? unpackPoster(b) : null)).catch(() => null);
    this.posters.set(digest, p);
    void p.then((x) => { if (!x) this.posters.delete(digest); });
    return p;
  }

  // ---------------------------------------------------------------- opening

  /** Opens every offer with the clock's number, a few at a time so the page stays awake. */
  private async reveal(f: Full, now: number): Promise<void> {
    const { lot, offers, id } = f;
    if (lot.state === "calledoff" || now < World.opensFor(lot.opensAt) || !offers.length) { this.state.set({ seen: null }); return; }
    const known = offers.every((o) => this.opened.has(o.shut)), number = known ? null : await this.d.clock.number(lot.opensAt);
    const own = this.state.get().mine, me = this.state.get().me;
    for (const o of offers) if (!this.opened.has(o.shut) && number) {
      this.opened.set(o.shut, unshut(o.shut, number));
      await new Promise((r) => setTimeout(r, 0));
    }
    const seen = this.read(f, own, me);
    if (this.id !== id) return;
    // Nothing to show when neither the clock nor the chain has told.
    this.state.set({ seen: seen.some((s) => s.amount !== null && s.who !== me) || known || number || lot.state !== "selling" ? seen : null });
  }
  /** Each offer as far as it is known here. Without the clock, a phone can still open its owner's. */
  private read({ id, lot, offers }: Full, own: Mine | null, me: string | null): Seen[] {
    return offers.map((o, i) => {
      const inside = this.opened.get(o.shut) ?? (o.who === me && own ? own : null), ok = fits(id, lot, o, inside);
      return { who: o.who, at: o.at, place: i + 1, amount: ok ? inside.amount : o.open ? o.amount : null, name: ok ? inside.name : "", salt: ok ? inside.salt : null };
    });
  }
  /** The call that writes the open amounts down and moves the money. */
  settling(f: Full, seen: readonly Seen[]): Call {
    return openCall(f.id, seen.filter((s) => s.salt !== null && s.amount !== null && !f.offers[s.place - 1]!.open).map((s) => ({ place: s.place, amount: s.amount!, salt: s.salt! })));
  }

  // ---------------------------------------------------------------- an offer

  async mine(id: number): Promise<Mine | null> {
    const x = (await this.d.kv.get<{ amount?: unknown; salt?: unknown; name?: unknown }>(kept(id)).catch(() => null)) ?? {};
    return typeof x.amount === "string" && /^\d+$/.test(x.amount) && typeof x.salt === "string" ? { amount: BigInt(x.amount), salt: x.salt as Hex, name: typeof x.name === "string" ? x.name : "" } : null;
  }
  /** Locks an amount to the closing second. This phone keeps a copy first: it is the way in if the clock can't be reached. */
  async seal(f: Full, amount: bigint, name: string): Promise<Call> {
    const me = await this.signedIn();
    const inside: Inside = { amount, salt: hex(this.d.random(24)), name: tidy(name, NAME_MAX) };
    await this.d.kv.set(`next:${kept(f.id)}`, { amount: amount.toString(), salt: inside.salt, name: inside.name });
    const sealed = shut(inside, this.d.clock.round(f.lot.opensAt), this.d.random(48), this.d.clock.key);
    return offerCall(f.id, commitOf(f.id, me, inside), sealed, f.lot.hold, !f.offers.some((o) => o.who === me));
  }
  /** The offer is in a block: what this phone kept for it is the one that counts. */
  async sealed(id: number): Promise<void> {
    const next = await this.d.kv.get(`next:${kept(id)}`);
    if (next) await this.d.kv.set(kept(id), next);
    await this.look();
  }
  /** What the person is called on an offer. */
  async name(): Promise<string> {
    const have = await this.d.kv.get<string>("name").catch(() => null);
    return have ?? ((await this.d.username().catch(() => null)) ?? "").split(/[.\s]/)[0]!.slice(0, NAME_MAX);
  }
  setName(name: string): Promise<void> { return this.d.kv.set("name", tidy(name, NAME_MAX)); }

  // ---------------------------------------------------------------- putting something up

  async list(t: Draft, p: Poster): Promise<Call> {
    await this.signedIn(); // before the photo goes up, so nobody stores one and then has no account to list it with
    const bytes = packPoster(p), poster = await this.d.files.put(bytes);
    this.posters.set(poster, Promise.resolve(unpackPoster(bytes)));
    return listCall({ name: t.name, poster, floor: t.floor, hold: t.hold, opensAt: t.opensAt, collectBy: t.collectBy });
  }
  /** The number of the thing this person put up last. */
  async newest(): Promise<number | null> {
    const c = await this.d.reader(), me = c.me();
    return me ? ((await readSelling(c, me))[0]?.id ?? null) : null;
  }
}
