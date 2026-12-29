import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { fineCall, readLoan, readMine } from "../chain/deposits.ts";
import { UNIT } from "../domain/cash.ts";
import { stageOf } from "../domain/deposit.ts";
import { openShort, readInvite, readLend, sealShort, termsOf } from "../domain/link.ts";
import { DEALS, INVITE, PEOPLE, SHOWN, STAGES, TRAILER, WORDS, keyTo, linkTo, sample, stageFor, stageFromHash, type Deal, type Stage } from "./sample.ts";
import { openStage, seeded } from "./scenario.ts";

const open = (s: Stage) => openStage(sample, s, 0);

test("every stage opens the same way twice", async () => {
  for (const stage of STAGES) {
    const [a, b] = [open(stage), open(stage)];
    assert.deepEqual(await readMine(a.contract), await readMine(b.contract));
    assert.equal(a.contract.clock, b.contract.clock);
    assert.equal(a.contract.me(), sample.stages[stage].as);
  }
});

test("the sample tells the story in PRODUCT.md, to the cent", async () => {
  const at = async (s: Stage) => { const { contract } = open(s); const l = await readLoan(contract, TRAILER); return { l, stage: stageOf(l, contract.now()) }; };
  assert.deepEqual([(await at("held")).stage, (await at("due")).stage, (await at("asked")).stage, (await at("offered")).stage, (await at("settled")).stage], ["held", "due", "asked", "open", "done"]);
  assert.equal((await at("asked")).l.note, SHOWN);
  assert.equal(openShort(sealShort(WORDS, keyTo("trailer"))!, keyTo("trailer")), WORDS); // it would fit in the chat, too
  assert.equal((await at("settled")).l.paid, 25n * UNIT);
  const { contract } = open("settled");
  assert.equal(await contract.cash(), 875n * UNIT); // Priya: 900 less the 25 she agreed to
  assert.equal((await readMine(open("loans").contract)).length, 5);
  assert.equal((await readMine(open("empty").contract)).length, 0);
});

test("the sample's links are real links", () => {
  for (const d of Object.keys(DEALS) as Deal[]) { const r = readLend(linkTo(d)); assert.ok(r && r !== "bad" && termsOf(r.offer) === termsOf(DEALS[d])); }
  const i = readInvite(INVITE);
  assert.ok(i && i !== "bad" && i.lender === PEOPLE.dan);
});

test("the declined stage fails its send, for the error state", async () => {
  const { tx } = open("declined");
  await tx.check(fineCall(TRAILER));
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
  assert.deepEqual(["#demo", "#demo=held", "#demo=nope", "#lend=1"].map(stageFromHash), ["start", "held", "start", null]);
  // the bare address: the sample in a plain browser, the person's own data in the Polkadot app
  assert.deepEqual([stageFor("", "browser"), stageFor("#", "browser"), stageFor("", "app")], ["start", "start", null]);
  assert.deepEqual([stageFor("#demo=held", "app"), stageFor("#lend=1", "browser")], ["held", null]);
});
