// What a write needs before it starts. The sample never asks for an account, so this does.
import assert from "node:assert/strict";
import { test } from "node:test";
import { fakeProof } from "../chain/gives.ts";
import { ChainError } from "../chain/errors.ts";
import { localStore } from "../chain/host.ts";
import { GIVER, KEYS, sample } from "../demo/sample.ts";
import { openStage } from "../demo/scenario.ts";
import { World } from "./world.ts";

const noAccount = (e: unknown) => e instanceof ChainError && e.failure.code === "no-account";
/** A giver's phone, where nothing but the contract's reads works before the app has been asked for the account. */
function world(has: boolean) {
  const asked: string[] = [];
  const { contract } = openStage(sample, "codes", 0);
  contract.as(GIVER);
  const w = new World({
    sample: false, reader: async () => contract, kv: localStore(null), username: async () => null, random: (n) => new Uint8Array(n).fill(9), secret: async () => new Uint8Array(32).fill(7),
    signer: async () => { asked.push("account"); if (!has) throw new ChainError({ code: "no-account" }); return contract; },
    person: async () => { asked.push("person"); return asked.includes("account") ? { ok: true, proof: fakeProof(GIVER) } : { ok: false, why: "none" }; },
    files: { get: async () => null, put: async () => { asked.push("file"); return `0x${"2".repeat(64)}`; } },
  });
  return { w, asked };
}

test("sending codes asks for the account before it stores the file", async () => {
  const { w, asked } = world(true);
  await w.seal(KEYS, 1, ["A", "B"]);
  assert.deepEqual(asked, ["account", "file"]);
});
test("getting in line asks for the account before the proof of being a person", async () => {
  const { w, asked } = world(true);
  await w.join(KEYS, 1, { who: "person" } as never);
  assert.deepEqual(asked, ["account", "person"]);
});
test("without an account nothing is stored or proven, and the reason is the account", async () => {
  const { w, asked } = world(false);
  await assert.rejects(w.seal(KEYS, 1, ["A"]), noAccount);
  await assert.rejects(w.join(KEYS, 1, { who: "person" } as never), noAccount);
  assert.deepEqual(asked, ["account", "account"]);
});
