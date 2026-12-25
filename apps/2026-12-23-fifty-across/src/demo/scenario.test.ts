import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { readFinishers, readListing, readNewest, readShelf } from "../chain/fifty.ts";
import { PEOPLE, STAGES, sample, stageFor, stageFromHash, SUNDAY } from "./sample.ts";
import { openStage } from "./scenario.ts";

test("every stage opens the same way twice", async () => {
  for (const stage of STAGES) {
    const [a, b] = [await openStage(sample, stage, 0), await openStage(sample, stage, 0)];
    assert.equal(a.contract.clock, b.contract.clock);
    assert.equal(a.contract.me(), sample.stages[stage].as);
    if (a.contract.works) assert.deepEqual(await readNewest(a.contract), await readNewest(b.contract));
  }
});

test("the numbers are the story's", async () => {
  const start = await openStage(sample, "start", 0);
  assert.equal(start.contract.clock, SUNDAY);
  const signed = await openStage(sample, "signed", 0), list = await readFinishers(signed.contract, 2), last = list.at(-1)!;
  assert.deepEqual([list.length, last.name, (last.finished - last.opened) / 60], [24, "Ruth Okafor", 24]);
  const cold = (await readFinishers(signed.contract, 1))[0]!;
  assert.deepEqual([cold.name, (cold.finished - cold.opened) / 60], ["Ruth Okafor", 9]);
  const l = await readListing((await openStage(sample, "desk", 0)).contract, 2), sold = BigInt(l.sold);
  assert.deepEqual([l.title, l.sold, sold * (l.price - l.share), sold * l.share], ["Short Days", 41, 18_450_000n, 2_050_000n]);
  const wed = (await readNewest((await openStage(sample, "shelf", 0)).contract))[0]!;
  assert.deepEqual([wed.title, wed.maker], ["Ice Cream Van", PEOPLE.june]);
  assert.deepEqual(await readShelf(start.contract, PEOPLE.ruth), { opened: [1], made: [] });
});

test("nothing in the sample reads the clock or rolls dice", () => {
  for (const f of ["scenario.ts", "sample.ts"]) assert.doesNotMatch(readFileSync(new URL(f, import.meta.url), "utf8"), /Math\.random\(|Date\.now\(|new Date\(|getRandomValues/);
});

test("the hash names a stage", () => {
  assert.deepEqual(["#demo", "#demo=refused", "#demo=nope", "#p=1"].map(stageFromHash), ["start", "refused", "start", null]);
  // the bare address: the sample in a plain browser, the person's own data in the Polkadot app
  assert.deepEqual([stageFor("", "browser"), stageFor("#", "browser"), stageFor("", "app")], ["start", "start", null]);
  assert.deepEqual([stageFor("#demo=refused", "app"), stageFor("#p=1", "browser")], ["refused", null]);
});
