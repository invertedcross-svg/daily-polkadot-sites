import { test } from "node:test";
import assert from "node:assert/strict";
import fc from "fast-check";
import { FakeChain, demoAlias } from "./fake.ts";
import { PERSON_CONTEXT } from "../domain/context.ts";
import { longestWait } from "../domain/draw.ts";
import { ChainError, type Call } from "./types.ts";

const FEE = 60_000_000_000n; // 6 PAS
const org = "0x" + "0a".repeat(20);
const p = (i: number) => "0x" + (i + 1).toString(16).padStart(40, "0");

function setup(capacity = 3, fee = FEE, personOnly = false) {
  const c = new FakeChain(org, 1_800_000_000);
  c.delay = 0;
  for (let i = 0; i < 60; i++) c.fund(p(i), 1_000n * FEE);
  c.as(org, { fn: "createGame", title: "Tuesday volleyball", place: "Marsa sports hall", capacity, teams: 2, fee, personOnly });
  return c;
}
function week(c: FakeChain, gameId = 1) {
  const t = c.now();
  c.as(org, { fn: "openSession", gameId, closesAt: t + 86400, cutoff: t + 2 * 86400, startsAt: t + 3 * 86400 });
  return c.s.sessions.length;
}
const enter = (c: FakeChain, sid: number, i: number, fee = FEE): Call => {
  const call: Call = { fn: "enter", sid, nick: `P${i}`, level: 3, fee };
  c.as(p(i), call);
  return call;
};
function closeAndDraw(c: FakeChain, sid: number) {
  const s = c.s.sessions[sid - 1];
  c.skip(s.closesAt - c.now());
  c.as(org, { fn: "close", sid });
  if (c.s.sessions[sid - 1].phase === "sealed") {
    c.skip(20);
    c.as(org, { fn: "draw", sid });
  }
}
const code = (f: () => void) => { try { f(); return "ok"; } catch (e) { return e instanceof ChainError ? e.code : "throw"; } };
/** The contract's balance always covers every refund and payout still owed. */
function solvent(c: FakeChain) {
  let owed = 0n;
  for (const list of Object.values(c.s.entries)) for (const e of list) owed += e.paid;
  for (const v of Object.values(c.s.credit)) owed += v;
  assert.equal(c.s.held, owed);
}

test("fees, nicknames and duplicates are checked like the contract", () => {
  const c = setup();
  const sid = week(c);
  assert.equal(code(() => enter(c, sid, 0, FEE - 1n)), "WrongFee");
  assert.equal(code(() => c.as(p(0), { fn: "enter", sid, nick: "", level: 3, fee: FEE })), "BadInput");
  assert.equal(code(() => c.as(p(0), { fn: "enter", sid, nick: "x", level: 6, fee: FEE })), "BadInput");
  enter(c, sid, 0);
  assert.equal(code(() => enter(c, sid, 0)), "AlreadyEntered");
  solvent(c);
});

test("everyone fits: straight in, no draw", () => {
  const c = setup(3);
  const sid = week(c);
  for (let i = 0; i < 3; i++) enter(c, sid, i);
  closeAndDraw(c, sid);
  assert.equal(c.s.sessions[sid - 1].phase, "drawn");
  assert.deepEqual(c.s.entries[sid].map((e) => e.status), ["in", "in", "in"]);
});

test("whoever missed out goes first next week", () => {
  const c = setup(2);
  const s1 = week(c);
  for (let i = 0; i < 4; i++) enter(c, s1, i);
  closeAndDraw(c, s1);
  const out = c.s.entries[s1].filter((e) => e.status === "waiting").map((e) => e.account);
  assert.equal(out.length, 2);
  c.skip(c.s.sessions[s1 - 1].startsAt - c.now());
  c.as(org, { fn: "settle", sid: s1 });
  const s2 = week(c);
  for (let i = 0; i < 4; i++) enter(c, s2, i);
  closeAndDraw(c, s2);
  const inNow = c.s.entries[s2].filter((e) => e.status === "in").map((e) => e.account).sort();
  assert.deepEqual(inNow, [...out].sort());
  solvent(c);
});

