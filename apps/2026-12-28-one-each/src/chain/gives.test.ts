// The rules on the fake, by the same checks the contract's own tests make.
import assert from "node:assert/strict";
import { test } from "node:test";
import { NONE, WEEK, cut, left, type Offer } from "../domain/give.ts";
import { ChainError } from "./errors.ts";
import { FakeContract } from "./fake.ts";
import { NO_PROOF, againCall, collectCall, drawCall, fakeProof, giveCall, joinCall, moreCall, passCall, postCall, readAll, readLine, readSeen, rules, sealCall, stopCall, type World } from "./gives.ts";
import type { Call } from "./ports.ts";

const GIVER = "0x00000000000000000000000000000000000000a1";
const who = (n: number) => `0x${(0x1000 + n).toString(16).padStart(40, "0")}`;
const offer = (o: Partial<Offer> = {}): Offer => ({ from: "the bakery", what: "loaves", place: "the side door", count: 12, who: "person", closesAt: 10_000, every: 0, shape: 0, color: 0, ...o });
const make = (o: Partial<Offer> = {}) => new FakeContract<World>(rules, 1000).as(GIVER).run(giveCall(offer(o)));
const join = (c: FakeContract<World>, round: number, from: number, to: number) => { for (let n = from; n < to; n++) c.as(who(n)).run(joinCall(1, round, NONE, fakeProof(who(n)))); return c; };
const draw = (c: FakeContract<World>, round: number, at: number) => { c.advance(Math.max(0, at - c.now())).as(GIVER).run(sealCall(1, round)); try { c.advance(10).run(drawCall(1, round)); } catch { /* there was enough for all */ } return c; };
const no = (c: FakeContract<World>, call: Call, name: string) => assert.throws(() => c.run(call), (e: unknown) => e instanceof ChainError && e.failure.code === "reverted" && e.failure.name === name);
const winners = async (c: FakeContract<World>, round: number) => { const s = await readSeen(c, 1), r = s.round === round ? s.r : s.before!.r; return (await readLine(c, 1, round, r)).filter((e) => e.rank <= cut(r)); };

test("16 want one of 12: the draw gives out exactly 12, and the other 4 go first next week", async () => {
  const c = draw(join(make({ every: WEEK }), 1, 0, 16), 1, 10_000);
  const got = new Set((await winners(c, 1)).map((e) => e.account));
  assert.equal(got.size, 12);
  for (let n = 0; n < 16; n++) assert.equal((await readSeen(c.as(who(n)), 1)).m.first, !got.has(who(n)));
  draw(join(c, 2, 0, 40), 2, 10_000 + WEEK);
  const next = new Set((await winners(c, 2)).map((e) => e.account));
  assert.equal(next.size, 12);
  for (let n = 0; n < 16; n++) if (!got.has(who(n))) assert.ok(next.has(who(n)));
});

test("with enough for everyone there is no draw, and what is left goes to whoever comes", async () => {
  const c = draw(join(make(), 1, 0, 9), 1, 10_000);
  assert.equal(left((await readSeen(c, 1)).r), 3);
  join(c, 1, 9, 12);
  no(c.as(who(12)), joinCall(1, 1, NONE, fakeProof(who(12))), "NoneLeft");
});

test("one person gets in once, and only as a person", () => {
  const c = join(make(), 1, 0, 1);
  no(c, joinCall(1, 1, NONE, fakeProof(who(0))), "AlreadyIn");
  no(c.as(who(5)), joinCall(1, 1, NONE, fakeProof(who(0))), "AlreadyIn");
  no(c.as(who(6)), joinCall(1, 1, NONE, NO_PROOF), "NotAPerson");
});

test("collecting works once, passing moves the line up, and the rest can do neither", async () => {
  const c = draw(join(make({ count: 2 }), 1, 0, 4), 1, 10_000);
  const line = (await readLine(c, 1, 1, (await readSeen(c, 1)).r)).sort((a, b) => a.rank - b.rank);
  assert.deepEqual(line.map((e) => e.rank), [1, 2, 3, 4]);
  no(c.as(line[2]!.account), collectCall(1, 1), "DidNotGet");
  c.as(line[0]!.account).run(collectCall(1, 1));
  no(c, collectCall(1, 1), "AlreadyDone");
  c.as(line[1]!.account).run(passCall(1, 1));
  c.as(line[2]!.account).run(collectCall(1, 1));
  no(c.as(line[3]!.account), collectCall(1, 1), "DidNotGet");
  c.as(GIVER).run(moreCall(1, 1, 1)).as(line[3]!.account).run(collectCall(1, 1));
  assert.equal((await readSeen(c, 1)).r.collected, 3);
});

test("a giver can stop, start again and post codes, and nobody else can", async () => {
  const c = make({ every: WEEK });
  no(c.as(who(1)), stopCall(1), "NotYours");
  no(c.as(GIVER), againCall(1, 3, 20_000), "NotDrawn");
  no(c, postCall(1, 1, NONE), "NotDrawn");
  c.run(stopCall(1)).run(againCall(1, 3, 20_000));
  const s = await readSeen(c, 1);
  assert.deepEqual([s.round, s.r.count, s.before!.r.phase, s.g.every], [2, 3, "off", 0]);
  assert.equal((await readAll(c)).length, 1);
});
