import assert from "node:assert/strict";
import { test } from "node:test";
import { brokenAt, START } from "../domain/seal.ts";
import type { Entry, Kind } from "../domain/shifts.ts";
import { ChainError } from "./errors.ts";
import { FakeContract } from "./fake.ts";
import { readChain, readLines, readLog, rules, writeCall } from "./log.ts";

const [ANA, BEN] = [`0x${"a1".repeat(20)}`, `0x${"b2".repeat(20)}`];
const SECRET = new Uint8Array(32).fill(1);
const say = (kind: Kind, about: number | null = null): Entry => ({ kind, about, yes: null });
const make = () => new FakeContract(rules, 1000).as(ANA).run(writeCall(0, say("in"), ANA, SECRET));
const refusal = async (p: Promise<unknown>) => { const e = await p.then(() => null, (x: unknown) => x); assert.ok(e instanceof ChainError && e.failure.code === "reverted"); return [e.failure.name, ...e.failure.args]; };

test("the network's clock goes on a line, not hers", async () => {
  const c = make().advance(60);
  await c.send(await c.prepare(writeCall(1, say("no-lunch", 600), ANA, SECRET)));
  assert.deepEqual((await readLog(c, SECRET)).lines, [{ ...say("in"), at: 1000, index: 0 }, { ...say("no-lunch", 600), at: 1060, index: 1 }]);
});

test("a line can only go at the end, once, at one size", async () => {
  const c = make();
  for (const index of [0, 2]) assert.deepEqual(await refusal(c.prepare(writeCall(index, say("out"), ANA, SECRET))), ["NotNext", 1n]);
  assert.deepEqual(await refusal(c.prepare({ fn: "write", args: [1n, "0x01"] })), ["WrongSize", 1n]);
  assert.equal(await c.read("count", [ANA]), 1n);
});

test("each account has its own log, and only her secret opens it", async () => {
  const c = make();
  assert.deepEqual((await readLog(c.as(BEN), SECRET)).sealed, []);
  assert.deepEqual(await readLog(c.as(null), SECRET), { who: null, sealed: [], lines: [], shut: 0 });
  const other = await readLog(c.as(ANA), new Uint8Array(32));
  assert.deepEqual([other.lines.length, other.shut], [0, 1]);
});

test("a long log is read in pages, and later only what is new", async () => {
  const c = make();
  for (let i = 1; i < 130; i++) c.advance(60).run(writeCall(i, say("in"), ANA, SECRET));
  const { sealed } = await readLog(c, SECRET);
  assert.equal(sealed.length, 130);
  assert.equal(brokenAt(ANA, 0, START, sealed), -1);
  assert.equal((await c.read<string>("head", [ANA])), sealed.at(-1)!.print);
  assert.equal((await readLines(c, ANA, 125, 3)).length, 3);
  c.run(writeCall(130, say("out"), ANA, SECRET));
  assert.deepEqual((await readLog(c, SECRET, sealed)).sealed, await readLines(c, ANA));
});

test("a record's lines come with one more on each side", async () => {
  const c = make();
  for (let i = 1; i < 5; i++) c.advance(60).run(writeCall(i, say("in"), ANA, SECRET));
  const all = await readLines(c, ANA);
  assert.deepEqual(await readChain(c, { who: ANA, from: 1, lines: [0, 0] }), { before: all[0], lines: all.slice(1, 3), after: all[3] });
  assert.deepEqual(await readChain(c, { who: ANA, from: 0, lines: [0, 0, 0, 0, 0] }), { before: null, lines: all, after: null });
});
