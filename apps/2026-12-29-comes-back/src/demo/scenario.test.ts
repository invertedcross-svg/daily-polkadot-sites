import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { readJar, takeCall } from "../chain/example.ts";
import { STAGES, sample, stageFor, stageFromHash } from "./sample.ts";
import { openStage, seeded } from "./scenario.ts";

test("every stage opens the same way twice", async () => {
  for (const stage of STAGES) {
    const [a, b] = [openStage(sample, stage, 0), openStage(sample, stage, 0)];
    assert.deepEqual(await readJar(a.contract), await readJar(b.contract));
    assert.equal(a.contract.clock, b.contract.clock);
    assert.equal(a.contract.me(), sample.stages[stage].as);
  }
  assert.ok((await readJar(openStage(sample, "filled", 0).contract)).total > 0n);
});

test("the refused stage fails its send, for the error state", async () => {
  const { contract, tx } = openStage(sample, "refused", 0);
  contract.run({ fn: "put", args: [1n] });
  await tx.check(takeCall());
  await tx.confirm();
  const s = tx.state.get();
  assert.ok(s.phase === "failed" && s.failure.code === "declined");
});

test("nothing in the demo reads the clock or rolls dice", () => {
  for (const f of ["scenario.ts", "sample.ts"]) assert.doesNotMatch(readFileSync(new URL(f, import.meta.url), "utf8"), /Math\.random\(|Date\.now\(|new Date\(/);
  const [a, b] = [seeded(7), seeded(7)];
  for (let i = 0; i < 100; i++) { const x = a(); assert.equal(x, b()); assert.ok(x >= 0 && x < 1); }
});

test("the hash names a stage", () => {
  assert.deepEqual(["#demo", "#demo=refused", "#demo=nope", "#jar=1"].map(stageFromHash), ["start", "refused", "start", null]);
  // the bare address: the sample in a plain browser, the person's own data in the Polkadot app
  assert.deepEqual([stageFor("", "browser"), stageFor("#", "browser"), stageFor("", "app")], ["start", "start", null]);
  assert.deepEqual([stageFor("#demo=refused", "app"), stageFor("#jar=1", "browser")], ["refused", null]);
});
