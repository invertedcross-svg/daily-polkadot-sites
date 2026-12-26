import assert from "node:assert/strict";
import { test } from "node:test";
import { ChainError } from "./errors.ts";
import { sendTracked, type TrackedSigning } from "./tracked.ts";

const CALL = { key: "k1", genesis: "0x01", callData: "0x02", product: "x.paseo" } as const;
/** A host that answers a send with `error` (null: taken), then reports each status in turn. */
const host = (error: object | null, statuses: object[] = []) => {
  const asked: unknown[] = [];
  const signing = {
    createAndSubmitTransaction: (r: unknown) => { asked.push(r); return { match: async (ok: () => void, err: (e: unknown) => void) => (error ? err(error) : ok()) }; },
    observeGroup: () => ({
      subscribe: (o: { next(x: unknown): void }) => {
        queueMicrotask(() => { for (const status of statuses) o.next({ transactions: [{ key: "other", status: { tag: "Failed", value: "Expired" } }, { key: "k1", status }] }); });
        return { unsubscribe: () => undefined };
      },
    }),
  } as unknown as TrackedSigning;
  return { signing, asked };
};
const failure = async (p: Promise<unknown>) => { const e = await p.then(() => null, (x: unknown) => x); assert.ok(e instanceof ChainError); return [e.failure.code, e.sent]; };

test("follows its own key to a final block", async () => {
  const h = host(null, [{ tag: "Pending" }, { tag: "InBestBlock", value: { blockHash: "0x", blockNumber: 5n } }, { tag: "Finalized", value: { blockNumber: 6n } }]);
  let sending = 0;
  const landed = await sendTracked(h.signing, CALL, () => { sending++; });
  assert.equal(landed?.block, 5);
  assert.equal(landed?.events, null);
  assert.deepEqual(await landed?.finalized, { ok: true, block: 6 });
  assert.equal(sending, 1);
});

test("a host without it has taken nothing, so the caller may sign the proven way", async () => {
  assert.equal(await sendTracked(host({ tag: "Unsupported" }).signing, CALL, () => undefined), null);
});

test("refusals and failures keep what is known about the send", async () => {
  const domain = (tag: string) => host({ tag: "Domain", value: { tag: "V1", value: { tag } } }).signing;
  const none = () => undefined;
  assert.deepEqual(await failure(sendTracked(domain("Rejected"), CALL, none)), ["declined", "no"]);
  assert.deepEqual(await failure(sendTracked(domain("AlreadySubmitted"), CALL, none)), ["already-sent", "unknown"]);
  assert.deepEqual(await failure(sendTracked(host({ tag: "HostFailure", value: { reason: "x" } }).signing, CALL, none)), ["submit", "unknown"]);
  assert.deepEqual(await failure(sendTracked(host(null, [{ tag: "Failed", value: "DispatchFailed" }]).signing, CALL, none)), ["dispatch", "yes"]);
  assert.deepEqual(await failure(sendTracked(host(null, [{ tag: "Failed", value: "Expired" }]).signing, CALL, none)), ["submit", "no"]);
});
