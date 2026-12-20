// The demo backend: PensDown.sol's rules in memory, with a clock the demo can move. Used by the
// demo (#demo) and the tests. It answers what Paseo would, error names included (ChainError code
// = the contract error's name, message from ERROR_WORDS), and never touches a network or a key.
// Money is CASH base units (6 decimals). Live signals go over an in-memory bus.
//
// Seeding (for the demo, to show any state without playing up to it):
//   const c = new FakeChain(now, host);
//   c.fund(addr, amount)                      // CASH an account holds
//   c.as(addr).run(call)                      // apply a call now, as addr, by the contract's rules
//   const id = c.seed(quiz, sheets?)          // put a quiz in exactly the state of a domain Quiz
//   c.advance(secs) / c.clock = t             // move the clock
//   c.owedTo.set(addr, amount)                // set what an account may withdraw
// seed() takes a domain Quiz as quiz() returns it. If quiz.id names an existing quiz, that quiz is
// replaced; otherwise it is added as the next id. Its teams, scores, pot, rounds and masks are
// taken as given (nothing is checked); each team paid entryPerHead * players. `sheets` gives the
// sealed sheets, keyed by sheetKey(round, teamIndex); a team that quiz.handedIn marks as handed in
// with no sheet given gets a one-byte placeholder sheet ("0x00").

import { payouts } from "../domain/score.ts";
import { nameToBytes32, bytes32ToName } from "../domain/names.ts";
import { ChainError, ERROR_WORDS, NOT_SIGNED_IN, type Backend, type Call, type Hex, type Prepared, type Quiz, type SendStatus, type Signal } from "./types.ts";

export const MAX_TEAMS = 24;
export const MAX_ROUNDS = 10;
export const MAX_QUESTIONS = 16;
export const MAX_PLAYERS = 10;
export const MAX_SHEET = 1024; // bytes
export const MIN_AHEAD = 3600;
export const MAX_AHEAD = 7 * 86_400;
const ZERO32 = ("0x" + "00".repeat(32)) as Hex;
const EMPTY = "0x" as Hex;

const fail = (name: string): never => { throw new ChainError(ERROR_WORDS[name] ?? name, name); };

/** The key of a sealed sheet in seed()'s `sheets` map: round (1-based) and team index (join order). */
export const sheetKey = (round: number, team: number) => `${round}:${team}`;

interface TeamRec { who: string; name: string; players: number; score: number; paid: bigint; paper: boolean }
interface QuizRec {
  host: string; name: string; entryPerHead: bigint; rounds: number; questions: number; splitBps: [number, number, number];
  hostKey: Hex; finishBy: number; currentRound: number; roundOpen: boolean; markedRounds: number; state: 0 | 1 | 2; pot: bigint;
  teams: TeamRec[];
  teamOf: Map<string, number>; // index + 1, app teams only
  sheets: Map<string, { data: Hex; commitment: Hex }>; // sheetKey(round, team)
  masks: Map<number, number[]>;
}

const STATE_NAMES = ["open", "finished", "cancelled"] as const;
/** What the contract keeps of a name: what fits in its bytes32. */
const stored = (name: string) => bytes32ToName(nameToBytes32(name));
const bytesOf = (h: string) => (h.length - 2) / 2;
const popcount = (m: number) => { let c = 0; for (let x = m; x; x &= x - 1) c++; return c; };

export class FakeChain implements Backend {
  readonly kind = "demo" as const;
  quizzes: QuizRec[] = []; // id = index + 1
  cash = new Map<string, bigint>();
  owedTo = new Map<string, bigint>();
  who: string | null;
  clock: number;
  /** Milliseconds a send pauses between its steps, so the steps show in the demo. 0 in tests. */
  delay = 0;
  /** Set false to act as if the statement store can't be reached. */
  liveWorks = true;
  private block = 1000;
  private asked = false;
  private bus = new Map<number, Set<(s: Signal) => void>>();

  constructor(start: number, who: string | null = null) {
    this.clock = start;
    this.who = who ? who.toLowerCase() : null;
  }

  me() { return this.who; }
  now() { return this.clock; }
  contract() { return "0x0000000000000000000000000000000000ba5e11"; }
  /** Acts as another account from now on. */
  as(who: string | null) { this.who = who ? who.toLowerCase() : null; return this; }
  advance(secs: number) { this.clock += secs; return this; }
  fund(who: string, amount: bigint) { const k = who.toLowerCase(); this.cash.set(k, (this.cash.get(k) ?? 0n) + amount); return this; }
  /** Applies a call now as the current account, by the contract's rules. Returns the new id for create. */
  run(call: Call): number | undefined { return this.apply(call); }

  // ---------------------------------------------------------------- reads

