// The demo backend: the OpenBooks contract's rules in memory, with a pretend clock and pretend
// people, so the scripted demo and the chat tests run the same flow as Paseo without signing.

import { left, neededFor, verified, type Fund, type FundInfo, type Line, type Person, type Request } from "../domain/fund.ts";
import { ChainError, ERROR_WORDS, type Backend, type Call, type Governance, type Prepared, type SendStatus } from "./types.ts";

const D = 1_000_000n;
const fail = (code: string) => new ChainError(ERROR_WORDS[code] ?? code, code);

export interface FakePerson { status: Person; alias: string | null }

export class FakeChain implements Backend {
  readonly kind = "demo" as const;
  private who: string | null = null;
  private clock = 1_798_761_600; // 1 Jan 2027, 00:00 UTC
  readonly people = new Map<string, FakePerson>();
  readonly cash = new Map<string, bigint>();
  info: FundInfo;
  lines: Line[];
  requests: Request[] = [];
  private aliases = new Map<string, string>(); // `${id}:${i}` -> alias
  gov: Governance | null = null;
  latency = 0;

  constructor(info: FundInfo, lines: Line[]) {
    this.info = info;
    this.lines = lines;
  }

  act(as: string | null) { this.who = as?.toLowerCase() ?? null; return this; }
  me() { return this.who; }
  now() { return this.clock; }
  advance(seconds: number) { this.clock += seconds; }
  fundAddress() { return this.info.address; }

  async load(): Promise<Fund> {
    const balance = this.cash.get(this.info.address) ?? 0n;
    return {
      info: { ...this.info, balance, requestCount: this.requests.length },
      lines: this.lines.map((l) => ({ ...l })),
      requests: this.requests.map((r) => ({ ...r })),
    };
  }

  async personOf(who: string): Promise<Person> { return this.people.get(who.toLowerCase())?.status ?? 0; }

  async governance(): Promise<Governance> {
    return this.gov ?? { looked: 0, total: 0, proposals: [], spends: [], noted: null, notedIndex: null };
  }

  async balance() { return this.who ? this.cash.get(this.who) ?? 0n : null; }

  private person(who: string): FakePerson {
    const p = this.people.get(who.toLowerCase());
    return p && verified(p.status) ? p : { status: p?.status ?? 0, alias: null };
  }

  /** Runs the call against a copy first, so a refusal changes nothing (as a dry run does). */
  async prepare(call: Call): Promise<Prepared> {
    if (!this.who) throw new ChainError("Sign in first.", "NoAccount");
    const snap = this.snapshot();
    try { this.apply(call, this.who); } finally { this.restore(snap); }
    return { call, value: call.fn === "topUp" ? call.amount : 0n, deposit: 0n, token: null };
  }

  async send(p: Prepared, onStatus?: (s: SendStatus) => void) {
    if (!this.who) throw new ChainError("Sign in first.", "NoAccount");
    for (const s of ["signing", "broadcasting", "in-block"] as SendStatus[]) {
      onStatus?.(s);
      if (this.latency) await new Promise((r) => setTimeout(r, this.latency));
    }
    this.apply(p.call, this.who);
    onStatus?.("done");
    return { block: 0 };
  }

  private snapshot() {
    return JSON.stringify({ lines: this.lines, requests: this.requests, cash: [...this.cash], info: this.info, aliases: [...this.aliases] }, (_k, v) => (typeof v === "bigint" ? `${v}n` : v));
  }

  private restore(s: string) {
    const o = JSON.parse(s, (_k, v) => (typeof v === "string" && /^-?\d+n$/.test(v) ? BigInt(v.slice(0, -1)) : v));
    this.lines = o.lines; this.requests = o.requests; this.info = o.info;
    this.cash.clear(); for (const [k, v] of o.cash) this.cash.set(k, v);
    this.aliases.clear(); for (const [k, v] of o.aliases) this.aliases.set(k, v);
  }