test("regulars never wait longer than the promise, whatever the hashes", () => {
  fc.assert(fc.property(fc.integer({ min: 3, max: 12 }), fc.integer({ min: 2, max: 11 }), (E, C0) => {
    const C = Math.min(C0, E - 1);
    const c = setup(C, 0n);
    const run = new Array(E).fill(0);
    for (let w = 0; w < 2 * E; w++) {
      const sid = week(c);
      for (let i = 0; i < E; i++) enter(c, sid, i, 0n);
      closeAndDraw(c, sid);
      c.s.entries[sid].forEach((e, i) => { run[i] = e.status === "in" ? 0 : run[i] + 1; assert.ok(run[i] <= longestWait(E, C)); });
      c.skip(c.s.sessions[sid - 1].startsAt - c.now());
      c.as(org, { fn: "settle", sid });
      c.skip(3600 * 7 + w * 13); // a different draw block each week
    }
  }), { numRuns: 30 });
});

test("dropping out hands the place to the first on the waiting list", () => {
  const c = setup(2);
  const sid = week(c);
  for (let i = 0; i < 3; i++) enter(c, sid, i);
  closeAndDraw(c, sid);
  const inn = c.s.entries[sid].find((e) => e.status === "in")!;
  const wait = c.s.entries[sid].find((e) => e.status === "waiting")!;
  c.as(inn.account, { fn: "leave", sid });
  assert.equal(c.s.entries[sid][wait.index].status, "in");
  assert.equal(c.s.credit[inn.account], FEE);
  solvent(c);
});

test("a late drop with nobody waiting forfeits the fee to the organiser", () => {
  const c = setup(3);
  const sid = week(c);
  for (let i = 0; i < 2; i++) enter(c, sid, i);
  closeAndDraw(c, sid);
  c.skip(c.s.sessions[sid - 1].cutoff - c.now());
  c.as(p(0), { fn: "leave", sid });
  assert.equal(c.s.entries[sid][0].status, "forfeited");
  c.skip(c.s.sessions[sid - 1].startsAt - c.now());
  c.as(org, { fn: "settle", sid });
  assert.equal(c.s.credit[org], 2n * FEE);
  solvent(c);
});

test("cancelling refunds everyone and restores the weeks missed", () => {
  const c = setup(2);
  const s1 = week(c);
  for (let i = 0; i < 4; i++) enter(c, s1, i);
  closeAndDraw(c, s1);
  c.skip(c.s.sessions[s1 - 1].startsAt - c.now());
  c.as(org, { fn: "settle", sid: s1 });
  const before = c.s.entries[s1].map((e) => c.missesOf(1, e.key));
  const s2 = week(c);
  for (let i = 0; i < 4; i++) enter(c, s2, i);
  closeAndDraw(c, s2);
  c.as(org, { fn: "cancel", sid: s2 });
  assert.deepEqual(c.s.entries[s2].map((e) => c.missesOf(1, e.key)), before);
  for (let i = 0; i < 4; i++) assert.equal(c.s.credit[p(i)] ?? 0n, c.s.entries[s1][i].status === "in" ? FEE : 2n * FEE);
  solvent(c);
});

test("people-only games take a personhood alias, one place per person", () => {
  const c = setup(3, FEE, true);
  const sid = week(c);
  assert.equal(code(() => enter(c, sid, 0)), "NotAPerson");
  const req = (who: string, context = PERSON_CONTEXT) => ({ expectedStatus: 1, proof: "0x00" as const, expectedAlias: demoAlias(who), ringIndex: 0, context: context as `0x${string}`, revision: 0, message: who as `0x${string}` });
  c.as(p(0), { fn: "enterAsPerson", sid, nick: "Ana", level: 3, fee: FEE, proof: req(p(0)) });
  assert.equal(code(() => c.as(p(1), { fn: "enterAsPerson", sid, nick: "Ana2", level: 3, fee: FEE, proof: req(p(0)) })), "NotAPerson");
  assert.equal(code(() => c.as(p(1), { fn: "enterAsPerson", sid, nick: "Ben", level: 3, fee: FEE, proof: req(p(1), "0x" + "11".repeat(32)) })), "WrongContext");
});

test("a dry run never changes anything, and money moves only on send", async () => {
  const c = setup(2);
  const sid = week(c);
  c.setMe(p(5));
  const before = JSON.stringify(c.s, (_k, v) => (typeof v === "bigint" ? v.toString() : v));
  const prep = await c.prepare({ fn: "enter", sid, nick: "Me", level: 2, fee: FEE });
  assert.equal(JSON.stringify(c.s, (_k, v) => (typeof v === "bigint" ? v.toString() : v)), before);
  await c.send(prep);
  assert.equal((await c.getEntries(sid))[0].nick, "Me");
  await assert.rejects(c.prepare({ fn: "enter", sid, nick: "Me", level: 2, fee: FEE }), (e: ChainError) => e.code === "AlreadyEntered");
  solvent(c);
});
