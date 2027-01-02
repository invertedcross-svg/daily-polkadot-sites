import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const CHECK = fileURLToPath(new URL("../check.mjs", import.meta.url));
function app(files) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "stage-"));
  const appDir = path.join(dir, "2026-12-22-fixture");
  for (const [name, text] of Object.entries({ "site.json": JSON.stringify({ name: "fixture-dec22.paseo", displayName: "Fixture" }), ...files })) {
    fs.mkdirSync(path.dirname(path.join(appDir, name)), { recursive: true });
    fs.writeFileSync(path.join(appDir, name), text);
  }
  return appDir;
}
const run = (appDir, stage) => spawnSync(process.execPath, [CHECK, appDir, stage], { encoding: "utf8" });

const design = (scores, hard, verdict) => `Notes.\n\nScores: ${scores}\nHard fails: ${hard}\nVerdict: ${verdict}\n(pass needs every score 4 or more and no hard fail)\n`;
const TEN = "idea 4, layout 5, typography 4, color 4, imagery 4, motion 4, consistency 5, economy 4, distinct 4, finish 4";
const SIX = "useful 4, better 4, chain 5, app 4, phone 4, return 4";

// The critique stage also needs the CI results (the four design reports), which these fixtures do
// not have, so the tests read the review lines of the output, not the exit code.
const reviewLine = (out, name) => out.split("\n").find((l) => l.includes(`${name} review`)) ?? "";

test("critique accepts two pass verdicts with every score 4 or more and no hard fail", () => {
  const r = run(app({ "reviews/design.md": design(TEN, "none", "pass"), "reviews/product.md": design(SIX, "none", "pass") }), "critique");
  assert.match(reviewLine(r.stdout, "design"), /^\s*ok\s+the design review says pass/);
  assert.match(reviewLine(r.stdout, "product"), /^\s*ok\s+the product review says pass/);
  assert.match(r.stdout, /FAIL\s+CI results are on this machine/);
});
test("critique reads bold, a /5 and a closing full stop the way a person would", () => {
  const messy = `**Scores:** ${TEN.replace("idea 4", "idea 4/5").replace("finish 4", "finish 4.")}\n**Hard fails:** none.\n**Verdict:** pass\n`;
  const r = run(app({ "reviews/design.md": messy, "reviews/product.md": design(SIX, "none", "pass") }), "critique");
  assert.match(reviewLine(r.stdout, "design"), /^\s*ok\s+the design review says pass/);
});
test("critique fails on a low score even when the verdict line says pass", () => {
  const r = run(app({ "reviews/design.md": design(TEN.replace("typography 4", "typography 3"), "none", "pass"), "reviews/product.md": design(SIX, "none", "pass") }), "critique");
  assert.match(reviewLine(r.stdout, "design"), /FAIL.*typography 3/);
});
test("critique fails on a hard fail, on missing scores, and on empty files however many there are", () => {
  const hard = run(app({ "reviews/design.md": design(TEN, "cream ground", "pass"), "reviews/product.md": design(SIX, "none", "pass") }), "critique");
  assert.match(reviewLine(hard.stdout, "design"), /FAIL.*cream ground/);
  const few = run(app({ "reviews/design.md": design("idea 5, layout 5", "none", "pass"), "reviews/product.md": design(SIX, "none", "pass") }), "critique");
  assert.match(reviewLine(few.stdout, "design"), /FAIL.*2 of 10 scores/);
  const empty = run(app({ "reviews/design.md": "", "reviews/design-2.md": "", "reviews/design-3.md": "", "reviews/product.md": "", "reviews/product-2.md": "", "reviews/product-3.md": "" }), "critique");
  assert.match(reviewLine(empty.stdout, "design"), /FAIL/);
  assert.match(reviewLine(empty.stdout, "product"), /FAIL/);
});
test("critique reads the newest round, and lets a third complete failed round through with a note", () => {
  const files = { "reviews/product.md": design(SIX, "none", "pass"), "reviews/design.md": design(TEN, "none", "rework"), "reviews/design-2.md": design(TEN, "none", "pass") };
  assert.match(reviewLine(run(app(files), "critique").stdout, "design"), /^\s*ok\s+the design review says pass: design-2\.md/);
  const three = { "reviews/product.md": design(SIX, "none", "pass"), "reviews/design.md": design(TEN, "none", "rework"), "reviews/design-2.md": design(TEN, "none", "rework"), "reviews/design-3.md": design(TEN.replace("finish 4", "finish 2"), "none", "rework") };
  const r = run(app(three), "critique");
  assert.match(r.stdout, /note\s+three design reviews without a pass.*finish 2/);
});
test("retro wants its four headings and at most 30 lines", () => {
  const good = "# Retro\n\n## Caught late\n- none\n\n## Rounds\n- first screen: 2\n\n## Deal\n- direction 1 taken\n\n## Time\n- 6 hours\n";
  assert.equal(run(app({ "RETRO.md": good }), "retro").status, 0);
  assert.equal(run(app({ "RETRO.md": good.replace("## Deal", "## Dealing") }), "retro").status, 1);
  assert.equal(run(app({ "RETRO.md": good + "- more\n".repeat(30) }), "retro").status, 1);
  const late = good.replace("- none", "- the first screen had no control above 600 px");
  assert.equal(run(app({ "RETRO.md": late }), "retro").status, 1, "a thing caught late needs a proposal");
  assert.equal(run(app({ "RETRO.md": good.replace("- none", "The critic found the first screen had no control.") }), "retro").status, 1, "caught late is a list");
});
test("an unknown stage name is a usage error", () => {
  assert.equal(run(app({}), "polish").status, 2);
});
test("build wants files stored through the app, and turns down an upload signed by the person", () => {
  const site = JSON.stringify({ name: "fixture-dec22.paseo", displayName: "Fixture", bar: { stack: ["bulletin"] } });
  const read = 'import { CloudStorageClient } from "@parity/product-sdk-cloud-storage"; const b = await c.fetchBytes(id);\n';
  const line = (files) => run(app({ "site.json": site, "src/chain/files.ts": files }), "build").stdout.split("\n").find((l) => l.includes("claimed stack area"));
  assert.match(line(`${read}await (await getPreimageManager()).submit(bytes);`), /found: bulletin/);
  assert.match(line(`${read}await client.store(bytes).send();`), /not found: bulletin/);
});