  private move(from: string, to: string, amount: bigint) {
    const have = this.cash.get(from) ?? 0n;
    if (have < amount) throw fail(from === this.info.address ? "NotFunded" : "NoCash");
    this.cash.set(from, have - amount);
    this.cash.set(to, (this.cash.get(to) ?? 0n) + amount);
  }

  private isCuratorHuman(who: string, alias: string | null) {
    if (this.info.curators.includes(who)) return true;
    return !!alias && this.info.curators.some((c) => this.person(c).alias === alias);
  }

  private open(id: number) {
    const r = this.requests[id];
    if (!r) throw fail("NotFound");
    if (r.state !== "open") throw fail("NotOpen");
    if (this.clock > r.expiresAt) throw fail("TooLate");
    return r;
  }

  private release(r: Request, to: Request["state"]) {
    this.lines[r.line].held -= r.amount;
    this.info.heldTotal -= r.amount;
    r.state = to;
    r.settledAt = this.clock;
  }

  apply(call: Call, who: string) {
    const f = this.info;
    switch (call.fn) {
      case "topUp": {
        if (call.amount <= 0n) throw fail("BadRequest");
        this.move(who, f.address, call.amount);
        f.toppedUp += call.amount;
        return;
      }
      case "ask": {
        const l = this.lines[call.line];
        const pl = new TextEncoder().encode(call.purpose).length;
        if (!l || call.amount <= 0n || pl === 0 || pl > 160 || new TextEncoder().encode(call.link).length > 200) throw fail("BadRequest");
        if (call.amount > left(l)) throw fail("OverLine");
        const p = this.person(who);
        const isCurator = this.isCuratorHuman(who, p.alias);
        if (isCurator && call.line !== f.curatorLine) throw fail("CuratorPayWrongLine");
        const needed = neededFor(f.threshold, f.curators.length, p.status, isCurator);
        l.held += call.amount;
        f.heldTotal += call.amount;
        this.requests.push({
          id: this.requests.length, line: call.line, payee: who, amount: call.amount, purpose: call.purpose, link: call.link,
          askedAt: this.clock, expiresAt: this.clock + 30 * 86_400, settledAt: 0, payeePerson: p.status, payeeIsCurator: isCurator,
          needed, signatures: 0, refusals: 0, signedMask: 0, refusedMask: 0, state: "open",
        });
        return;
      }
      case "sign": {
        const r = this.open(call.id);
        const i = f.curators.indexOf(who);
        if (i < 0) throw fail("NotCurator");
        const bit = 1 << i;
        if ((r.signedMask | r.refusedMask) & bit) throw fail("AlreadyVoted");
        if (who === r.payee) throw fail("SelfSign");
        const p = this.person(who);
        if (f.peopleOnly && !verified(p.status)) throw fail("NotAPerson");
        if (p.alias) {
          if (p.alias === this.person(r.payee).alias) throw fail("SelfSign");
          for (let j = 0; j < f.curators.length; j++) if (r.signedMask & (1 << j) && this.aliases.get(`${r.id}:${j}`) === p.alias) throw fail("SameHuman");
        }
        if (r.signatures + 1 >= r.needed && (this.cash.get(f.address) ?? 0n) < r.amount) throw fail("NotFunded");
        if (p.alias) this.aliases.set(`${r.id}:${i}`, p.alias);
        r.signedMask |= bit;
        r.signatures += 1;
        if (r.signatures >= r.needed) {
          const l = this.lines[r.line];
          l.held -= r.amount; l.spent += r.amount;
          f.heldTotal -= r.amount; f.spentTotal += r.amount;
          r.state = "paid"; r.settledAt = this.clock;
          this.move(f.address, r.payee, r.amount);
        }
        return;
      }
      case "refuse": {
        const r = this.open(call.id);
        const i = f.curators.indexOf(who);
        if (i < 0) throw fail("NotCurator");
        if ((r.signedMask | r.refusedMask) & (1 << i)) throw fail("AlreadyVoted");
        r.refusedMask |= 1 << i;
        r.refusals += 1;
        if (f.curators.length - r.refusals < r.needed) this.release(r, "refused");
        return;
      }
      case "withdraw": {
        const r = this.open(call.id);
        if (who !== r.payee) throw fail("NotPayee");
        this.release(r, "withdrawn");
        return;
      }
      case "expire": {
        const r = this.requests[call.id];
        if (!r) throw fail("NotFound");
        if (r.state !== "open") throw fail("NotOpen");
        if (this.clock <= r.expiresAt) throw fail("NotYet");
        this.release(r, "expired");
        return;
      }
      case "noteReferendum": {
        if (!f.curators.includes(who)) throw fail("NotCurator");
        if (f.referendum !== null) throw fail("AlreadyNoted");
        f.referendum = call.index;
        return;
      }
    }
  }
}

