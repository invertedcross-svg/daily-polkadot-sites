import { test } from "node:test";
import assert from "node:assert/strict";
import { FakeChain, sheetKey } from "./fake.ts";
import { parseEnvelope, parseSignal } from "./statements.ts";
import { payouts } from "../domain/score.ts";
import { ChainError, ERROR_WORDS, type Call, type Hex, type SendStatus, type Signal } from "./types.ts";

const T0 = 1_800_000_000;
const ENTRY = 2_000_000n; // $2 a head
const host = "0x" + "aa".repeat(20);
const p = (i: number) => "0x" + (i + 1).toString(16).padStart(40, "0");
const SHEET = ("0x" + "ab".repeat(40)) as Hex;
const COMMIT = ("0x" + "cd".repeat(32)) as Hex;
const KEY = ("0x" + "11".repeat(32)) as Hex;

const code = (f: () => unknown) => {
  try { f(); return "ok"; } catch (e) { return e instanceof ChainError ? e.code : "throw"; }
};

function create(c: FakeChain, over: Partial<Extract<Call, { fn: "create" }>> = {}) {
  return c.as(host).run({ fn: "create", name: "Tuesday at The Wheatsheaf", entryPerHead: ENTRY, rounds: 2, questions: 10, splitBps: [7000, 3000, 0], hostKey: KEY, finishBy: T0 + 4 * 3600, ...over })!;
}

/** A night with `n` app teams of 4 (accounts p(0)..p(n-1)), every account funded. */
function night(n = 3, over: Partial<Extract<Call, { fn: "create" }>> = {}) {
  const c = new FakeChain(T0, host);
  c.fund(host, 1_000_000_000n);
  for (let i = 0; i < 30; i++) c.fund(p(i), 1_000_000_000n);
  const id = create(c, over);
  for (let i = 0; i < n; i++) c.as(p(i)).run({ fn: "join", quiz: id, teamName: `Team ${i}`, players: 4 });
  return { c, id };
}

const hand = (c: FakeChain, id: number, i: number, round: number) => c.as(p(i)).run({ fn: "handIn", quiz: id, round, sheet: SHEET, commitment: COMMIT });

test("create checks sizes, the split and the finish-by time", () => {
  const c = new FakeChain(T0, host);
  assert.equal(code(() => create(c, { rounds: 0 })), "BadSize");
  assert.equal(code(() => create(c, { rounds: 11 })), "BadSize");
  assert.equal(code(() => create(c, { questions: 17 })), "BadSize");
  assert.equal(code(() => create(c, { splitBps: [5000, 3000, 1000] })), "BadSplit");
  assert.equal(code(() => create(c, { splitBps: [3000, 7000, 0] })), "BadSplit");
  assert.equal(code(() => create(c, { splitBps: [5000, 2000, 3000] })), "BadSplit");
  assert.equal(code(() => create(c, { finishBy: T0 + 3599 })), "BadDeadline");
  assert.equal(code(() => create(c, { finishBy: T0 + 7 * 86_400 + 1 })), "BadDeadline");
  assert.equal(create(c), 1);
  assert.equal(create(c, { splitBps: [10_000, 0, 0] }), 2);
});

test("errors carry the contract's error name and its plain words", async () => {
  const c = new FakeChain(T0, host);
  await assert.rejects(c.quiz(1), (e: unknown) => e instanceof ChainError && e.code === "NoQuiz" && e.message === ERROR_WORDS.NoQuiz);
});