  async quizCount() { return this.quizzes.length; }

  async quiz(id: number): Promise<Quiz> { return this.view(id, this.at(id)); }

  async sheet(quiz: number, round: number, team: string): Promise<{ sheet: Hex; commitment: Hex }> {
    const q = this.quizzes[quiz - 1];
    const t = q?.teamOf.get(team.toLowerCase()) ?? 0;
    if (!q || t === 0) return { sheet: EMPTY, commitment: ZERO32 };
    const s = q.sheets.get(sheetKey(round, t - 1));
    return s ? { sheet: s.data, commitment: s.commitment } : { sheet: EMPTY, commitment: ZERO32 };
  }

  async sheets(quiz: number, round: number): Promise<Hex[]> {
    const q = this.quizzes[quiz - 1];
    if (!q) return [];
    return q.teams.map((t, i) => (t.paper ? EMPTY : q.sheets.get(sheetKey(round, i))?.data ?? EMPTY));
  }

  async mine(who: string, n: number): Promise<Quiz[]> {
    const me = who.toLowerCase();
    const out: Quiz[] = [];
    for (let id = this.quizzes.length; id > Math.max(0, this.quizzes.length - 40) && out.length < n; id--) {
      const q = this.quizzes[id - 1];
      if (q.host === me || (q.teamOf.get(me) ?? 0) !== 0) out.push(this.view(id, q));
    }
    return out;
  }

  async owed(who: string) { return this.owedTo.get(who.toLowerCase()) ?? 0n; }
  async balance() { return this.who ? this.cash.get(this.who) ?? 0n : null; }

  private view(id: number, q: QuizRec): Quiz {
    const teams = q.teams.map((t, i) => ({ index: i, who: t.who, name: t.name, players: t.players, score: t.score, paper: t.paper }));
    const handedIn: boolean[][] = [];
    for (let r = 1; r <= q.currentRound; r++) handedIn.push(q.teams.map((_, i) => q.sheets.has(sheetKey(r, i))));
    const masks: number[][] = [];
    for (let r = 1; r <= q.markedRounds; r++) masks.push([...(q.masks.get(r) ?? [])]);
    return {
      id, host: q.host, name: q.name, entryPerHead: q.entryPerHead, rounds: q.rounds, questions: q.questions, splitBps: [...q.splitBps],
      hostKey: q.hostKey, finishBy: q.finishBy, currentRound: q.currentRound, roundOpen: q.roundOpen, markedRounds: q.markedRounds,
      state: STATE_NAMES[q.state], pot: q.pot, teams, handedIn, masks,
    };
  }

  // ---------------------------------------------------------------- writes

  async prepare(call: Call): Promise<Prepared> {
    if (!this.who) throw new ChainError(NOT_SIGNED_IN, "NoAccount");
    this.clone().apply(call); // a call that would fail fails here, as a dry run would
    let value = 0n;
    if (call.fn === "join" || call.fn === "joinPaper") value = this.at(call.quiz).entryPerHead * BigInt(call.players);
    return { call, value, deposit: 0n, token: null };
  }

  async send(p: Prepared, onStatus?: (s: SendStatus) => void): Promise<{ block: number; id?: number }> {
    if (!this.who) throw new ChainError(NOT_SIGNED_IN, "NoAccount");
    const steps: SendStatus[] = [];
    if (!this.asked) { steps.push("permission"); this.asked = true; }
    if (p.value > 0n) steps.push("approving");
    steps.push("signing", "broadcasting");
    for (const s of steps) {
      onStatus?.(s);
      await this.pause();
    }
    const id = this.apply(p.call); // checked again, as the chain would when it lands
    onStatus?.("in-block");
    await this.pause();
    onStatus?.("done");
    this.block += 1;
    return id === undefined ? { block: this.block } : { block: this.block, id };
  }

  private pause(): Promise<void> {
    return this.delay > 0 ? new Promise((r) => setTimeout(r, this.delay)) : Promise.resolve();
  }

  /** A deep copy, for dry runs and for tests that want to try something without keeping it. */
  clone(): FakeChain {
    const c = new FakeChain(this.clock, this.who);
    c.quizzes = this.quizzes.map((q) => ({
      ...q, splitBps: [...q.splitBps], teams: q.teams.map((t) => ({ ...t })), teamOf: new Map(q.teamOf),
      sheets: new Map(q.sheets), masks: new Map([...q.masks].map(([k, v]) => [k, [...v]])),
    }));
    c.cash = new Map(this.cash);
    c.owedTo = new Map(this.owedTo);
    c.block = this.block;
    return c;
  }

  // ---------------------------------------------------------------- the contract's rules

