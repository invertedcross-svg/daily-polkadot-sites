// The demo backend: the FairShake contract's rules, run in memory, so the demo, the screens and
// the tests use exactly the same flows as Paseo. Every rule mirrors FairShake.sol line for line;
// fake.test.ts runs the same scenarios as the Foundry tests to keep them in step.

import { keccak256, concat, hexToBytes, word, type Hex } from "./hash.ts";
import { accumulate, before, keyOfAccount, missesAfter, seedOf, ticketOf } from "../domain/draw.ts";
import { PERSON_CONTEXT } from "../domain/context.ts";
import { ChainError, ERROR_WORDS, type Backend, type Call, type EntryView, type GameView, type Prepared, type SendStatus, type SessionView } from "./types.ts";

const MAX_ENTRIES = 48;
const ZERO = ("0x" + "0".repeat(64)) as Hex;

const fail = (name: string): never => { throw new ChainError(ERROR_WORDS[name] ?? name, name); };

interface State {
  games: GameView[]; // index id-1
  sessions: SessionView[];
  entries: Record<number, EntryView[]>;
  order: Record<number, number[]>;
  slotOfKey: Record<string, number>; // `${sid}:${key}` -> index+1
  slotOfAccount: Record<string, number>;
  misses: Record<string, number>; // `${gid}:${key}`
  sessionIds: Record<number, number[]>;
  organised: Record<string, number[]>;
  credit: Record<string, bigint>;
  held: bigint; // the contract's balance
  wallets: Record<string, bigint>; // free PAS per account, planck
}

/** A demo personhood alias: stable per account, different from the account key. */
export const demoAlias = (account: string): Hex => keccak256(concat(new TextEncoder().encode("demo-person"), hexToBytes(account as Hex)));

/** The demo's block hashes: a hash of the block number, so a replay always draws the same. */
export const demoBlockHash = (n: number): Hex => keccak256(concat(new TextEncoder().encode("demo-block"), word(n)));

export class FakeChain implements Backend {
  readonly kind = "demo" as const;
  s: State = {
    games: [], sessions: [], entries: {}, order: {}, slotOfKey: {}, slotOfAccount: {}, misses: {},
    sessionIds: {}, organised: {}, credit: {}, held: 0n, wallets: {},
  };
  private offset = 0; // seconds added to the real clock (the demo can skip ahead)
  private t0: number;
  /** How long send() pretends to take, per step, in ms. Tests set 0. */
  delay = 260;

  constructor(private who: string | null, start = Math.floor(Date.now() / 1000)) {
    this.t0 = start;
    this.offset = start - Math.floor(Date.now() / 1000);
  }

  me() { return this.who; }
  setMe(who: string | null) { this.who = who?.toLowerCase() ?? null; }
  now() { return Math.floor(Date.now() / 1000) + this.offset; }
  /** Six-second blocks since the demo began. */
  blockAt(t = this.now()) { return 1000 + Math.floor((t - this.t0) / 6); }
  async block() { return this.blockAt(); }
  skip(seconds: number) { this.offset += Math.max(0, Math.round(seconds)); }
  fund(who: string, planck: bigint) { const k = who.toLowerCase(); this.s.wallets[k] = (this.s.wallets[k] ?? 0n) + planck; }

  async getGame(id: number) { const g = this.s.games[id - 1]; return g ? { ...g } : null; }
  async getSession(id: number) { const s = this.s.sessions[id - 1]; return s ? { ...s } : null; }
  async getEntries(sid: number) { return (this.s.entries[sid] ?? []).map((e) => ({ ...e })); }
  async getOrder(sid: number) { return [...(this.s.order[sid] ?? [])]; }
  async sessionsOf(gameId: number) { return [...(this.s.sessionIds[gameId] ?? [])]; }
  async gamesOf(who: string) { return [...(this.s.organised[who.toLowerCase()] ?? [])]; }
  async credit(who: string) { return this.s.credit[who.toLowerCase()] ?? 0n; }
  async balance() { return this.who ? this.s.wallets[this.who] ?? 0n : null; }
  async blockHash(n: number): Promise<Hex | null> { return n < this.blockAt() ? demoBlockHash(n) : null; }
  missesOf(gid: number, key: Hex) { return this.s.misses[`${gid}:${key}`] ?? 0; }

