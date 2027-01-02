// What a write needs before it starts. The sample never asks for an account, so this does.
import assert from "node:assert/strict";
import { test } from "node:test";
import { PretendClock } from "../chain/clock.ts";
import { ChainError } from "../chain/errors.ts";
import { localStore } from "../chain/host.ts";
import type { Contract } from "../chain/ports.ts";
import { World, type Draft } from "./world.ts";

const DRAFT: Draft = { name: "Red guitar", by: "Kim", note: "", place: "12 Alder Street", floor: 1n, hold: 2n, opensAt: 2_000_000_000, collectBy: 2_000_200_000 };
/** A world where the photo store knows the account only once the app has been asked for it, as in the app. */
function world(has: boolean) {
  const asked: string[] = [];
  const contract = { me: () => (has ? `0x${"1".repeat(40)}` : null) } as unknown as Contract;
  const w = new World({
    sample: false, reader: async () => contract, kv: localStore(null), clock: new PretendClock(), username: async () => null, random: (n) => new Uint8Array(n),
    signer: async () => { asked.push("account"); return contract; },
    files: { get: async () => null, put: async () => { if (!asked.includes("account")) throw new ChainError({ code: "no-account" }); asked.push("photo"); return `0x${"2".repeat(64)}`; } },
  });
  return { w, asked };
}
const POSTER = { by: "Kim", note: "", place: "12 Alder Street", color: "lime", picture: null, image: null } as const;

test("putting something up asks for the account before it stores the photo", async () => {
  const { w, asked } = world(true);
  assert.equal((await w.list(DRAFT, POSTER)).fn, "list");
  assert.deepEqual(asked, ["account", "photo"]);
});

test("without an account nothing is stored, and the reason is the account", async () => {
  const { w, asked } = world(false);
  await assert.rejects(w.list(DRAFT, POSTER), (e) => e instanceof ChainError && e.failure.code === "no-account");
  assert.deepEqual(asked, ["account"]);
});