  /** Applies a call as the current account. Checks everything before changing anything, as a revert would. */
  apply(call: Call): number | undefined {
    const me = this.who ?? fail("NoAccount");
    switch (call.fn) {
      case "create": {
        if (call.rounds < 1 || call.rounds > MAX_ROUNDS || call.questions < 1 || call.questions > MAX_QUESTIONS) fail("BadSize");
        const [a, b, c] = call.splitBps;
        if (a + b + c !== 10_000 || b > a || c > b || [a, b, c].some((x) => !Number.isInteger(x) || x < 0 || x > 0xffff)) fail("BadSplit");
        if (call.finishBy < this.clock + MIN_AHEAD || call.finishBy > this.clock + MAX_AHEAD) fail("BadDeadline");
        if (call.entryPerHead < 0n || call.entryPerHead >= 1n << 64n) fail("BadSize");
        this.quizzes.push({
          host: me, name: stored(call.name), entryPerHead: call.entryPerHead, rounds: call.rounds, questions: call.questions,
          splitBps: [a, b, c], hostKey: call.hostKey.toLowerCase() as Hex, finishBy: call.finishBy, currentRound: 0, roundOpen: false,
          markedRounds: 0, state: 0, pot: 0n, teams: [], teamOf: new Map(), sheets: new Map(), masks: new Map(),
        });
        return this.quizzes.length;
      }
      case "join": {
        const q = this.at(call.quiz);
        if (q.state !== 0) fail("Closed");
        if (this.sealed(q) > 0 || this.clock > q.finishBy) fail("TooLate");
        if (call.players < 1 || call.players > MAX_PLAYERS) fail("BadSize");
        if ((q.teamOf.get(me) ?? 0) !== 0) fail("AlreadyJoined");
        if (q.teams.length >= MAX_TEAMS) fail("Full");
        const paid = q.entryPerHead * BigInt(call.players);
        this.pull(me, paid);
        q.pot += paid;
        q.teams.push({ who: me, name: stored(call.teamName), players: call.players, score: 0, paid, paper: false });
        q.teamOf.set(me, q.teams.length);
        return;
      }
      case "joinPaper": {
        const q = this.hosted(call.quiz, me);
        if (this.sealed(q) > 0 || this.clock > q.finishBy) fail("TooLate");
        if (call.players < 1 || call.players > MAX_PLAYERS) fail("BadSize");
        if (q.teams.length >= MAX_TEAMS) fail("Full");
        const paid = q.entryPerHead * BigInt(call.players);
        this.pull(me, paid); // the host pays the paper team's entry
        q.pot += paid;
        q.teams.push({ who: me, name: stored(call.teamName), players: call.players, score: 0, paid, paper: true });
        return;
      }
      case "openRound": {
        const q = this.hosted(call.quiz, me);
        if (q.roundOpen) fail("RoundStillOpen");
        if (q.currentRound >= q.rounds) fail("WrongRound");
        if (q.teams.length === 0) fail("NoTeams");
        q.currentRound += 1;
        q.roundOpen = true;
        return;
      }
      case "handIn": {
        const q = this.at(call.quiz);
        if (q.state !== 0) fail("Closed");
        const t = q.teamOf.get(me) ?? 0;
        if (t === 0) fail("NotTeam");
        if (call.round !== q.currentRound) fail("WrongRound");
        if (!q.roundOpen) fail("RoundNotOpen");
        const len = bytesOf(call.sheet);
        if (!/^0x([0-9a-fA-F]{2})*$/.test(call.sheet) || len === 0 || len > MAX_SHEET) fail("BadSize");
        q.sheets.set(sheetKey(call.round, t - 1), { data: call.sheet.toLowerCase() as Hex, commitment: call.commitment.toLowerCase() as Hex });
        return;
      }
      case "pensDown": {
        const q = this.hosted(call.quiz, me);
        if (!q.roundOpen) fail("RoundNotOpen");
        q.roundOpen = false;
        return;
      }
      case "mark": {
        const q = this.hosted(call.quiz, me);
        const r = call.round;
        if (r === 0) fail("WrongRound");
        if (r <= q.markedRounds) fail("AlreadyMarked");
        if (r !== q.markedRounds + 1) fail("WrongRound");
        if (r > this.sealed(q)) fail("NotSealed");
        if (call.masks.length !== q.teams.length) fail("BadSize");
        call.masks.forEach((m, i) => {
          if (!Number.isInteger(m) || m < 0 || m > 0xffff || m >> q.questions !== 0) fail("BadMask");
          if (m !== 0 && !q.teams[i].paper && !q.sheets.has(sheetKey(r, i))) fail("NoSheet");
        });
        call.masks.forEach((m, i) => { q.teams[i].score += popcount(m); });
        q.masks.set(r, [...call.masks]);
        q.markedRounds = r;
        return;
      }
      case "finish": {
        const q = this.hosted(call.quiz, me);
        if (q.markedRounds < q.rounds) fail("NotAllMarked");
        const pay = payouts(q.pot, q.splitBps, q.teams.map((t) => t.score));
        q.state = 1;
        q.teams.forEach((t, i) => { if ((pay[i] ?? 0n) > 0n) this.credit(t.who, pay[i]); });
        return;
      }
      case "cancel": {
        const q = this.at(call.quiz);
        if (q.state !== 0) fail("Closed");
        if (this.clock <= q.finishBy) {
          if (me !== q.host) fail("TooEarly");
          if (this.sealed(q) > 0) fail("TooLate");
        }
        q.state = 2;
        for (const t of q.teams) if (t.paid > 0n) this.credit(t.who, t.paid);
        return;
      }
      case "withdraw": {
        const amount = this.owedTo.get(me) ?? 0n;
        if (amount === 0n) fail("NothingOwed");
        this.owedTo.delete(me);
        this.cash.set(me, (this.cash.get(me) ?? 0n) + amount);
        return;
      }
    }
  }