  async prepare(call: Call): Promise<Prepared> {
    if (!this.who) throw new ChainError("Sign in to the Polkadot app to take part.", "NoAccount");
    const value = valueOf(call);
    this.run(structuredClone(this.s), this.who, call, value); // a dry run on a copy
    return { call, value, deposit: 0n, token: null };
  }

  async send(p: Prepared, onStatus?: (s: SendStatus) => void) {
    if (!this.who) throw new ChainError("Sign in to the Polkadot app to take part.", "NoAccount");
    const wait = () => new Promise((r) => setTimeout(r, this.delay));
    onStatus?.("signing"); await wait();
    onStatus?.("broadcasting"); await wait();
    this.commit(this.who, p.call, p.value);
    onStatus?.("in-block"); await wait();
    onStatus?.("done");
    return { block: this.blockAt() };
  }

  /** Someone else in the demo does something (no delays, no prompts). */
  as(who: string, call: Call) {
    this.commit(who.toLowerCase(), call, valueOf(call));
  }

  /** Like a chain: a call that fails changes nothing, the money it carried included. */
  private commit(from: string, call: Call, value: bigint) {
    const next = structuredClone(this.s);
    this.run(next, from, call, value);
    this.s = next;
  }

  private run(st: State, from: string, call: Call, value: bigint) {
    const wallet = st.wallets[from] ?? 0n;
    if (value > wallet) throw new ChainError("Your Fair Shake account doesn't hold enough PAS for this.", "Funds");
    st.wallets[from] = wallet - value;
    st.held += value;
    const now = this.now();
    switch (call.fn) {
      case "createGame": return this.createGame(st, from, call);
      case "openSession": return this.openSession(st, from, call, now);
      case "enter": {
        const sess = sessionOf(st, call.sid);
        if (gameOf(st, sess.gameId).personOnly) fail("NotAPerson");
        return this.enter(st, from, sess, keyOfAccount(from), call.nick, call.level, value, now);
      }
      case "enterAsPerson": {
        const sess = sessionOf(st, call.sid);
        if (!gameOf(st, sess.gameId).personOnly) fail("BadInput");
        const r = call.proof;
        if (r.context.toLowerCase() !== PERSON_CONTEXT) fail("WrongContext");
        if (r.expectedStatus !== 1 && r.expectedStatus !== 2) fail("NotAPerson");
        if (r.expectedAlias !== demoAlias(from)) fail("NotAPerson"); // the demo's stand-in for the precompile
        return this.enter(st, from, sess, r.expectedAlias, call.nick, call.level, value, now);
      }
      case "leave": return this.leave(st, from, sessionOf(st, call.sid), now);
      case "close": return this.close(st, sessionOf(st, call.sid), now);
      case "draw": return this.draw(st, sessionOf(st, call.sid));
      case "settle": return this.settle(st, sessionOf(st, call.sid), now);
      case "cancel": return this.cancel(st, from, sessionOf(st, call.sid), now);
      case "withdraw": {
        const amount = st.credit[from] ?? 0n;
        if (amount === 0n) fail("NothingToWithdraw");
        st.credit[from] = 0n;
        st.held -= amount;
        st.wallets[from] = (st.wallets[from] ?? 0n) + amount;
        return;
      }
    }
  }

  private createGame(st: State, from: string, c: Extract<Call, { fn: "createGame" }>) {
    const tl = new TextEncoder().encode(c.title).length, pl = new TextEncoder().encode(c.place).length;
    if (tl === 0 || tl > 64 || pl > 64 || c.capacity < 2 || c.capacity > 32 || c.teams < 1 || c.teams > 4 || c.teams > c.capacity) fail("BadInput");
    const id = st.games.length + 1;
    st.games.push({ id, organiser: from, fee: c.fee, capacity: c.capacity, teams: c.teams, personOnly: c.personOnly, live: 0, title: c.title, place: c.place });
    (st.organised[from] ??= []).push(id);
  }

