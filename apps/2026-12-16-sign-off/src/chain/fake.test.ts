import { test } from "node:test";
import assert from "node:assert/strict";
import { invite } from "../domain/crypto.ts";
import { DAY } from "../domain/job.ts";
import { ChainError } from "./types.ts";
import { MemoryFiles } from "./fake.ts";
import { ANA, LINK, MARCO, CASH, world } from "../test/fixtures.ts";

test("the demo chain runs a whole job and keeps its history", async () => {
  const { chain, id, deliver, secretHex } = await world();
  chain.run(MARCO, { fn: "lock", id, invite: invite(LINK), note: "0x", value: CASH(600) });
  assert.equal(chain.balances.get(MARCO), CASH(1400));
  chain.advance(3 * DAY);
  chain.run(ANA, deliver);
  assert.equal(chain.balances.get(ANA), CASH(300));
  chain.run(MARCO, { fn: "signOff", id });
  chain.run(ANA, { fn: "collect", id, secret: secretHex });
  assert.equal(chain.balances.get(ANA), CASH(600));
  assert.equal(chain.held(), 0n);
  assert.deepEqual((await chain.trail(id)).map((s) => s.kind), [1, 2, 3, 6, 7]);
  assert.deepEqual(await chain.statsOf(ANA), { paidJobs: 1, refundedJobs: 0, paidTotal: CASH(600) });
  assert.deepEqual(await chain.jobsOf(MARCO), [id]);
});

test("prepare refuses what the contract would, in plain words, and changes nothing", async () => {
  const { chain, id } = await world();
  chain.as(MARCO);
  await assert.rejects(chain.prepare({ fn: "lock", id, invite: invite(new Uint8Array(16)), note: "0x", value: CASH(600) }), (e: unknown) => e instanceof ChainError && e.code === "BadInvite");
  await assert.rejects(chain.prepare({ fn: "lock", id, invite: invite(LINK), note: "0x", value: CASH(5000) }), (e: unknown) => e instanceof ChainError);
  const p = await chain.prepare({ fn: "lock", id, invite: invite(LINK), note: "0x", value: CASH(600) });
  assert.equal((await chain.getJob(id))!.phase, "open");
  const seen: string[] = [];
  await chain.send(p, (s) => seen.push(s));
  assert.deepEqual(seen, ["signing", "in-block", "done"]);
  assert.equal((await chain.getJob(id))!.phase, "locked");
});

test("memory files are content-addressed", async () => {
  const f = new MemoryFiles();
  const a = await f.put(new Uint8Array([1, 2, 3]));
  assert.equal(a, await f.put(new Uint8Array([1, 2, 3])));
  assert.deepEqual(await f.get(a), new Uint8Array([1, 2, 3]));
  await assert.rejects(f.get("bafkdemonope"));
});