  private sealed(q: QuizRec) { return q.roundOpen ? q.currentRound - 1 : q.currentRound; }
  private at(id: number): QuizRec { return (Number.isInteger(id) && id >= 1 ? this.quizzes[id - 1] : undefined) ?? fail("NoQuiz"); }
  private hosted(id: number, me: string): QuizRec {
    const q = this.at(id);
    if (q.host !== me) fail("NotHost");
    if (q.state !== 0) fail("Closed");
    return q;
  }
  private pull(who: string, amount: bigint) {
    if (amount === 0n) return;
    const have = this.cash.get(who) ?? 0n;
    if (have < amount) fail("NoCash");
    this.cash.set(who, have - amount);
  }
  private credit(who: string, amount: bigint) { this.owedTo.set(who, (this.owedTo.get(who) ?? 0n) + amount); }

  // ---------------------------------------------------------------- seeding (demo)

  /** Puts a quiz in exactly the state of `q` (see the note at the top). Returns its id. */
  seed(q: Quiz, sheets: Map<string, { sheet: Hex; commitment: Hex }> = new Map()): number {
    const teams: TeamRec[] = q.teams.map((t) => ({
      who: t.who.toLowerCase(), name: t.name, players: t.players, score: t.score, paper: t.paper, paid: q.entryPerHead * BigInt(t.players),
    }));
    const teamOf = new Map<string, number>();
    teams.forEach((t, i) => { if (!t.paper && !teamOf.has(t.who)) teamOf.set(t.who, i + 1); });
    const rec: QuizRec = {
      host: q.host.toLowerCase(), name: q.name, entryPerHead: q.entryPerHead, rounds: q.rounds, questions: q.questions, splitBps: [...q.splitBps],
      hostKey: q.hostKey, finishBy: q.finishBy, currentRound: q.currentRound, roundOpen: q.roundOpen, markedRounds: q.markedRounds,
      state: q.state === "finished" ? 1 : q.state === "cancelled" ? 2 : 0, pot: q.pot, teams, teamOf, sheets: new Map(), masks: new Map(),
    };
    for (const [k, s] of sheets) rec.sheets.set(k, { data: s.sheet, commitment: s.commitment });
    q.handedIn.forEach((row, r) => row.forEach((got, i) => {
      const k = sheetKey(r + 1, i);
      if (got && !rec.sheets.has(k) && !teams[i]?.paper) rec.sheets.set(k, { data: "0x00", commitment: ZERO32 });
    }));
    q.masks.forEach((row, r) => rec.masks.set(r + 1, [...row]));
    if (q.id >= 1 && q.id <= this.quizzes.length) {
      this.quizzes[q.id - 1] = rec;
      return q.id;
    }
    this.quizzes.push(rec);
    return this.quizzes.length;
  }

  // ---------------------------------------------------------------- live signals (in-memory bus)

  listen(quiz: number, on: (s: Signal) => void): () => void {
    let set = this.bus.get(quiz);
    if (!set) { set = new Set(); this.bus.set(quiz, set); }
    set.add(on);
    return () => { this.bus.get(quiz)?.delete(on); };
  }

  async signal(s: Signal): Promise<boolean> {
    if (!this.liveWorks) return false;
    for (const f of [...(this.bus.get(s.quiz) ?? [])]) {
      const copy = { ...s };
      setTimeout(() => {
        if (!this.bus.get(s.quiz)?.has(f)) return; // unsubscribed since
        try { f(copy); } catch { /* a listener's problem stays there */ }
      }, 0);
    }
    return true;
  }

  live() { return this.liveWorks; }
}
