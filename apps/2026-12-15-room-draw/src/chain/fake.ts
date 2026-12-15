// An in-memory copy of the RoomDraw contract, rule for rule, for demo mode and tests.
// It also plays the other people in the demo draw, so every step can be seen in a browser.

import { keccak256 } from "./hash.ts";
import { ChainError, type Backend, type Call, type DrawView, type Hex, type MemberView, type Phase, type Prepared, type SendStatus } from "./types.ts";

interface Member { who: string; name: Uint8Array; seal: Hex | null; bid: Uint8Array; revealed: boolean; agreed: Hex | null; joinedAt: number }
interface Draw {
  id: number; host: string; gate: string; createdAt: number; sealBy: number; revealBy: number; revealWindow: number;
  round: number; rooms: number; disputed: boolean; resultHash: Hex | null; meta: Uint8Array; members: Member[];
}

const ZERO32 = ("0x" + "0".repeat(64)) as Hex;
const MIN_WINDOW = 600;
const MAX_WINDOW = 30 * 86400;

export type InviteCheck = (id: number, who: string, v: number, r: Hex, s: Hex, gate: string) => Promise<boolean>;

export class FakeChain implements Backend {
  readonly kind = "demo" as const;
  private draws = new Map<number, Draw>();
  private next = 1;
  private block = 1000;
  /** Seconds added to the real clock, so the demo can skip ahead. */
  skew = 0;
  /** Milliseconds each send takes, to show the pending states. */
  latency = 600;
  private listeners = new Set<() => void>();

  constructor(private account: string | null, private checkInvite: InviteCheck) {}

  me() { return this.account; }
  setMe(a: string | null) { this.account = a?.toLowerCase() ?? null; }
  now() { return Math.floor(Date.now() / 1000) + this.skew; }
  onChange(f: () => void) { this.listeners.add(f); return () => this.listeners.delete(f); }
  private changed() { this.block++; for (const f of this.listeners) f(); }

  async nextId() { return this.next; }
  async balance() { return this.account ? 1_000_000_000_000n : null; }

  phaseOf(d: Draw | undefined): Phase {
    if (!d) return "none";
    if (d.disputed) return "disputed";
    const agreed = d.members.filter((m) => m.agreed).length;
    const revealed = d.members.filter((m) => m.revealed).length;
    if (agreed === d.rooms) return "signed";
    if (revealed === d.rooms) return "agreeing";
    if (d.revealBy) return this.now() > d.revealBy ? "lapsed" : "revealing";
    return this.now() > d.sealBy ? "lapsed" : "sealing";
  }

  async getDraw(id: number): Promise<DrawView | null> {
    const d = this.draws.get(id);
    if (!d) return null;
    return {
      id, host: d.host, gate: d.gate, createdAt: d.createdAt, sealBy: d.sealBy, revealBy: d.revealBy, revealWindow: d.revealWindow,
      round: d.round, rooms: d.rooms, count: d.members.length,
      sealedCount: d.members.filter((m) => m.seal).length,
      revealedCount: d.members.filter((m) => m.revealed).length,
      agreedCount: d.members.filter((m) => m.agreed).length,
      phase: this.phaseOf(d), resultHash: d.resultHash ?? ZERO32, meta: d.meta.slice(),
    };
  }
  async getMembers(id: number): Promise<MemberView[]> {
    const d = this.draws.get(id);
    if (!d) throw new ChainError("There's no draw with that number.", "NoDraw");
    return d.members.map((m) => ({ who: m.who, name: m.name.slice(), hasSealed: !!m.seal, revealed: m.revealed, bid: m.bid.slice(), agreed: m.agreed ?? ZERO32, joinedAt: m.joinedAt }));
  }
  async drawsOf(who: string) {
    const w = who.toLowerCase();
    return [...this.draws.values()].filter((d) => d.members.some((m) => m.who === w)).map((d) => d.id);
  }
  async inviteHash(id: number, who: string): Promise<Hex> {
    return keccak256(new TextEncoder().encode(`room-draw/v1/join|demo|${id}|${who.toLowerCase()}`));
  }

  async prepare(call: Call): Promise<Prepared> {
    if (!this.account) throw new ChainError("Open this in the Polkadot app to take part.", "NoAccount");
    await this.apply(call, this.account, true);
    return { call, deposit: 30_000_000n, token: null };
  }
  async send(p: Prepared, onStatus?: (s: SendStatus) => void) {
    if (!this.account) throw new ChainError("Not connected.", "NoAccount");
    onStatus?.("signing");
    await sleep(this.latency * 0.4);
    onStatus?.("broadcasting");
    await sleep(this.latency * 0.6);
    await this.apply(p.call, this.account, false);
    onStatus?.("in-block");
    this.changed();
    onStatus?.("done");
    return { block: this.block };
  }

  /** Run a call as anyone (used by the demo's other people). */
  async act(who: string, call: Call) {
    await this.apply(call, who.toLowerCase(), false);
    this.changed();
  }

  private need(d: Draw, want: Phase) {
    const p = this.phaseOf(d);
    if (p !== want) throw new ChainError("The draw has moved on since this page was loaded.", "WrongPhase");
  }
  private draw(id: number): Draw {
    const d = this.draws.get(id);
    if (!d) throw new ChainError("There's no draw with that number on Paseo.", "NoDraw");
    return d;
  }
  private member(d: Draw, who: string): Member {
    const m = d.members.find((x) => x.who === who);
    if (!m) throw new ChainError("You're not in this draw yet.", "NotMember");
    return m;
  }

