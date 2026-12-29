import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { readAll, readSeen } from "../chain/gives.ts";
import { people, turnOf, winners } from "../domain/give.ts";
import { GIVER, KEYS, LOAVES, OPENS, sample, stageFor, type Stage } from "./sample.ts";
import { openStage, seeded } from "./scenario.ts";

const open = (s: Stage) => openStage(sample, s, 0).contract;
const turn = async (s: Stage, id: number, before = false) => { const c = open(s), x = await readSeen(c, id), at = before ? x.before! : x; return turnOf(at.r, at.m, c.now()); };

test("every stage opens the same way twice", async () => {
  for (const s of Object.keys(OPENS) as Stage[]) {
    const [a, b] = [open(s), open(s)];
    assert.deepEqual(await readAll(a), await readAll(b));
    assert.equal(a.me(), b.me());
    assert.equal(a.clock, b.clock);
  }
});

test("the sample tells the story in PRODUCT.md", async () => {
  const c = open("open"), s = await readSeen(c, LOAVES);
  assert.equal(c.me(), GIVER);
  assert.deepEqual([people(s.before!.r), winners(s.before!.r), s.before!.r.collected, people(s.r), s.r.size[0]], [16, 12, 12, 9, 3]);
  assert.equal((await readSeen(open("counter"), LOAVES)).before!.r.collected, 5);
  assert.equal(people((await readSeen(open("due"), LOAVES)).r), 19);
  assert.equal(await turn("due", LOAVES), "draw");
  assert.equal(await turn("drawing", LOAVES), "drawing");
  assert.equal(await turn("in", LOAVES), "in");
  assert.equal((await readSeen(open("first"), LOAVES)).m.first, true);
  assert.equal(await turn("got", LOAVES, true), "got");
  assert.equal(await turn("missed", LOAVES, true), "missed");
  assert.equal(await turn("passed", LOAVES, true), "passed");
  assert.equal(await turn("code", KEYS), "got");
  assert.equal(await turn("left", KEYS), "leftover");
  assert.equal(await turn("gone", KEYS), "gone");
  assert.equal(await turn("off", LOAVES), "off");
});

test("an address opens its stage, and a real link never opens the sample", () => {
  assert.equal(stageFor("", "browser"), "start");
  assert.equal(stageFor("", "app"), null);
  assert.equal(stageFor("#demo=got", "app"), "got");
  assert.equal(stageFor("#demo=nonsense", "browser"), "start");
  assert.equal(stageFor("#one=4", "browser"), null);
});

test("the sample keeps no clock and no dice of its own", () => {
  for (const f of ["sample.ts", "scenario.ts"]) assert.ok(!/Date\.now\(|Math\.random\(|new Date\(\)/.test(readFileSync(new URL(f, import.meta.url), "utf8")));
  const [a, b] = [seeded(5), seeded(5)];
  assert.deepEqual([a(), a()], [b(), b()]);
});