test("joining takes the entry, and a second join from the same account is refused", async () => {
  const { c, id } = night(1);
  assert.equal(await c.as(p(0)).balance(), 1_000_000_000n - 4n * ENTRY);
  assert.equal(code(() => c.as(p(0)).run({ fn: "join", quiz: id, teamName: "Again", players: 2 })), "AlreadyJoined");
  assert.equal(code(() => c.as(p(1)).run({ fn: "join", quiz: id, teamName: "Big", players: 11 })), "BadSize");
  assert.equal(code(() => c.as(p(1)).run({ fn: "join", quiz: id, teamName: "Nobody", players: 0 })), "BadSize");
  assert.equal(code(() => c.as(p(1)).run({ fn: "join", quiz: 9, teamName: "Lost", players: 2 })), "NoQuiz");
  c.as("0x" + "99".repeat(20));
  assert.equal(code(() => c.run({ fn: "join", quiz: id, teamName: "Broke", players: 2 })), "NoCash");
  const q = await c.quiz(id);
  assert.equal(q.teams.length, 1);
  assert.equal(q.pot, 4n * ENTRY);
  assert.deepEqual(q.teams[0], { index: 0, who: p(0), name: "Team 0", players: 4, score: 0, paper: false });
});

test("a free night takes no CASH", async () => {
  const c = new FakeChain(T0, host);
  create(c, { entryPerHead: 0n });
  c.as(p(0)).run({ fn: "join", quiz: 1, teamName: "Skint", players: 3 });
  assert.equal((await c.quiz(1)).pot, 0n);
});

test("a quiz takes at most 24 teams", () => {
  const { c, id } = night(24);
  assert.equal(code(() => c.as(p(24)).run({ fn: "join", quiz: id, teamName: "One more", players: 1 })), "Full");
  assert.equal(code(() => c.as(host).run({ fn: "joinPaper", quiz: id, teamName: "Paper", players: 1 })), "Full");
});

test("paper teams: host only, the host pays, and joining closes at the first pens down", async () => {
  const { c, id } = night(1);
  assert.equal(code(() => c.as(p(1)).run({ fn: "joinPaper", quiz: id, teamName: "Paper", players: 3 })), "NotHost");
  const before = await c.as(host).balance();
  c.run({ fn: "joinPaper", quiz: id, teamName: "Quiz in My Pants", players: 3 });
  c.run({ fn: "joinPaper", quiz: id, teamName: "Les Quizerables", players: 2 });
  assert.equal(await c.balance(), before! - 5n * ENTRY);
  const q = await c.quiz(id);
  assert.deepEqual(q.teams.map((t) => [t.who, t.paper]), [[p(0), false], [host, true], [host, true]]);
  assert.equal(q.pot, 9n * ENTRY);
  // The host still has no app team of its own, so it can't hand in for the paper teams.
  c.run({ fn: "openRound", quiz: id });
  assert.equal(code(() => c.run({ fn: "handIn", quiz: id, round: 1, sheet: SHEET, commitment: COMMIT })), "NotTeam");
  // Joining stays open while round 1 is open...
  c.as(p(1)).run({ fn: "join", quiz: id, teamName: "Late but fine", players: 2 });
  c.as(host).run({ fn: "pensDown", quiz: id });
  // ...and closes at its pens down.
  assert.equal(code(() => c.as(p(2)).run({ fn: "join", quiz: id, teamName: "Too late", players: 2 })), "TooLate");
  assert.equal(code(() => c.as(host).run({ fn: "joinPaper", quiz: id, teamName: "Too late", players: 2 })), "TooLate");
});

test("joining closes at the finish-by time", () => {
  const { c, id } = night(1);
  c.advance(4 * 3600 + 1);
  assert.equal(code(() => c.as(p(1)).run({ fn: "join", quiz: id, teamName: "Late", players: 2 })), "TooLate");
});

test("rounds: only the host opens them, one at a time, and only with teams", () => {
  const c = new FakeChain(T0, host);
  const id = create(c);
  assert.equal(code(() => c.run({ fn: "openRound", quiz: id })), "NoTeams");
  c.fund(p(0), 100_000_000n).as(p(0)).run({ fn: "join", quiz: id, teamName: "A", players: 1 });
  assert.equal(code(() => c.run({ fn: "openRound", quiz: id })), "NotHost");
  c.as(host).run({ fn: "openRound", quiz: id });
  assert.equal(code(() => c.run({ fn: "openRound", quiz: id })), "RoundStillOpen");
  c.run({ fn: "pensDown", quiz: id });
  assert.equal(code(() => c.run({ fn: "pensDown", quiz: id })), "RoundNotOpen");
  c.run({ fn: "openRound", quiz: id });
  c.run({ fn: "pensDown", quiz: id });
  assert.equal(code(() => c.run({ fn: "openRound", quiz: id })), "WrongRound");
});

