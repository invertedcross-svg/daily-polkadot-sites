import assert from "node:assert/strict";
import { test } from "node:test";
import { ChainError } from "./errors.ts";
import { putCall, readJar, rules, takeCall } from "../testing/jar.ts";
import { FakeContract, FakeLive } from "./fake.ts";

const [ANA, BEN] = ["0xA1", "0xB2"];
const make = () => new FakeContract(rules, 1000).fund(ANA, 10n).fund(BEN, 10n).as(ANA);
const code = async (p: Promise<unknown>) => { const e = await p.then(() => null, (x: unknown) => x); assert.ok(e instanceof ChainError); return e.failure.code === "reverted" ? e.failure.name : e.failure.code; };

test("a call moves CASH, emits its event and lands", async () => {
  const c = make();
  const landed = await c.send(await c.prepare(putCall(4n)));
  assert.deepEqual(landed.events, [{ name: "Put", args: { who: "0xa1", amount: 4n } }]);
  assert.deepEqual(await landed.finalized, { ok: true, block: landed.block });
  assert.deepEqual(await readJar(c), { total: 4n, mine: 4n });
  assert.equal(await c.cash(), 6n);
});

test("a call that would fail stops at the check and changes nothing", async () => {
  const c = make();
  assert.equal(await code(c.prepare(takeCall())), "NothingToTake");
  assert.equal(await code(c.prepare(putCall(11n))), "cash-short");
  assert.equal(await code(c.as(null).prepare(takeCall())), "no-account");
  assert.equal((await readJar(c)).total, 0n);
});

test("what changed between the check and the send is checked again", async () => {
  const c = make().run(putCall(4n));
  const first = await c.prepare(takeCall());
  await c.send(await c.prepare(takeCall()));
  assert.equal(await code(c.send(first)), "NothingToTake");
  assert.equal(await c.cash(), 10n);
});

test("the permission step shows once, and a planned failure fails one send", async () => {
  const c = make();
  const steps: string[] = [];
  c.failNext = new ChainError({ code: "declined" });
  assert.equal(await code(c.send(await c.prepare(putCall(1n)), (s) => steps.push(s.at))), "declined");
  await c.send(await c.prepare(putCall(1n)), (s) => steps.push(s.at));
  assert.deepEqual(steps, ["permission", "approval", "approval", "sending"]);
});

test("live signals reach the room, and fail like an unreachable store", async () => {
  const live = new FakeLive<number>();
  const heard: number[] = [];
  const stop = live.subscribe("a", (n) => heard.push(n));
  assert.equal(await live.publish("a", 1), true);
  await live.publish("b", 2);
  stop();
  await live.publish("a", 3);
  live.works = false;
  assert.equal(await live.publish("a", 4), false);
  assert.deepEqual(heard, [1]);
});
