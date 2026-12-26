import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { classesOf, guestsOf, hereCall, packsBy, readTeacher } from "../chain/nineleft.ts";
import { formatCash } from "../domain/cash.ts";
import { door, nextClass, quote } from "../domain/pack.ts";
import { day, time } from "../domain/words.ts";
import { INES, PEOPLE, RAFE, sample, skipAhead, STAGES, stageFor, stageFromHash, teacherIn, ZONE } from "./sample.ts";
import { openStage, seeded } from "./scenario.ts";

const tonight = async (c: Parameters<typeof readTeacher>[0]) => nextClass(await classesOf(c, INES, c.now()), c.now())!;

test("every stage opens the same way twice", () => {
  for (const stage of STAGES) {
    const [a, b] = [openStage(sample, stage, 0), openStage(sample, stage, 0)];
    assert.deepEqual(a.contract.peek(), b.contract.peek());
    assert.equal(a.contract.clock, b.contract.clock);
    assert.equal(a.contract.me(), sample.stages[stage].as);
  }
});

test("the evening adds up the way PRODUCT.md tells it", async () => {
  const { contract: c } = openStage(sample, "start", 0);
  assert.equal(`${day(ZONE, c.now())} ${time(ZONE, c.now())}`, "Mon, Dec\u00a021 6:24\u00a0pm");
  const x = await tonight(c);
  assert.deepEqual((await guestsOf(c, x.id)).map((g) => g.name), ["Priya", "Tom", "Adaeze", "Lou", "Sofia", "Ken", "Bea"]);
  assert.deepEqual(sample.live!.start!.map(({ signal }) => signal.kind === "coming" && signal.lesson), [x.id]);
  c.run(hereCall(x.id)).as(PEOPLE.Jonah).run(hereCall(x.id));
  const t = await readTeacher(c, INES);
  assert.deepEqual([(await tonight(c)).came, formatCash((await tonight(c)).paid), formatCash(t.aside)], [9, "135", "1,065"]);
});

test("the story still works after two minutes on the page", async () => {
  const { contract: c } = openStage(sample, "start", 0);
  c.advance(120);
  const x = await tonight(c);
  assert.equal(door(x, await readTeacher(c, INES), c.now()), "open");
  c.run(hereCall(x.id));
  assert.equal((await packsBy(c, PEOPLE.Maren))[0]!.taken, 1);
  skipAhead(c, INES);
  const y = await tonight(c);
  assert.ok(y.id !== x.id && y.came > 0 && door(y, await readTeacher(c, INES), c.now()) === "open");
  assert.equal(c.me(), PEOPLE.Maren);
});

test("Rafe went quiet, so $60 comes back", async () => {
  const { contract: c } = openStage(sample, "quiet", 0), t = await readTeacher(c, RAFE);
  const p = (await packsBy(c, PEOPLE.Maren)).find((x) => x.teacher === RAFE)!;
  assert.deepEqual([quote(p, t, c.now()).full, formatCash(quote(p, t, c.now()).back)], [true, "60"]);
});

test("nothing in the demo reads the clock or rolls dice", () => {
  for (const f of ["scenario.ts", "sample.ts"]) assert.doesNotMatch(readFileSync(new URL(f, import.meta.url), "utf8"), /Math\.random\(|Date\.now\(|new Date\(/);
  const [a, b] = [seeded(7), seeded(7)];
  for (let i = 0; i < 100; i++) assert.equal(a(), b());
});

test("the hash names a stage", () => {
  assert.deepEqual(["#demo", "#demo=refused", "#demo=nope", "#with=1"].map(stageFromHash), ["start", "refused", "start", null]);
  assert.deepEqual([stageFor("", "browser"), stageFor("#", "browser"), stageFor("", "app")], ["start", "start", null]);
  assert.deepEqual([stageFor("#demo=refused", "app"), stageFor("#with=1", "browser")], ["refused", null]);
  assert.deepEqual([teacherIn("quiet"), teacherIn("empty"), teacherIn("start")], [RAFE, null, INES]);
});