  private openSession(st: State, from: string, c: Extract<Call, { fn: "openSession" }>, now: number) {
    const g = gameOf(st, c.gameId);
    if (g.organiser !== from) fail("NotOrganiser");
    if (g.live !== 0) fail("WrongState");
    if (c.closesAt <= now || c.cutoff < c.closesAt || c.startsAt < c.cutoff || c.startsAt > now + 60 * 86400) fail("BadInput");
    const id = st.sessions.length + 1;
    st.sessions.push({ id, gameId: g.id, closesAt: c.closesAt, cutoff: c.cutoff, startsAt: c.startsAt, drawBlock: 0, phase: "open", inCount: 0, fromBlockhash: false, acc: ZERO, seed: ZERO });
    st.entries[id] = [];
    st.order[id] = [];
    (st.sessionIds[g.id] ??= []).push(id);
    g.live = id;
  }

  private enter(st: State, from: string, s: SessionView, key: Hex, nick: string, level: number, value: bigint, now: number) {
    const g = gameOf(st, s.gameId);
    const nl = new TextEncoder().encode(nick).length;
    if (nl === 0 || nl > 24 || level < 1 || level > 5) fail("BadInput");
    if (value !== g.fee) fail("WrongFee");
    const p = s.phase;
    if (p === "open") { if (now >= s.closesAt) fail("TooLate"); }
    else if (p === "drawn") { if (now >= s.startsAt) fail("TooLate"); }
    else if (p === "sealed") fail("TooLate");
    else fail("WrongState");
    const list = st.entries[s.id];
    const back = st.slotOfAccount[`${s.id}:${from}`] ?? 0;
    if (back !== 0) {
      const b = list[back - 1];
      if (p !== "open" || b.status !== "left" || b.key !== key) fail("AlreadyEntered");
      Object.assign(b, { paid: value, level, nick, status: "entered" });
      s.acc = accumulate(s.acc, key, from as Hex);
      return;
    }
    if (st.slotOfKey[`${s.id}:${key}`]) fail("AlreadyEntered");
    if (list.length >= MAX_ENTRIES) fail("Full");
    const i = list.length;
    const e: EntryView = { index: i, account: from, key, paid: value, missesBefore: st.misses[`${g.id}:${key}`] ?? 0, level, status: "entered", rank: 0, ticket: ZERO, nick };
    list.push(e);
    st.slotOfKey[`${s.id}:${key}`] = i + 1;
    st.slotOfAccount[`${s.id}:${from}`] = i + 1;
    s.acc = accumulate(s.acc, key, from as Hex);
    if (p === "drawn") {
      const ord = st.order[s.id];
      ord.push(i);
      e.rank = ord.length;
      if (s.inCount < g.capacity) { e.status = "in"; s.inCount++; st.misses[`${g.id}:${key}`] = 0; }
      else e.status = "waiting";
    }
  }

  private leave(st: State, from: string, s: SessionView, now: number) {
    const slot = st.slotOfAccount[`${s.id}:${from}`] ?? 0;
    if (slot === 0) fail("NotEntered");
    const e = st.entries[s.id][slot - 1];
    if (e.status === "entered") {
      if (s.phase !== "open") fail("WrongState");
      e.status = "left"; refund(st, e);
    } else if (e.status === "waiting") {
      if (s.phase !== "drawn") fail("WrongState");
      e.status = "left"; refund(st, e);
    } else if (e.status === "in") {
      if (s.phase !== "drawn") fail("WrongState");
      if (now >= s.startsAt) fail("TooLate");
      const w = this.firstWaiting(st, s.id);
      e.status = "left";
      if (w !== null) {
        const n = st.entries[s.id][w];
        n.status = "in";
        st.misses[`${s.gameId}:${n.key}`] = 0;
        refund(st, e);
      } else if (now < s.cutoff) {
        s.inCount--; refund(st, e);
      } else {
        e.status = "forfeited"; s.inCount--;
      }
    } else fail("NotEntered");
  }