test("hand in: own team, the open round, before pens down, and redo until then", async () => {
  const { c, id } = night(2);
  assert.equal(code(() => hand(c, id, 0, 1)), "WrongRound"); // not open yet (round 0 is current)
  c.as(host).run({ fn: "openRound", quiz: id });
  assert.equal(code(() => hand(c, id, 5, 1)), "NotTeam");
  assert.equal(code(() => hand(c, id, 0, 2)), "WrongRound");
  assert.equal(code(() => c.as(p(0)).run({ fn: "handIn", quiz: id, round: 1, sheet: "0x", commitment: COMMIT })), "BadSize");
  assert.equal(code(() => c.as(p(0)).run({ fn: "handIn", quiz: id, round: 1, sheet: ("0x" + "00".repeat(1025)) as Hex, commitment: COMMIT })), "BadSize");
  hand(c, id, 0, 1);
  const second = ("0x" + "ef".repeat(10)) as Hex;
  c.as(p(0)).run({ fn: "handIn", quiz: id, round: 1, sheet: second, commitment: COMMIT }); // a redo replaces it
  assert.deepEqual(await c.sheet(id, 1, p(0)), { sheet: second, commitment: COMMIT });
  assert.deepEqual((await c.quiz(id)).handedIn, [[true, false]]);
  c.as(host).run({ fn: "pensDown", quiz: id });
  assert.equal(code(() => hand(c, id, 1, 1)), "RoundNotOpen");
  assert.equal(code(() => hand(c, id, 0, 1)), "RoundNotOpen");
  assert.deepEqual(await c.sheets(id, 1), [second, "0x"]);
  assert.deepEqual(await c.sheet(id, 1, p(7)), { sheet: "0x", commitment: "0x" + "00".repeat(32) });
});

test("marking: in order, only sealed rounds, once each, masks in range", async () => {
  const { c, id } = night(2);
  c.as(host).run({ fn: "openRound", quiz: id });
  hand(c, id, 0, 1);
  hand(c, id, 1, 1);
  c.as(host);
  assert.equal(code(() => c.run({ fn: "mark", quiz: id, round: 1, masks: [1, 1] })), "NotSealed");
  c.run({ fn: "pensDown", quiz: id });
  c.run({ fn: "openRound", quiz: id });
  hand(c, id, 0, 2);
  c.as(host);
  assert.equal(code(() => c.run({ fn: "mark", quiz: id, round: 2, masks: [1, 0] })), "WrongRound");
  assert.equal(code(() => c.run({ fn: "mark", quiz: id, round: 0, masks: [1, 0] })), "WrongRound");
  assert.equal(code(() => c.run({ fn: "mark", quiz: id, round: 1, masks: [1] })), "BadSize");
  assert.equal(code(() => c.run({ fn: "mark", quiz: id, round: 1, masks: [1 << 10, 0] })), "BadMask"); // 10 questions: bits 0..9
  assert.equal(code(() => c.as(p(0)).run({ fn: "mark", quiz: id, round: 1, masks: [1, 1] })), "NotHost");
  // Marking round 1 while round 2 is open is fine.
  c.as(host).run({ fn: "mark", quiz: id, round: 1, masks: [0b1011, 0b1] });
  assert.equal(code(() => c.run({ fn: "mark", quiz: id, round: 1, masks: [1, 1] })), "AlreadyMarked");
  assert.equal(code(() => c.run({ fn: "mark", quiz: id, round: 2, masks: [1, 0] })), "NotSealed");
  const q = await c.quiz(id);
  assert.deepEqual(q.teams.map((t) => t.score), [3, 1]);
  assert.deepEqual(q.masks, [[0b1011, 0b1]]);
  assert.equal(q.markedRounds, 1);
});

