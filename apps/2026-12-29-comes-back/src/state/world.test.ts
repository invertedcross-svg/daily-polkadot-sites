// What a write needs before it starts. The sample never asks for an account, so this does.
import assert from "node:assert/strict";
import { test } from "node:test";
import { ChainError } from "../chain/errors.ts";
import { PEOPLE, TRAILER, openTrailer, sampleBook } from "../demo/sample.ts";
import { localStore } from "../chain/host.ts";
import type { Hex } from "../chain/ports.ts";
import { BOOK } from "./book.ts";
import { World, type Terms } from "./world.ts";

/** Dan's phone, where the photo store knows the account only once the app has been asked for it, as in the app. */
async function world(has: boolean) {
  const asked: string[] = [];
  const contract = openTrailer().as(PEOPLE.dan), kv = localStore(null);
  await kv.set(BOOK, sampleBook("dan"));
  const w = new World({
    sample: false, reader: async () => contract, kv, username: async () => null, random: (n) => `0x${"1".repeat(n * 2)}`,
    signer: async () => { asked.push("account"); if (!has) throw new ChainError({ code: "no-account" }); return contract; },
    live: { live: () => false, publish: async () => false, subscribe: () => () => undefined },
    files: { get: async () => null, put: async () => { if (!asked.includes("account")) throw new ChainError({ code: "photo", detail: "no account yet" }); asked.push("photo"); return `0x${"2".repeat(64)}` as Hex; } },
  });
  await w.look();
  return { w, asked, loan: w.find(TRAILER)!.loan };
}
const PHOTO = new Uint8Array([1, 2, 3]);
const TERMS: Terms = { thing: "the trailer", to: "Priya", amount: 150_000_000n, backAt: 1_900_000_000, judge: null };
const noAccount = (e: unknown) => e instanceof ChainError && e.failure.code === "no-account";

test("a claim asks for the account before it stores the photo", async () => {
  const { w, asked, loan } = await world(true);
  assert.match((await w.note(loan, "The ramp broke", PHOTO)) ?? "", /^0x2{64}$/);
  assert.deepEqual(asked, ["account", "photo"]);
});
test("so does a link with a photo of the thing", async () => {
  const { w, asked } = await world(true);
  await w.link(TERMS, "Dan", PHOTO);
  assert.deepEqual(asked.slice(0, 2), ["account", "photo"]);
});
test("without an account nothing is stored, and the reason is the account", async () => {
  const { w, asked, loan } = await world(false);
  await assert.rejects(w.note(loan, "The ramp broke", PHOTO), noAccount);
  await assert.rejects(w.link(TERMS, "Dan", PHOTO), noAccount);
  assert.ok(!asked.includes("photo"));
});