  private firstWaiting(st: State, sid: number): number | null {
    for (const i of st.order[sid]) if (st.entries[sid][i].status === "waiting") return i;
    return null;
  }

  private close(st: State, s: SessionView, now: number) {
    if (s.phase !== "open") fail("WrongState");
    if (now < s.closesAt) fail("TooEarly");
    const g = gameOf(st, s.gameId);
    const list = st.entries[s.id];
    const active = list.filter((e) => e.status === "entered");
    if (active.length <= g.capacity) {
      for (const e of active) {
        e.status = "in"; st.order[s.id].push(e.index); e.rank = st.order[s.id].length;
        e.missesBefore = st.misses[`${g.id}:${e.key}`] ?? 0;
        st.misses[`${g.id}:${e.key}`] = 0;
      }
      s.inCount = active.length;
      s.phase = "drawn";
    } else {
      s.phase = "sealed";
      s.drawBlock = this.blockAt(now) + 2;
    }
  }

  private draw(st: State, s: SessionView) {
    if (s.phase !== "sealed") fail("WrongState");
    const b = this.blockAt();
    if (b <= s.drawBlock) fail("TooEarly");
    const bh = demoBlockHash(s.drawBlock);
    s.fromBlockhash = true;
    s.seed = seedOf(bh, s.acc, s.id);
    const g = gameOf(st, s.gameId);
    const list = st.entries[s.id];
    const live = list.filter((e) => e.status === "entered");
    for (const e of live) { e.missesBefore = st.misses[`${g.id}:${e.key}`] ?? 0; e.ticket = ticketOf(s.seed, e.key); }
    live.sort((x, y) => (before({ misses: x.missesBefore, ticket: x.ticket }, { misses: y.missesBefore, ticket: y.ticket }) ? -1 : 1));
    live.forEach((e, k) => {
      st.order[s.id].push(e.index);
      e.rank = st.order[s.id].length;
      const gotIn = k < g.capacity;
      e.status = gotIn ? "in" : "waiting";
      st.misses[`${g.id}:${e.key}`] = missesAfter(e.missesBefore, gotIn);
    });
    s.inCount = Math.min(live.length, g.capacity);
    s.phase = "drawn";
  }

  private settle(st: State, s: SessionView, now: number) {
    if (s.phase !== "drawn") fail("WrongState");
    if (now < s.startsAt) fail("TooEarly");
    const g = gameOf(st, s.gameId);
    for (const e of st.entries[s.id]) {
      if (e.paid === 0n) continue;
      if (e.status === "in" || e.status === "forfeited") { st.credit[g.organiser] = (st.credit[g.organiser] ?? 0n) + e.paid; e.paid = 0n; }
      else refund(st, e);
    }
    s.phase = "settled";
    g.live = 0;
  }

  private cancel(st: State, from: string, s: SessionView, now: number) {
    const g = gameOf(st, s.gameId);
    if (g.organiser !== from) fail("NotOrganiser");
    if (s.phase !== "open" && s.phase !== "sealed" && s.phase !== "drawn") fail("WrongState");
    if (now >= s.startsAt) fail("TooLate");
    const drawn = s.phase === "drawn";
    for (const e of st.entries[s.id]) {
      if (e.paid > 0n) refund(st, e);
      if (drawn && e.rank > 0) st.misses[`${g.id}:${e.key}`] = e.missesBefore;
    }
    s.phase = "cancelled";
    g.live = 0;
  }
}

/** PAS sent with a call: only entering pays (createGame's fee is a setting, not a payment). */
const valueOf = (call: Call): bigint => (call.fn === "enter" || call.fn === "enterAsPerson" ? call.fee : 0n);

function refund(st: State, e: EntryView) {
  st.credit[e.account] = (st.credit[e.account] ?? 0n) + e.paid;
  e.paid = 0n;
}
function gameOf(st: State, id: number): GameView {
  return st.games[id - 1] ?? fail("NoGame");
}
function sessionOf(st: State, id: number): SessionView {
  return st.sessions[id - 1] ?? fail("NoSession");
}
