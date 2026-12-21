import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { readLog, writeCall } from "../chain/log.ts";
import { late, open, owed, shifts, worked } from "../domain/shifts.ts";
import { STAGES, sample, stageFor, stageFromHash } from "./sample.ts";
import { openStage, seeded } from "./scenario.ts";

test("every stage opens the same way twice", async () => {
  for (const stage of STAGES) {
    const [a, b] = [openStage(sample, stage, 0), openStage(sample, stage, 0)];
    assert.deepEqual(await readLog(a.contract), await readLog(b.contract));
    assert.equal(a.contract.clock, b.contract.clock);
    assert.equal(a.contract.me(), sample.stages[stage].as);
  }
});

test("the sample is the story in PRODUCT.md", async () => {
  const { contract, tx } = openStage(sample, "start", 0);
  const all = shifts(await readLog(contract));
  assert.equal(all.length, 20);
  assert.equal(owed(all), 390); // 6 h 30
  assert.deepEqual([0, 5, 10, 15].map((i) => all.slice(i, i + 5).filter(worked).length), [3, 4, 3, 3]);
  assert.equal(all.slice(5, 15).filter(worked).length, 7); // the pay stub's ten shifts
  assert.deepEqual(all.flatMap((s, i) => (late(s) ? [i] : [])), [17]); // Wednesday
  const time = (at: number) => new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", dateStyle: "short", timeStyle: "short" }).format(at * 1000).replace(/\s/g, " ");
  assert.equal(time(all[19]!.in.at), "12/18/26, 6:52 AM");
  assert.equal(time(contract.now()), "12/18/26, 12:46 PM");
  assert.deepEqual(open(all, contract.now()), ["no-lunch", "got-lunch", "out"]);

  await tx.check(writeCall((await readLog(contract)).length, { kind: "no-lunch", about: null }));
  await tx.confirm();
  assert.equal(owed(shifts(await readLog(contract))), 420); // 7 h
});

test("the refused stage fails its send, for the error state", async () => {
  const { contract, tx } = openStage(sample, "refused", 0);
  const before = await readLog(contract);
  await tx.check(writeCall(before.length, { kind: "no-lunch", about: null }));
  await tx.confirm();
  const s = tx.state.get();
  assert.ok(s.phase === "failed" && s.failure.code === "declined");
  assert.deepEqual(await readLog(contract), before);
});

test("nothing in the demo reads the clock or rolls dice", () => {
  for (const f of ["scenario.ts", "sample.ts"]) assert.doesNotMatch(readFileSync(new URL(f, import.meta.url), "utf8"), /Math\.random\(|Date\.now\(|new Date\(/);
  const [a, b] = [seeded(7), seeded(7)];
  for (let i = 0; i < 100; i++) { const x = a(); assert.equal(x, b()); assert.ok(x >= 0 && x < 1); }
});

test("the hash names a stage", () => {
  assert.deepEqual(["#demo", "#demo=refused", "#demo=nope", "#record=1"].map(stageFromHash), ["start", "refused", "start", null]);
  // the bare address: the sample in a plain browser, the person's own data in the Polkadot app
  assert.deepEqual([stageFor("", "browser"), stageFor("#", "browser"), stageFor("", "app")], ["start", "start", null]);
  assert.deepEqual([stageFor("#demo=refused", "app"), stageFor("#record=1", "browser")], ["refused", null]);
});
