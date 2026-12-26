import assert from "node:assert/strict";
import { test } from "node:test";
import { encodeErrorResult, encodeEventTopics } from "viem";
import { ABI, eventsOf, revertOf } from "./contract.ts";
import { closeCall, collectCall, doubtCall, joinCall, postCall } from "./dutch.ts";
import { submitFailure } from "./errors.ts";
import type { Post } from "../domain/split.ts";

const HERE = `0x${"ab".repeat(20)}` as const;
const WHO = `0x${"01".repeat(20)}` as const;
const KEY = `0x${"07".repeat(32)}` as const;

test("a revert carries the contract error's name", () => {
  assert.deepEqual(revertOf(encodeErrorResult({ abi: ABI, errorName: "NoCash" })).failure, { code: "reverted", name: "NoCash", args: [] });
  assert.deepEqual(revertOf("0x12345678").failure, { code: "reverted", name: "Unknown", args: [] });
});

test("finds this contract's events and skips everything else", () => {
  const topics = encodeEventTopics({ abi: ABI, eventName: "Freed", args: { id: 5 } } as never) as `0x${string}`[];
  const data = new Uint8Array();
  const emitted = (contract: string, d: unknown = data) => ({ type: "Revive", value: { type: "ContractEmitted", value: { contract, data: d, topics } } });
  const found = eventsOf([{ type: "System", value: { type: "ExtrinsicSuccess" } }, emitted(WHO), emitted(HERE, 7), emitted(HERE)], HERE);
  assert.equal(found.length, 1);
  assert.equal(found[0]!.name, "Freed");
  assert.equal(found[0]!.args.id, 5);
  assert.deepEqual(eventsOf(undefined), []);
});

test("the product's calls exist in the ABI", () => {
  const names = ABI.flatMap((x) => (x.type === "function" ? [x.name] : []));
  const p = { id: 1, ask: 3_000_000n, first: 14, count: 14 } as Post;
  for (const c of [postCall({ title: "a", by: "b", what: "c", bill: "d", ask: 1_000_000n, first: 1, file: KEY, key: KEY }), joinCall(p, "Noor"), collectCall([1]), doubtCall(1, true), closeCall(1)]) assert.ok(names.includes(c.fn));
  assert.equal(joinCall(p, "Noor").takes, 2_800_000n);
});

test("a refusal in the app is told apart from an error, and an error after broadcast is never called unsent", () => {
  assert.equal(submitFailure("User rejected the request", false).failure.code, "declined");
  assert.equal(submitFailure("Invalid: Payment", false).failure.code, "fees-short");
  assert.deepEqual([submitFailure("boom", false).sent, submitFailure("rejected", true).sent], ["no", "unknown"]);
});