  private async apply(c: Call, who: string, dry: boolean): Promise<void> {
    const now = this.now();
    const bad = (code: string, msg: string) => { throw new ChainError(msg, code); };
    switch (c.fn) {
      case "create": {
        if (c.rooms < 2 || c.rooms > 8 || c.revealWindow < MIN_WINDOW || c.revealWindow > MAX_WINDOW || c.sealBy < now + MIN_WINDOW || c.sealBy > now + MAX_WINDOW) bad("BadInput", "Something in the form isn't allowed.");
        if (dry) return;
        const id = this.next++;
        this.draws.set(id, {
          id, host: who, gate: c.gate.toLowerCase(), createdAt: now, sealBy: c.sealBy, revealBy: 0, revealWindow: c.revealWindow, round: 0,
          rooms: c.rooms, disputed: false, resultHash: null, meta: c.meta.slice(),
          members: [{ who, name: c.name.slice(), seal: null, bid: new Uint8Array(), revealed: false, agreed: null, joinedAt: now }],
        });
        return;
      }
      case "join": {
        const d = this.draw(c.id);
        this.need(d, "sealing");
        if (d.members.some((m) => m.who === who)) bad("AlreadyMember", "You're already in this draw.");
        if (d.members.length >= d.rooms) bad("Full", "Every room already has someone.");
        if (!(await this.checkInvite(c.id, who, c.v, c.r, c.s, d.gate))) bad("BadInvite", "This invite link doesn't open this draw.");
        if (dry) return;
        d.members.push({ who, name: c.name.slice(), seal: null, bid: new Uint8Array(), revealed: false, agreed: null, joinedAt: now });
        return;
      }
      case "leave":
      case "remove": {
        const d = this.draw(c.id);
        const target = c.fn === "leave" ? who : c.who.toLowerCase();
        if (c.fn === "remove" && who !== d.host) bad("NotHost", "Only the host can do that.");
        this.need(d, "sealing");
        if (target === d.host) bad("BadInput", "The host can't leave.");
        const i = d.members.findIndex((m) => m.who === target);
        if (i < 0) bad("NotMember", "Not in this draw.");
        if (dry) return;
        const last = d.members.length - 1;
        if (i !== last) d.members[i] = d.members[last]!;
        d.members.pop();
        return;
      }
      case "rename": {
        const m = this.member(this.draw(c.id), who);
        if (!dry) m.name = c.name.slice();
        return;
      }
      case "extend": {
        const d = this.draw(c.id);
        if (who !== d.host) bad("NotHost", "Only the host can do that.");
        const p = this.phaseOf(d);
        if (p !== "sealing" && !(p === "lapsed" && d.revealBy === 0)) bad("WrongPhase", "The draw has moved on.");
        if (c.sealBy < now + MIN_WINDOW || c.sealBy > now + MAX_WINDOW) bad("BadInput", "Pick a time at least ten minutes away.");
        if (!dry) d.sealBy = c.sealBy;
        return;
      }
      case "seal": {
        const d = this.draw(c.id);
        this.need(d, "sealing");
        const m = this.member(d, who);
        if (d.members.some((x) => x !== m && x.seal === c.commitment)) bad("SealTaken", "That seal matches someone else's.");
        if (dry) return;
        m.seal = c.commitment;
        if (d.members.length === d.rooms && d.members.every((x) => x.seal)) d.revealBy = now + d.revealWindow;
        return;
      }
      case "reveal": {
        const d = this.draw(c.id);
        this.need(d, "revealing");
        const m = this.member(d, who);
        if (m.revealed) bad("AlreadyDone", "Already revealed.");
        if (keccak256(c.bid) !== m.seal) bad("SealMismatch", "Your revealed bid doesn't match the one you sealed.");
        if (dry) return;
        m.bid = c.bid.slice();
        m.revealed = true;
        return;
      }
      case "agree": {
        const d = this.draw(c.id);
        this.need(d, "agreeing");
        const m = this.member(d, who);
        if (m.agreed) bad("AlreadyDone", "Already signed.");
        if (dry) return;
        m.agreed = c.resultHash;
        if (!d.resultHash) d.resultHash = c.resultHash;
        else if (d.resultHash !== c.resultHash) d.disputed = true;
        return;
      }
      case "object": {
        const d = this.draw(c.id);
        this.need(d, "agreeing");
        this.member(d, who);
        if (!dry) d.disputed = true;
        return;
      }
      case "reopen": {
        const d = this.draw(c.id);
        if (who !== d.host) bad("NotHost", "Only the host can do that.");
        const p = this.phaseOf(d);
        if (p !== "disputed" && p !== "lapsed") bad("WrongPhase", "The draw is still running.");
        if (c.sealBy < now + MIN_WINDOW || c.sealBy > now + MAX_WINDOW) bad("BadInput", "Pick a time at least ten minutes away.");
        if (dry) return;
        for (const m of d.members) { m.seal = null; m.bid = new Uint8Array(); m.revealed = false; m.agreed = null; }
        d.round++; d.sealBy = c.sealBy; d.revealBy = 0; d.disputed = false; d.resultHash = null;
        return;
      }
    }
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
