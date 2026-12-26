import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { backCall, readHeld, readTonight } from "../chain/requests.ts";
import { UNIT } from "../domain/cash.ts";
import { inLine, placeWith } from "../domain/night.ts";
import { NIGHT, PEOPLE, SONGS, STAGES, sample, skipAhead, song, stageFor, stageFromHash, T_2300 } from "./sample.ts";
import { openStage, seeded } from "./scenario.ts";

const open = (stage: (typeof STAGES)[number]) => openStage(sample, stage, 0);
const cash = async (stage: (typeof STAGES)[number]) => (await open(stage).contract.cash())! / UNIT;

test("every stage opens the same way twice", async () => {
  for (const stage of STAGES) {
    const [a, b] = [open(stage), open(stage)];
    assert.deepEqual(a.contract.peek(), b.contract.peek());
    assert.equal(a.contract.clock, b.contract.clock);
    assert.equal(a.contract.me(), sample.stages[stage].as);
  }
  assert.equal(SONGS.length, 40);
  assert.equal(new Set(SONGS).size, 40);
});

test("9:41 as PRODUCT.md tells it, and $3 puts At Last second", async () => {
  const { contract } = open("start");
  const n = await readTonight(contract, NIGHT);
  const line = inLine(n.stops);
  assert.deepEqual(line.map((s) => [n.songs[s.song], s.total / UNIT]), [["Moon River", 14n], ["Dancing Queen", 8n], ["Piano Man", 7n], ["At Last", 6n]]);
  assert.deepEqual(placeWith(line, song("At Last"), 3n * UNIT), { place: 1, total: 9n * UNIT });
});

test("the end as PRODUCT.md tells it: Nina has $31 and Ted has his $7", async () => {
  assert.equal(await cash("nina-paid"), 40n + 31n);
  assert.equal(await cash("ted-closed"), 33n);
  assert.equal(await cash("ted-back"), 40n);
});

test("she starts At Last about ten minutes later, and the story holds after waiting", async () => {
  const { contract } = open("playing");
  const n = await readTonight(contract, NIGHT);
  const s = n.stops.find((x) => x.song === song("At Last"))!;
  assert.equal(s.state, "started");
  assert.equal(Math.round((s.startedAt - (T_2300 - 79 * 60)) / 60), 11);
  contract.advance(120);
  assert.ok(contract.now() < s.startedAt + 600);
});

test("the story goes on from whatever the person did", async () => {
  for (const [title, dollars] of [["Piano Man", 1], ["Dancing Queen", 40], ["Feeling Good", 1], [null, 0]] as const) {
    const { contract } = open("start");
    if (title) contract.run(backCall(contract, NIGHT, song(title), BigInt(dollars) * UNIT, "Grace"));
    assert.equal(skipAhead(contract, PEOPLE.grace), true);
    if (title) assert.ok((await readTonight(contract, NIGHT)).stops.some((s) => s.song === song(title) && s.state === "started"));
    while (skipAhead(contract, PEOPLE.grace)) { /* to 11 */ }
    assert.equal(contract.me(), PEOPLE.grace);
    assert.ok(contract.now() >= T_2300);
    assert.ok((await readHeld(contract, NIGHT, PEOPLE.grace)).length === (title ? 1 : 0));
  }
});

test("the refused stage fails its send, for the error state", async () => {
  const { contract, tx } = open("refused");
  await tx.check(backCall(contract, NIGHT, 1, UNIT, "Grace"));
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
  assert.deepEqual(["#demo", "#demo=refused", "#demo=nope", "#night=1"].map(stageFromHash), ["start", "refused", "start", null]);
  // the bare address: the sample in a plain browser, the person's own data in the Polkadot app
  assert.deepEqual([stageFor("", "browser"), stageFor("#", "browser"), stageFor("", "app")], ["start", "start", null]);
  assert.deepEqual([stageFor("#demo=refused", "app"), stageFor("#night=1", "browser")], ["refused", null]);
});
