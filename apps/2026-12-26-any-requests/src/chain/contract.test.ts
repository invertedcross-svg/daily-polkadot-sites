import assert from "node:assert/strict";
import { test } from "node:test";
import { encodeAbiParameters, encodeErrorResult, encodeEventTopics, encodeFunctionData, hexToBytes } from "viem";
import { ABI, eventsOf, revertOf } from "./contract.ts";
import { submitFailure } from "./errors.ts";
import { addSongCall, backCall, closeCall, notPlayedCall, openCall, rules, settleCall, startCall, takeOffCall, withdrawCall } from "./requests.ts";
import type { Contract } from "./ports.ts";

const HERE = `0x${"ab".repeat(20)}` as const;
const WHO = `0x${"01".repeat(20)}` as const;

test("a revert carries the contract error's name", () => {
  assert.deepEqual(revertOf(encodeErrorResult({ abi: ABI, errorName: "NoCash" })).failure, { code: "reverted", name: "NoCash", args: [] });
  assert.deepEqual(revertOf("0x12345678").failure, { code: "reverted", name: "Unknown", args: [] });
});

test("finds this contract's events and skips everything else", () => {
  const topics = encodeEventTopics({ abi: ABI, eventName: "Backed", args: { id: 1n, pile: 0n, who: WHO } } as never) as `0x${string}`[];
  const data = hexToBytes(encodeAbiParameters([{ type: "uint64" }, { type: "uint64" }], [5n, 9n]));
  const emitted = (contract: string, d: unknown = data) => ({ type: "Revive", value: { type: "ContractEmitted", value: { contract, data: d, topics } } });
  const found = eventsOf([{ type: "System", value: { type: "ExtrinsicSuccess" } }, emitted(WHO), emitted(HERE, "junk"), emitted(HERE)], HERE);
  assert.equal(found.length, 1);
  assert.equal(found[0].name, "Backed");
  assert.equal(found[0].args.amount, 5n);
  assert.deepEqual(eventsOf(undefined), []);
});

test("the contract and the sample know the same calls and views, and every call encodes", () => {
  const known = (view: boolean) => ABI.flatMap((x) => (x.type === "function" && (x.stateMutability === "view") === view ? [x.name] : [])).sort();
  assert.deepEqual(Object.keys(rules.calls).sort(), known(false));
  for (const v of Object.keys(rules.views)) assert.ok(known(true).includes(v), v);
  const c = null as unknown as Contract;
  for (const call of [openCall("Nina", "x", 9, ["a", "b"]), addSongCall("a"), backCall(c, 1, 2, 3n, "Grace"), takeOffCall(1, 0), startCall(1, 0), closeCall(1), notPlayedCall(1, 0), settleCall(1, [0], [1, 2]), withdrawCall()]) {
    assert.match(encodeFunctionData({ abi: ABI, functionName: call.fn, args: call.args }), /^0x/);
  }
});

test("a refusal in the app is told apart from an error, and an error after broadcast is never called unsent", () => {
  assert.equal(submitFailure("User rejected the request", false).failure.code, "declined");
  assert.equal(submitFailure("Invalid: Payment", false).failure.code, "fees-short");
  assert.deepEqual([submitFailure("boom", false).sent, submitFailure("rejected", true).sent], ["no", "unknown"]);
});
