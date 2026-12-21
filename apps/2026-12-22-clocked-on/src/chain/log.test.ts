import assert from "node:assert/strict";
import { test } from "node:test";
import { ChainError } from "./errors.ts";
import { FakeContract } from "./fake.ts";
import { readLog, rules, writeCall } from "./log.ts";

const refusal = async (p: Promise<unknown>) => { const e = await p.then(() => null, (x: unknown) => x); assert.ok(e instanceof ChainError && e.failure.code === "reverted"); return e.failure.name; };

test("the network's clock goes on a line, not hers", async () => {
  const c = new FakeContract(rules, 1000).as("0xA1").run(writeCall(0, { kind: "in", about: null })).advance(60);
  await c.send(await c.prepare(writeCall(1, { kind: "no-lunch", about: 750 })));
  assert.deepEqual(await readLog(c), [{ kind: "in", about: null, at: 1000 }, { kind: "no-lunch", about: 750, at: 1060 }]);
});

test("a line can only go at the end, once", async () => {
  const c = new FakeContract(rules, 1000).as("0xA1").run(writeCall(0, { kind: "in", about: null }));
  for (const index of [0, 2]) assert.equal(await refusal(c.prepare(writeCall(index, { kind: "out", about: null }))), "NotNext");
  assert.equal(await refusal(c.prepare({ fn: "write", args: [1, "0x01"] })), "WrongSize");
  assert.equal((await readLog(c)).length, 1);
});

test("each account has its own log", async () => {
  const c = new FakeContract(rules, 1000).as("0xA1").run(writeCall(0, { kind: "in", about: null }));
  assert.deepEqual(await readLog(c.as("0xB2")), []);
  assert.deepEqual(await readLog(c.as(null)), []);
});
