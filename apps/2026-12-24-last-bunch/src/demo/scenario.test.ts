import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { readMine, readSale, yesCall } from "../chain/market.ts";
import { UNIT } from "../domain/cash.ts";
import { left, nextFall, priceNow, takings } from "../domain/sale.ts";
import { ONE, PEOPLE, REST, STAGES, sample, stageFor, stageFromHash } from "./sample.ts";
import { openStage, seeded } from "./scenario.ts";

test("every stage opens the same way twice", async () => {
  for (const stage of STAGES) {
    const [a, b] = [openStage(sample, stage, 0), openStage(sample, stage, 0)];
    assert.deepEqual(await readMine(a.contract), await readMine(b.contract));
    assert.equal(a.contract.clock, b.contract.clock);
    assert.equal(a.contract.me(), sample.stages[stage].as);
  }
});

const usd = (n: number) => BigInt(n * 100) * (UNIT / 100n);

test("the sample tells Wren's Saturday as PRODUCT.md does", async () => {
  const { contract: c } = openStage(sample, "start", 0);
  let s = await readSale(c, 1);
  assert.deepEqual([priceNow(s, c.now()), left(s), s.yeses.length, s.byHand], [usd(8), 5, 8, 1]);
  assert.deepEqual(nextFall(s, c.now()), { at: ONE + 27 * 60, price: usd(7.5) });
  c.run(yesCall(c, 1, usd(8), "Nora"));
  for (const r of REST) { c.clock = ONE + r.min * 60 + r.sec; c.as(r.by).run(r.call); }
  s = await readSale(c, 1);
  assert.deepEqual([left(s), s.lastPrice], [0, usd(6.5)]);
  const end = openStage(sample, "stall-end", 0).contract;
  const t = takings(await readSale(end, 1));
  assert.deepEqual([t.got + t.coming, t.coming], [usd(84.5), usd(6.5)]); // and $10.00 in coins makes $94.50
  assert.equal(await openStage(sample, "again", 0).contract.read("openedBy", [PEOPLE.wren, 0n, 5n]).then((x) => (x as unknown[]).length), 1);
});

test("the refused stage fails its send, for the error state", async () => {
  const { contract, tx } = openStage(sample, "refused", 0);
  await tx.check(yesCall(contract, 1, usd(8), "Nora"));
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
  assert.deepEqual(["#demo", "#demo=refused", "#demo=nope", "#stall=1"].map(stageFromHash), ["start", "refused", "start", null]);
  // the bare address: the sample in a plain browser, the person's own data in the Polkadot app
  assert.deepEqual([stageFor("", "browser"), stageFor("#", "browser"), stageFor("", "app")], ["start", "start", null]);
  assert.deepEqual([stageFor("#demo=refused", "app"), stageFor("#stall=1", "browser")], ["refused", null]);
});
