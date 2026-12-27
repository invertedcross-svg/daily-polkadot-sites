import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { asksOf, readAsks, readPage } from "../chain/minute.ts";
import { UNIT } from "../domain/cash.ts";
import { counted, still, usedUp } from "../domain/meter.ts";
import { clock, readTimesIn } from "../domain/words.ts";
import { HARBOR, LINA, nextMove, PEOPLE, sample, STAGES, stageFor, stageFromHash } from "./sample.ts";
import { openStage, seeded } from "./scenario.ts";

const at = async (stage: (typeof STAGES)[number]) => { const { contract } = openStage(sample, stage, 0); return { c: contract, call: (await readAsks(contract, contract.peek().asks.length >= 3 ? [3] : []))[0]! }; };

test("every stage opens the same way twice", () => {
  for (const stage of STAGES) {
    const [a, b] = [openStage(sample, stage, 0), openStage(sample, stage, 0)];
    assert.deepEqual(a.contract.peek(), b.contract.peek());
    assert.equal(a.contract.clock, b.contract.clock);
    assert.equal(a.contract.me(), sample.stages[stage].as);
  }
});

test("the story keeps its numbers: 16 minutes, $14 for Lina and $1 back", async () => {
  const { c, call } = await at("stopped");
  assert.deepEqual([call.mins, call.paid, call.limit - call.paid], [16, 14n * UNIT, UNIT]);
  assert.equal(await c.cash(), 46n * UNIT);
  const s = await at("still-talking");
  assert.equal(still(s.call, s.c.now()), true);
  assert.deepEqual(counted(s.call, s.c.now()), { mins: 12, cost: 10n * UNIT });
  const u = await at("used-up");
  assert.ok(usedUp(u.call) && still(u.call, u.c.now()));
});

test("times are read where the story happens, whatever zone this machine is in", async () => {
  readTimesIn("America/New_York");
  const { call } = await at("stopped");
  assert.equal(clock(call.startedAt), "6:13\u00a0pm");
  assert.equal(clock(call.endedAt), "6:29\u00a0pm");
  readTimesIn(undefined);
});

test("the story can be played from the start to the receipt on the seller's phone", async () => {
  const { c } = await at("desk-new");
  for (const say of ["Theo asks", null, "Theo starts it", null, "Theo keeps going"]) {
    if (say === null) { const a = (await asksOf(c, LINA))[0]!; if (a.state === "asked") c.run({ fn: "ready", args: [BigInt(a.id)] }); else c.advance(a.until - c.now()); continue; }
    const m = nextMove(c, PEOPLE.lina)!;
    assert.equal(m.say, say);
    m.run();
    assert.equal(c.me(), PEOPLE.lina);
  }
  assert.equal((await asksOf(c, LINA))[0]!.state, "running");
});

test("the refused stage fails its next send", async () => {
  const { contract, tx } = openStage(sample, "refused", 0);
  await tx.check({ fn: "ask", args: [3n, 1, 5n * UNIT, "0x"], takes: 5n * UNIT });
  await tx.confirm();
  const s = tx.state.get();
  assert.ok(s.phase === "failed" && s.failure.code === "declined");
  assert.equal((await readPage(contract, HARBOR)).people.length, 3);
});

test("nothing in the demo reads the clock or rolls dice", () => {
  for (const f of ["scenario.ts", "sample.ts"]) assert.doesNotMatch(readFileSync(new URL(f, import.meta.url), "utf8"), /Math\.random\(|Date\.now\(|new Date\(/);
  const [a, b] = [seeded(7), seeded(7)];
  for (let i = 0; i < 100; i++) { const x = a(); assert.equal(x, b()); assert.ok(x >= 0 && x < 1); }
});

test("the hash names a stage", () => {
  assert.deepEqual(["#demo", "#demo=refused", "#demo=nope", "#page=1"].map(stageFromHash), ["start", "refused", "start", null]);
  // the bare address: the sample in a plain browser, the person's own data in the Polkadot app
  assert.deepEqual([stageFor("", "browser"), stageFor("#", "browser"), stageFor("", "app")], ["start", "start", null]);
  assert.deepEqual([stageFor("#demo=refused", "app"), stageFor("#page=1", "browser")], ["refused", null]);
});