test("NoSheet: an app team that handed in nothing can't score, a paper team can", async () => {
  const { c, id } = night(2);
  c.as(host).run({ fn: "joinPaper", quiz: id, teamName: "On paper", players: 4 });
  c.run({ fn: "openRound", quiz: id });
  hand(c, id, 0, 1); // team 1 hands in nothing
  c.as(host).run({ fn: "pensDown", quiz: id });
  assert.equal(code(() => c.run({ fn: "mark", quiz: id, round: 1, masks: [1, 1, 1] })), "NoSheet");
  // Nothing changed by the failed mark.
  assert.equal((await c.quiz(id)).markedRounds, 0);
  // Zero for the team without a sheet is fine; the paper team scores without a sheet.
  c.run({ fn: "mark", quiz: id, round: 1, masks: [0b11, 0, 0b111] });
  assert.deepEqual((await c.quiz(id)).teams.map((t) => t.score), [2, 0, 3]);
});

/** Plays a whole two-round night with the given masks per round; every app team hands in each round. */
function play(c: FakeChain, id: number, masks: number[][]) {
  const q = c.quizzes[id - 1];
  for (let r = 1; r <= masks.length; r++) {
    c.as(host).run({ fn: "openRound", quiz: id });
    for (const t of q.teams) if (!t.paper) c.as(t.who).run({ fn: "handIn", quiz: id, round: r, sheet: SHEET, commitment: COMMIT });
    c.as(host).run({ fn: "pensDown", quiz: id });
    c.run({ fn: "mark", quiz: id, round: r, masks: masks[r - 1] });
  }
}

test("finish pays exactly what payouts() says, adding up to the pot", async () => {
  const { c, id } = night(4, { splitBps: [6000, 3000, 1000] });
  c.as(host).run({ fn: "joinPaper", quiz: id, teamName: "On paper", players: 3 });
  play(c, id, [[0b111, 0b1, 0b11, 0b1, 0b1111], [0b1, 0b11, 0b1, 0b11, 0]]);
  assert.equal(code(() => c.as(p(0)).run({ fn: "finish", quiz: id })), "NotHost");
  const q = await c.quiz(id);
  const want = payouts(q.pot, q.splitBps, q.teams.map((t) => t.score));
  c.as(host).run({ fn: "finish", quiz: id });
  const owed = new Map<string, bigint>();
  q.teams.forEach((t, i) => owed.set(t.who, (owed.get(t.who) ?? 0n) + want[i]));
  for (const [who, amount] of owed) assert.equal(await c.owed(who), amount, who);
  assert.equal(want.reduce((a, b) => a + b, 0n), q.pot);
  assert.equal((await c.quiz(id)).state, "finished");
  assert.equal(code(() => c.run({ fn: "finish", quiz: id })), "Closed");
  assert.equal(code(() => c.run({ fn: "cancel", quiz: id })), "Closed");
});

test("finish waits for every round to be marked", () => {
  const { c, id } = night(2);
  play(c, id, [[1, 1]]);
  assert.equal(code(() => c.as(host).run({ fn: "finish", quiz: id })), "NotAllMarked");
});

test("cancel: the host before the first pens down, anyone after the finish-by time, and every entry goes back", async () => {
  const { c, id } = night(2);
  c.as(host).run({ fn: "joinPaper", quiz: id, teamName: "On paper", players: 3 });
  assert.equal(code(() => c.as(p(0)).run({ fn: "cancel", quiz: id })), "TooEarly");
  const clone = c.clone();
  clone.as(host).run({ fn: "cancel", quiz: id });
  assert.equal(await clone.owed(p(0)), 4n * ENTRY);
  assert.equal(await clone.owed(host), 3n * ENTRY);
  assert.equal((await clone.quiz(id)).state, "cancelled");
  assert.equal(await c.owed(p(0)), 0n, "the clone changed nothing here");

  c.as(host).run({ fn: "openRound", quiz: id });
  c.run({ fn: "pensDown", quiz: id });
  assert.equal(code(() => c.run({ fn: "cancel", quiz: id })), "TooLate");
  c.advance(4 * 3600);
  assert.equal(code(() => c.as(p(1)).run({ fn: "cancel", quiz: id })), "TooEarly"); // at finishBy exactly: not yet
  c.advance(1);
  c.as(p(1)).run({ fn: "cancel", quiz: id });
  assert.equal(await c.owed(p(0)), 4n * ENTRY);
  assert.equal(await c.owed(p(1)), 4n * ENTRY);
  assert.equal(await c.owed(host), 3n * ENTRY);
  assert.equal(code(() => c.run({ fn: "cancel", quiz: id })), "Closed");
  assert.equal(code(() => c.as(p(0)).run({ fn: "handIn", quiz: id, round: 1, sheet: SHEET, commitment: COMMIT })), "Closed");
});

