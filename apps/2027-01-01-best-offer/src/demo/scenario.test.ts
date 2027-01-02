import assert from "node:assert/strict";
import { test } from "node:test";
import { bestOf } from "../domain/lot.ts";
import { PretendClock } from "../chain/clock.ts";
import { ChainError } from "../chain/errors.ts";
import { localStore } from "../chain/host.ts";
import { World } from "../state/world.ts";
import { ARMCHAIR, GUITAR, PEOPLE, STAGES, SampleFiles, sample, stageFor, type Stage } from "./sample.ts";
import { openStage } from "./scenario.ts";

const phone = (stage: Stage) => {
  const { contract, tx } = openStage(sample, stage, 0), clock = new PretendClock();
  let n = 1;
  const w = new World({ sample: true, reader: async () => contract, signer: async () => contract, kv: localStore(null), files: new SampleFiles(), clock, username: async () => null, random: (k) => new Uint8Array(k).fill(n++) });
  return { contract, tx, clock, w };
};
const full = (w: World) => { const f = w.state.get().full; assert.ok(f && f !== "gone"); return f; };

test("every stage plays", () => { for (const s of STAGES) openStage(sample, s, 0); });
test("on Saturday there are eight shut offers and no numbers anywhere", async () => {
  const { w } = phone("start");
  await w.show(GUITAR);
  const f = full(w);
  assert.equal(f.offers.length, 8);
  assert.ok(f.offers.every((o) => o.amount === 0n && !o.open));
  assert.equal(w.state.get().seen, null);
});
test("at the second they all open, on any phone, and Tomas has the best one", async () => {
  const { w } = phone("open");
  await w.show(GUITAR);
  const seen = w.state.get().seen!;
  assert.deepEqual(seen.map((s) => [s.name, Number(s.amount! / 1_000_000n)]), [["Ida", 180], ["Leo", 240], ["Ines", 285], ["Tomas", 310], ["Mei", 205], ["Kit", 160], ["Ana", 265], ["Sam", 225], ["Kim", 255]]);
  assert.equal(bestOf(seen.map((s) => ({ open: true, amount: s.amount!, at: s.at }))), 4);
});
test("one call then pays everyone: Tomas the rest, the others all of it", async () => {
  const { w, contract } = phone("open");
  await w.show(GUITAR);
  contract.run(w.settling(full(w), w.state.get().seen!));
  await w.look();
  const { lot } = full(w);
  assert.equal(lot.state, "sold");
  assert.equal(lot.buyer, PEOPLE.tomas);
  assert.equal(await contract.as(PEOPLE.tomas).cash(), 1_340_000_000n);
  assert.equal(await contract.as(PEOPLE.ines).cash(), 1_800_000_000n);
});
test("an offer made in the sample opens with the others", async () => {
  const { w, contract } = phone("start");
  await w.show(GUITAR);
  contract.run(await w.seal(full(w), 333_000_000n, "Ro"));
  await w.sealed(GUITAR);
  assert.equal(w.state.get().mine!.amount, 333_000_000n);
  contract.advance(2 * 86400);
  await w.look();
  assert.equal(w.state.get().seen!.at(-1)!.name, "Ro");
  assert.equal(w.state.get().seen!.at(-1)!.amount, 333_000_000n);
});
test("without the clock a phone still shows nobody else's number", async () => {
  const { w, clock } = phone("noclock");
  clock.works = false;
  await w.show(GUITAR);
  assert.equal(w.state.get().seen, null);
});
test("when nobody comes for the armchair, a tenth of the sum is Jun's", async () => {
  const { w, contract } = phone("over");
  await w.show(ARMCHAIR);
  const before = (await contract.as(PEOPLE.jun).cash())!;
  contract.run({ fn: "finish", args: [BigInt(ARMCHAIR)] });
  assert.equal((await contract.cash())! - before, 20_000_000n);
});
test("a refused yes moves nothing", async () => {
  const { w, contract } = phone("refused");
  await w.show(GUITAR);
  const call = await w.seal(full(w), 200_000_000n, "");
  await assert.rejects(contract.send(await contract.prepare(call)), (e) => e instanceof ChainError && e.failure.code === "declined");
  assert.equal(await contract.cash(), 2_000_000_000n);
});
test("the bare address is the sample in a browser and real data in the app", () => {
  assert.equal(stageFor("", "browser"), "start");
  assert.equal(stageFor("", "app"), null);
  assert.equal(stageFor("#lot=3", "browser"), null);
  assert.equal(stageFor("#demo=open", "app"), "open");
});
