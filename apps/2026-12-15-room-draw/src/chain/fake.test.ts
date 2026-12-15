// The demo's in-memory contract must follow the same rules as RoomDraw.sol, or the demo would
// teach people a flow that the real draw refuses.
import { test } from "node:test";
import assert from "node:assert/strict";
import { startDemo, DEMO_ME } from "../demo.ts";
import { deriveKeys, packName, packBid } from "../domain/codec.ts";
import { signInvite } from "./gate.ts";
import { keccak256 } from "./hash.ts";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

test("a copied invite signature can't be used by someone else", async () => {
  const demo = await startDemo("invite");
  const keys = await deriveKeys(demo.key);
  const theirs = await signInvite(keys.gatePrivateKey, await demo.chain.inviteHash(1, "0x00000000000000000000000000000000000000ee"));
  await assert.rejects(demo.chain.prepare({ fn: "join", id: 1, name: await packName(keys, DEMO_ME, "Alex"), ...theirs }), /invite/i);
  demo.stop();
});

test("a reveal that doesn't match the seal is refused", async () => {
  const demo = await startDemo("bid");
  demo.chain.latency = 1;
  const keys = await deriveKeys(demo.key);
  const ct = await packBid(keys, 1, 0, DEMO_ME, { values: [60000, 60000, 60000, 60000], cap: null });
  await demo.chain.send(await demo.chain.prepare({ fn: "seal", id: 1, commitment: keccak256(ct) }));
  await sleep(1700); // the last flatmate seals
  assert.equal((await demo.chain.getDraw(1))!.phase, "revealing");
  const other = await packBid(keys, 1, 0, DEMO_ME, { values: [90000, 50000, 50000, 50000], cap: null });
  await assert.rejects(demo.chain.prepare({ fn: "reveal", id: 1, bid: other }), /match/);
  await demo.chain.prepare({ fn: "reveal", id: 1, bid: ct });
  demo.stop();
});

test("the demo plays through to a settled draw once you sign", async () => {
  const demo = await startDemo("result");
  demo.chain.latency = 1;
  const d = (await demo.chain.getDraw(1))!;
  assert.equal(d.phase, "agreeing");
  assert.equal(d.agreedCount, 2);
  await demo.chain.send(await demo.chain.prepare({ fn: "agree", id: 1, resultHash: d.resultHash }));
  await sleep(1500);
  assert.equal((await demo.chain.getDraw(1))!.phase, "signed");
  demo.stop();
});