test("withdraw pays out what's owed, once", async () => {
  const { c, id } = night(1);
  c.as(host).run({ fn: "cancel", quiz: id });
  c.as(p(0));
  const before = (await c.balance())!;
  c.run({ fn: "withdraw" });
  assert.equal(await c.balance(), before + 4n * ENTRY);
  assert.equal(await c.owed(p(0)), 0n);
  assert.equal(code(() => c.run({ fn: "withdraw" })), "NothingOwed");
});

test("prepare fails like a dry run and changes nothing; send reports each step and returns a new quiz's id", async () => {
  const { c, id } = night(1);
  await assert.rejects(c.as(p(0)).prepare({ fn: "join", quiz: id, teamName: "Again", players: 2 }), (e: unknown) => e instanceof ChainError && e.code === "AlreadyJoined");
  const prep = await c.as(p(1)).prepare({ fn: "join", quiz: id, teamName: "New", players: 3 });
  assert.equal(prep.value, 3n * ENTRY);
  assert.equal((await c.quiz(id)).teams.length, 1, "prepare changes nothing");
  const steps: SendStatus[] = [];
  const r = await c.send(prep, (s) => steps.push(s));
  assert.deepEqual(steps, ["permission", "approving", "signing", "broadcasting", "in-block", "done"]);
  assert.equal(r.id, undefined);
  assert.equal((await c.quiz(id)).teams.length, 2);

  const steps2: SendStatus[] = [];
  const made = await c.as(host).send(await c.prepare({ fn: "create", name: "Thursday", entryPerHead: 0n, rounds: 6, questions: 10, splitBps: [10_000, 0, 0], hostKey: KEY, finishBy: T0 + 7200 }), (s) => steps2.push(s));
  assert.deepEqual(steps2, ["signing", "broadcasting", "in-block", "done"]);
  assert.equal(made.id, 2);
  assert.ok(made.block > r.block);
  await assert.rejects(new FakeChain(T0).prepare({ fn: "withdraw" }), (e: unknown) => e instanceof ChainError && e.code === "NoAccount");
});

test("mine lists the quizzes an account hosts or plays in, newest first", async () => {
  const { c } = night(1);
  create(c);
  c.as(p(0)).run({ fn: "join", quiz: 2, teamName: "Again", players: 1 });
  create(c);
  assert.deepEqual((await c.mine(p(0), 10)).map((q) => q.id), [2, 1]);
  assert.deepEqual((await c.mine(host, 2)).map((q) => q.id), [3, 2]);
  assert.deepEqual(await c.mine(p(9), 10), []);
});