/** The education fund from PRODUCT.md's scenario, as the demo and the tests start it. */
export const PEOPLE = {
  ana: "0x00000000000000000000000000000000000a0a01",
  tomasz: "0x00000000000000000000000000000000000a0a02",
  joy: "0x00000000000000000000000000000000000a0a03",
  kemi: "0x00000000000000000000000000000000000a0a04",
  rafael: "0x00000000000000000000000000000000000a0a05",
  treasury: "0x6d6f646c70792f74727372790000000000000000",
} as const;

export const NAMES: Record<string, string> = {
  [PEOPLE.ana]: "Ana", [PEOPLE.tomasz]: "Tomasz", [PEOPLE.joy]: "Joy", [PEOPLE.kemi]: "Kemi", [PEOPLE.rafael]: "Rafael",
};

export function educationFund(): FakeChain {
  const address = "0x00000000000000000000000000000000000f0b01";
  const lines: Line[] = [
    { name: "Guides", approved: 18_000n * D, spent: 0n, held: 0n },
    { name: "Workshops", approved: 6_000n * D, spent: 0n, held: 0n },
    { name: "Translations", approved: 9_000n * D, spent: 0n, held: 0n },
    { name: "Events", approved: 21_000n * D, spent: 0n, held: 0n },
    { name: "Curators", approved: 6_000n * D, spent: 0n, held: 0n },
  ];
  const c = new FakeChain({
    address, name: "Polkadot education fund 2027", purpose: "Guides, workshops and translations for new Polkadot users, approved by OpenGov for 2027.",
    threshold: 2, curators: [PEOPLE.ana, PEOPLE.tomasz, PEOPLE.joy], curatorLine: 4, peopleOnly: true,
    createdAt: 1_796_083_200, createdBlock: 4_390_112, referendum: 2_318, approvedTotal: 60_000n * D, spentTotal: 0n, heldTotal: 0n,
    toppedUp: 0n, balance: 0n, requestCount: 0,
  }, lines);
  c.people.set(PEOPLE.ana, { status: 2, alias: "alias-ana" });
  c.people.set(PEOPLE.tomasz, { status: 2, alias: "alias-tomasz" });
  c.people.set(PEOPLE.joy, { status: 1, alias: "alias-joy" });
  c.people.set(PEOPLE.kemi, { status: 1, alias: "alias-kemi" });
  c.cash.set(address, 60_000n * D); // paid in by the referendum's treasury spend
  c.gov = {
    looked: 40, total: 1_900, notedIndex: 2_318,
    noted: { index: 2_318, status: "approved", track: 33, submitted: 4_401_220, ended: 4_602_880, ayes: 41_200_000n * 10n ** 10n, nays: 2_100_000n * 10n ** 10n, namesFund: true, afterFund: true, amount: 60_000n * D, call: "Treasury.spend" },
    proposals: [],
    spends: [{ index: 212, amount: 60_000n * D, status: "Paid" }],
  };
  c.gov.proposals = [c.gov.noted!];
  return c;
}
