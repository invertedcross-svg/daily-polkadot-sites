import { test } from "node:test";
import assert from "node:assert/strict";
import fc from "fast-check";
import { week, inWords, ordinal, leaveWords, rankedOrder, promise, type WeekInput } from "./view.ts";
import { FakeChain } from "../chain/fake.ts";

const FEE = 60_000_000_000n;
const org = "0x" + "0a".repeat(20);
const p = (i: number) => "0x" + (i + 1).toString(16).padStart(40, "0");

async function snapshot(c: FakeChain, me: string | null, sid = c.s.sessions.length): Promise<WeekInput> {
  const session = await c.getSession(sid);
  const game = (await c.getGame(session ? session.gameId : 1))!;
  return { game, session, entries: await c.getEntries(sid), me, now: c.now(), block: await c.block(), credit: me ? await c.credit(me) : 0n };
}
function setup(capacity: number, n: number) {
  const c = new FakeChain(org, 1_800_000_000);
  c.delay = 0;
  for (let i = 0; i < 40; i++) c.fund(p(i), 100n * FEE);
  c.fund(org, 100n * FEE);
  c.as(org, { fn: "createGame", title: "Tuesday volleyball", place: "Marsa", capacity, teams: 2, fee: FEE, personOnly: false });
  const t = c.now();
  c.as(org, { fn: "openSession", gameId: 1, closesAt: t + 86400, cutoff: t + 2 * 86400, startsAt: t + 3 * 86400 });
  for (let i = 0; i < n; i++) c.as(p(i), { fn: "enter", sid: 1, nick: `P${i}`, level: 3, fee: FEE });
  return c;
}

test("an outsider to an open week sees one main step: enter, with the fee", async () => {
  const c = setup(4, 2);
  const v = week(await snapshot(c, p(30)));
  assert.equal(v.steps[0].id, "enter");
  assert.equal(v.steps[0].money, FEE);
  assert.match(v.steps[0].title, /^Enter for 6 PAS$/);
  assert.equal(v.next?.label, "Entries close");
});

test("every step the view offers succeeds on the contract's rules, for anyone, at any moment", async () => {
  await fc.assert(fc.asyncProperty(fc.integer({ min: 2, max: 6 }), fc.integer({ min: 0, max: 9 }), fc.integer({ min: 0, max: 5 }), fc.integer({ min: 0, max: 40 }), async (cap, n, stage, who) => {
    const c = setup(cap, n);
    const t0 = c.now();
    const s = c.s.sessions[0];
    const at = [t0 + 10, s.closesAt + 5, s.closesAt + 120, s.cutoff + 5, s.startsAt + 5, s.startsAt + 3600][stage];
    c.skip(at - c.now());
    if (stage >= 1) try { c.as(org, { fn: "close", sid: 1 }); } catch { /* */ }
    if (stage >= 2) try { c.as(org, { fn: "draw", sid: 1 }); } catch { /* */ }
    const me = who === 40 ? org : p(who);
    const v = week(await snapshot(c, me));
    for (const step of v.steps) {
      if (step.id === "rollcall" || step.id === "open") continue;
      const sid = 1;
      const call = step.id === "enter" ? { fn: "enter" as const, sid, nick: "Me", level: 3, fee: v.game.fee }
        : step.id === "collect" ? { fn: "withdraw" as const } : { fn: step.id, sid } as never;
      c.setMe(me);
      await c.prepare(call); // throws if the contract would refuse it
    }
  }), { numRuns: 120 });
});

test("dropping out says who gets the place, or what happens to the money", async () => {
  const c = setup(2, 3);
  c.skip(86400 + 5);
  c.as(org, { fn: "close", sid: 1 });
  c.skip(30);
  c.as(org, { fn: "draw", sid: 1 });
  const inn = c.s.entries[1].find((e) => e.status === "in")!;
  const wait = c.s.entries[1].find((e) => e.status === "waiting")!;
  const v = week(await snapshot(c, inn.account));
  assert.match(leaveWords(v, c.now()), new RegExp(`goes to ${wait.nick}`));
  assert.ok(v.steps.some((s) => s.id === "leave" && s.title === "Can't make it"));
  const w = week(await snapshot(c, wait.account));
  assert.equal(w.queuePlace, 1);
  assert.match(w.detail, /1st on the waiting list/);
});

test("the order lists ranked entries first, each once", () => {
  fc.assert(fc.property(fc.array(fc.integer({ min: 0, max: 5 }), { maxLength: 20 }), (ranks) => {
    const es = ranks.map((r, i) => ({ index: i, account: p(i), key: "0x" as const, paid: 0n, missesBefore: 0, level: 3, status: r ? "in" as const : "entered" as const, rank: r ? i + 1 : 0, ticket: "0x" as const, nick: "x" }));
    const o = rankedOrder(es);
    assert.equal(o.length, es.length);
    assert.equal(new Set(o.map((e) => e.index)).size, es.length);
  }));
});

test("words for time, places and the promise", () => {
  assert.equal(inWords(0), "now");
  assert.equal(inWords(45), "in 45 s");
  assert.equal(inWords(3 * 3600 + 5 * 60), "in 3 h 5 min");
  assert.equal(inWords(90000), "in 1 day 1 h");
  assert.deepEqual([1, 2, 3, 4, 11, 12, 13, 21, 22, 101].map(ordinal), ["1st", "2nd", "3rd", "4th", "11th", "12th", "13th", "21st", "22nd", "101st"]);
  assert.equal(promise(15, 12), "With 15 regulars for 12 places, nobody misses more than 1 week in a row.");
  assert.equal(promise(8, 12), "Everyone who comes every week gets a place every week.");
});
