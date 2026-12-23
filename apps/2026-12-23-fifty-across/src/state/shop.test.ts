// The product end to end on the fakes: open the rest, finish, sign, put one up, put one back.
import assert from "node:assert/strict";
import { test } from "node:test";
import { readFinishers, readListing } from "../chain/fifty.ts";
import { sample, PEOPLE, type Stage } from "../demo/sample.ts";
import { ICE_CREAM_VAN, SHORT_DAYS } from "../demo/puzzles.ts";
import { openStage } from "../demo/scenario.ts";
import { readFollowing } from "./library.ts";
import { createShop } from "./shop.ts";

async function shopAt(stage: Stage) {
  const set = await openStage(sample, stage, 0);
  const shop = createShop({ sample: true, reader: async () => set.contract, signer: async () => set.contract, files: set.files, kv: set.kv, username: async () => "Ruth Okafor", allowNews: async () => true });
  await shop.look();
  return { ...set, shop };
}
const settle = async (ok: () => boolean) => { for (let i = 0; i < 200 && !ok(); i++) await new Promise((r) => setTimeout(r, 5)); assert.ok(ok()); };

test("the free half plays, one payment opens the rest, and the letters stay", async () => {
  const { shop, contract } = await shopAt("top");
  await shop.bring(2);
  const before = shop.state.get().marks[2]!.letters.join("");
  assert.equal(shop.state.get().books[2]!.whole, null);
  const cash = (await contract.cash())!;
  await shop.checkBuy(2);
  assert.equal(shop.tx.state.get().phase, "review");
  assert.equal(await contract.cash(), cash); // nothing moves before the yes
  await shop.tx.confirm();
  await settle(() => shop.state.get().books[2]?.whole !== null);
  assert.deepEqual(shop.state.get().books[2]!.whole, SHORT_DAYS);
  assert.equal(shop.state.get().marks[2]!.letters.join(""), before);
  assert.equal(await contract.cash(), cash - 500_000n);
  shop.tx.reset();
  await shop.checkBuy(2); // never twice
  const s = shop.tx.state.get();
  assert.ok(s.phase === "failed" && s.failure.code === "reverted" && s.failure.name === "YoursAlready");
});

test("a payment that is turned down takes nothing and opens nothing", async () => {
  const { shop, contract } = await shopAt("refused");
  await shop.bring(2);
  const cash = await contract.cash();
  await shop.checkBuy(2);
  await shop.tx.confirm();
  const s = shop.tx.state.get();
  assert.ok(s.phase === "failed" && s.failure.code === "declined" && s.sent === "no");
  assert.equal(await contract.cash(), cash);
  assert.deepEqual([shop.state.get().opened.includes(2), shop.state.get().books[2]!.whole], [false, null]);
});

test("too little CASH is said before anything is asked", async () => {
  const { shop } = await shopAt("short");
  await shop.checkBuy(2);
  const s = shop.tx.state.get();
  assert.ok(s.phase === "failed" && s.failure.code === "cash-short" && s.failure.have === 200_000n);
});

test("only a finished grid can sign", async () => {
  const { shop, contract } = await shopAt("finished");
  await shop.bring(2);
  await shop.sign(2, "Ruth");
  await settle(() => shop.state.get().signed.includes(2));
  assert.equal((await readFinishers(contract, 2)).at(-1)!.name, "Ruth");
});

test("a puzzle put up can be found, played for half, and bought by someone else", async () => {
  const { shop, contract, files, kv } = await shopAt("put-up");
  await shop.putUp({ puzzle: ICE_CREAM_VAN, cut: 3, price: 250_000n, helper: { who: PEOPLE.dev, name: "Dev", share: 50_000n } });
  const done = shop.putting.get();
  assert.ok(done.at === "done");
  const l = await readListing(contract, done.id);
  assert.deepEqual([l.title, l.maker, l.price, l.helper, l.share], ["Ice Cream Van", PEOPLE.june, 250_000n, PEOPLE.dev, 50_000n]);
  await shop.bring(done.id);
  assert.deepEqual(shop.state.get().books[done.id]!.whole, ICE_CREAM_VAN);
  contract.as(PEOPLE.ruth);
  const other = createShop({ sample: true, reader: async () => contract, signer: async () => contract, files, kv: (await openStage(sample, "empty", 0)).kv, username: async () => null, allowNews: async () => false });
  await other.look();
  await other.bring(done.id);
  assert.deepEqual([other.state.get().books[done.id]!.file, other.state.get().books[done.id]!.whole], ["here", null]);
  void kv;
});

test("a file that ran out can be put back by someone who has it, and by its own fingerprint", async () => {
  const { shop, files } = await shopAt("file-gone");
  const l = shop.listing(2)!;
  assert.equal(await shop.fileThere(2), false);
  assert.equal(await shop.putBack(2), "back");
  assert.ok(await files.get(l.file));
});

test("a file that ran out, a dead link and no network are told apart", async () => {
  const gone = await shopAt("gone");
  await gone.shop.bring(2);
  assert.equal(gone.shop.state.get().books[2]!.file, "gone");
  const broken = await shopAt("broken");
  await broken.shop.bring(99);
  assert.deepEqual(broken.shop.state.get().missing, [99]);
  const off = await shopAt("offline");
  assert.equal(off.shop.state.get().net, "offline");
  await off.shop.bring(2); // the opened one is on the phone
  assert.deepEqual(off.shop.state.get().books[2]!.whole, SHORT_DAYS);
  await off.shop.bring(1);
  assert.equal(off.shop.state.get().books[1]!.file, "unreachable");
});

test("following a maker is kept where the chat reads it, once", async () => {
  const { shop, kv } = await shopAt("signed");
  await shop.followMaker(PEOPLE.dev);
  assert.equal(await shop.followMaker(PEOPLE.dev), true);
  assert.deepEqual(await readFollowing(kv), [PEOPLE.dev]);
  assert.deepEqual(shop.state.get().following, [PEOPLE.dev]);
});
