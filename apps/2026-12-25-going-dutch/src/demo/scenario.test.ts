import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { joinCall, readKey, readPeople, readPost, readShelf, readStanding } from "../chain/dutch.ts";
import { readFront, unseal } from "../domain/parcel.ts";
import { back, isFree, next, now } from "../domain/split.ts";
import { BOATS, MARKET, openIn, PEOPLE, sample, SampleFiles, STAGES, stageFor, stageFromHash, WALLS } from "./sample.ts";
import { openStage, seeded } from "./scenario.ts";

test("every stage opens the same way twice", () => {
  for (const stage of STAGES) {
    const [a, b] = [openStage(sample, stage, 0), openStage(sample, stage, 0)];
    assert.deepEqual(a.contract.peek(), b.contract.peek());
    assert.equal(a.contract.clock, b.contract.clock);
    assert.equal(a.contract.me(), sample.stages[stage].as);
    const id = openIn(stage);
    if (id !== null) assert.equal(!!a.contract.peek().posts[id - 1], stage !== "lost");
  }
});

test("the story is the one in PRODUCT.md", async () => {
  const { contract } = openStage(sample, "start", 0), boats = await readPost(contract, BOATS), market = await readPost(contract, MARKET), walls = await readPost(contract, WALLS);
  assert.deepEqual([boats.count, next(boats), now(boats)], [14, 2_800_000n, 3_000_000n]);
  assert.deepEqual([market.count, market.first], [9, 20]);
  assert.ok(isFree(walls) && walls.count === 24);
  assert.equal(await readKey(contract, BOATS, PEOPLE.Noor), null);
  assert.ok(await readKey(contract, WALLS, PEOPLE.Noor));
  contract.run(joinCall(boats, "Noor"));
  const lena = await readStanding(contract, BOATS, PEOPLE.Lena), after = await readPost(contract, BOATS);
  assert.equal(back(after, lena), 200_000n);
  assert.equal(lena.back, 200_000n);
  assert.equal((await readPeople(contract, BOATS))[0]!.name, "Noor");
  const later = openStage(sample, "later", 0).contract, s = await readStanding(later, BOATS, PEOPLE.Noor);
  assert.equal(s.back, 466_666n);
  assert.equal((await readShelf(later))[0]!.id, MARKET);
});

test("each sample set is a real parcel, and its key opens it", async () => {
  const { contract } = openStage(sample, "start", 0), files = new SampleFiles(contract);
  for (const p of contract.peek().posts) {
    const slug = p.title.toLowerCase().replace(/ /g, "-"), bytes = new Uint8Array(readFileSync(new URL(`../../public/sets/${slug}.parcel`, import.meta.url)));
    assert.equal(`0x${createHash("sha256").update(bytes).digest("hex")}`, p.file);
    assert.deepEqual(readFront(bytes)!.files, files.front(p.file)!.front.files);
    const zip = await unseal(bytes, p.key);
    assert.deepEqual([...zip!.subarray(0, 4)], [0x50, 0x4b, 3, 4]);
  }
});

test("the refused stage fails its send, for the error state", async () => {
  const { contract, tx } = openStage(sample, "refused", 0);
  await tx.check(joinCall(await readPost(contract, BOATS), "Noor"));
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
  assert.deepEqual(["#demo", "#demo=refused", "#demo=nope", "#set=1"].map(stageFromHash), ["start", "refused", "start", null]);
  // the bare address: the sample in a plain browser, the person's own data in the Polkadot app
  assert.deepEqual([stageFor("", "browser"), stageFor("#", "browser"), stageFor("", "app")], ["start", "start", null]);
  assert.deepEqual([stageFor("#demo=refused", "app"), stageFor("#set=1", "browser")], ["refused", null]);
});

test("whoever joins keeps the files up two more weeks, and nobody else has to", async () => {
  const DAY = 86_400, { contract } = openStage(sample, "start", 0), files = new SampleFiles(contract), p = await readPost(contract, BOATS), left = async () => ((await files.until(p.file))!.at - contract.clock) / DAY;
  assert.ok((await left()) > 11 && (await left()) < 13);
  contract.run(joinCall(p, "Noor"));
  assert.equal(await left(), 14);
  for (const x of contract.peek().posts) assert.ok((await files.until(x.file))!.at > contract.clock, x.title);
  const later = openStage(sample, "going", 0).contract, days = ((await new SampleFiles(later).until(p.file))!.at - later.clock) / DAY;
  assert.ok(days > 1 && days < 3);
});