test("seed puts a quiz in any state, and the rules carry on from there", async () => {
  const c = new FakeChain(T0, host);
  c.fund(host, 100_000_000n);
  const q = {
    id: 0, host, name: "Seeded night", entryPerHead: ENTRY, rounds: 3, questions: 10, splitBps: [7000, 3000, 0] as [number, number, number], hostKey: KEY,
    finishBy: T0 + 3600, currentRound: 2, roundOpen: false, markedRounds: 1, state: "open" as const, pot: 9n * ENTRY,
    teams: [
      { index: 0, who: p(0), name: "Sofa So Good", players: 4, score: 3, paper: false },
      { index: 1, who: p(1), name: "Agatha Quiztie", players: 2, score: 1, paper: false },
      { index: 2, who: host, name: "On paper", players: 3, score: 2, paper: true },
    ],
    handedIn: [[true, true, false], [true, false, false]],
    masks: [[0b111, 0b1, 0b11]],
  };
  const id = c.seed(q, new Map([[sheetKey(2, 0), { sheet: SHEET, commitment: COMMIT }]]));
  assert.equal(id, 1);
  assert.deepEqual(await c.quiz(id), { ...q, id: 1 });
  assert.deepEqual(await c.sheets(id, 2), [SHEET, "0x", "0x"]);
  assert.deepEqual(await c.sheets(id, 1), ["0x00", "0x00", "0x"]);
  // Round 2 is sealed and next to mark; team 1 handed nothing in for it.
  assert.equal(code(() => c.as(host).run({ fn: "mark", quiz: id, round: 2, masks: [1, 1, 0] })), "NoSheet");
  c.run({ fn: "mark", quiz: id, round: 2, masks: [1, 0, 1] });
  assert.deepEqual((await c.quiz(id)).teams.map((t) => t.score), [4, 1, 3]);
  // Seeding the same id again replaces it.
  assert.equal(c.seed({ ...q, id: 1, state: "cancelled" }), 1);
  assert.equal((await c.quiz(1)).state, "cancelled");
  assert.equal(await c.quizCount(), 1);
});

test("listen and signal: delivered later, to that quiz's listeners only, until unsubscribed", async () => {
  const c = new FakeChain(T0, host);
  const got: Signal[] = [];
  const other: Signal[] = [];
  const off = c.listen(1, (s) => got.push(s));
  c.listen(2, (s) => other.push(s));
  assert.equal(c.live(), true);
  const s: Signal = { kind: "round", quiz: 1, round: 1, closesAt: T0 + 600 };
  assert.equal(await c.signal(s), true);
  assert.equal(got.length, 0, "not delivered synchronously");
  await new Promise((r) => setTimeout(r, 5));
  assert.deepEqual(got, [s]);
  assert.deepEqual(other, []);
  off();
  await c.signal({ kind: "handed-in", quiz: 1, round: 1, team: p(0) });
  await new Promise((r) => setTimeout(r, 5));
  assert.equal(got.length, 1);
  c.liveWorks = false;
  assert.equal(c.live(), false);
  assert.equal(await c.signal({ kind: "writing", quiz: 2, round: 1, team: p(0), filled: 3 }), false);
});

test("live payloads: malformed or oversized signals are ignored", () => {
  assert.deepEqual(parseSignal({ kind: "away", quiz: 3, round: 2, team: p(0), seconds: 40 }), { kind: "away", quiz: 3, round: 2, team: p(0), seconds: 40 });
  assert.deepEqual(parseSignal({ kind: "round", quiz: 3, round: 2, closesAt: null, extra: "dropped" }), { kind: "round", quiz: 3, round: 2, closesAt: null });
  assert.equal(parseSignal({ kind: "round", quiz: 3, round: 2 }), null);
  assert.equal(parseSignal({ kind: "writing", quiz: 3, round: 2, team: p(0), filled: -1 }), null);
  assert.equal(parseSignal({ kind: "shout", quiz: 3, round: 2 }), null);
  assert.equal(parseSignal({ kind: "handed-in", quiz: "3", round: 2, team: p(0) }), null);
  assert.equal(parseSignal(null), null);
  const env = { v: 1, who: p(0), at: T0, s: { kind: "handed-in", quiz: 3, round: 2, team: p(0) } };
  assert.deepEqual(parseEnvelope(env), env);
  assert.deepEqual(parseEnvelope(JSON.stringify(env)), env);
  assert.equal(parseEnvelope("{not json"), null);
  assert.equal(parseEnvelope({ ...env, v: 2 }), null);
  assert.equal(parseEnvelope({ ...env, s: { ...env.s, team: "x".repeat(2000) } }), null);
});
