import assert from "node:assert/strict";
import { test } from "node:test";
import { ChainError } from "./errors.ts";
import type { Step } from "./ports.ts";
import { watch } from "./watch.ts";

const LIMITS = { sign: 40, land: 40, finalize: 40 };
const at = (type: "inBestBlock" | "finalized", number: number, ok = true) => ({ type, ok, block: { number }, events: [], dispatchError: ok ? undefined : { type: "Module" } });

function follow(events: object[], error?: string) {
  const steps: Step[] = [];
  let stopped = 0;
  const landed = watch(() => ({
    subscribe(o) {
      queueMicrotask(() => { for (const e of events) o.next(e as never); if (error) o.error(new Error(error)); });
      return { unsubscribe: () => { stopped++; } };
    },
  }), (s) => steps.push(s), () => [], LIMITS);
  return { landed, steps, stopped: () => stopped };
}
const failure = async (p: Promise<unknown>) => { const e = await p.then(() => null, (x: unknown) => x); assert.ok(e instanceof ChainError); return [e.failure.code, e.sent]; };

test("resolves in the first block, then says when it is final", async () => {
  const w = follow([{ type: "created" }, { type: "broadcasted" }, at("inBestBlock", 7), at("finalized", 8)]);
  const landed = await w.landed;
  assert.equal(landed.block, 7);
  assert.deepEqual(await landed.finalized, { ok: true, block: 8 });
  assert.deepEqual(w.steps, [{ at: "sending" }]);
  assert.equal(w.stopped(), 1);
});

test("a reorganization goes back to sending, and a block that never becomes final says so", async () => {
  const w = follow([{ type: "broadcasted" }, at("inBestBlock", 7), { type: "notInBestBlock" }]);
  const landed = await w.landed;
  assert.equal(w.steps.length, 2);
  assert.deepEqual(await landed.finalized, { ok: false, failure: { code: "unconfirmed" } });
});

test("each way of failing has its code, and what is known about the send", async () => {
  assert.deepEqual(await failure(follow([], "User cancelled").landed), ["declined", "no"]);
  assert.deepEqual(await failure(follow([{ type: "broadcasted" }, at("inBestBlock", 7, false)]).landed), ["dispatch", "yes"]);
  assert.deepEqual(await failure(follow([{ type: "broadcasted" }], "socket closed").landed), ["submit", "unknown"]);
  assert.deepEqual(await failure(follow([{ type: "broadcasted" }]).landed), ["unconfirmed", "unknown"]);
  assert.deepEqual(await failure(watch(() => { throw new Error("no signer"); }, () => undefined, () => [])), ["submit", "no"]);
});
