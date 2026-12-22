import assert from "node:assert/strict";
import { test } from "node:test";
import { encodeAbiParameters, encodeErrorResult, encodeEventTopics, encodeFunctionData, hexToBytes } from "viem";
import { ABI, eventsOf, revertOf } from "./contract.ts";
import { submitFailure } from "./errors.ts";
import { SECRET } from "../demo/sample.ts";
import { writeCall } from "./log.ts";

const HERE = `0x${"ab".repeat(20)}` as const;
const WHO = `0x${"01".repeat(20)}` as const;

test("a revert carries the contract error's name", () => {
  assert.deepEqual(revertOf(encodeErrorResult({ abi: ABI, errorName: "NotNext", args: [3n] })).failure, { code: "reverted", name: "NotNext", args: [3n] });
  assert.deepEqual(revertOf("0x12345678").failure, { code: "reverted", name: "Unknown", args: [] });
});

test("finds this contract's events and skips everything else", () => {
  const topics = encodeEventTopics({ abi: ABI, eventName: "Written", args: { who: WHO, index: 5n } } as never) as `0x${string}`[];
  const data = hexToBytes(encodeAbiParameters([{ type: "uint64" }, { type: "bytes32" }], [1000n, `0x${"cd".repeat(32)}`]));
  const emitted = (contract: string, d: unknown = data) => ({ type: "Revive", value: { type: "ContractEmitted", value: { contract, data: d, topics } } });
  const found = eventsOf([{ type: "System", value: { type: "ExtrinsicSuccess" } }, emitted(WHO), emitted(HERE, "junk"), emitted(HERE)], HERE);
  assert.equal(found.length, 1);
  assert.equal(found[0].name, "Written");
  assert.deepEqual([found[0].args.index, found[0].args.at], [5n, 1000n]);
  assert.deepEqual(eventsOf(undefined), []);
});

test("the call and the views the page uses exist in the ABI, with these arguments", () => {
  const call = writeCall(0, { kind: "in", about: null, yes: null }, WHO, SECRET);
  assert.match(encodeFunctionData({ abi: ABI, functionName: call.fn, args: call.args }), /^0x/);
  assert.match(encodeFunctionData({ abi: ABI, functionName: "linesOf", args: [WHO, 0n, 60n] }), /^0x/);
});

test("a refusal in the app is told apart from an error, and an error after broadcast is never called unsent", () => {
  assert.equal(submitFailure("User rejected the request", false).failure.code, "declined");
  assert.equal(submitFailure("Invalid: Payment", false).failure.code, "fees-short");
  assert.deepEqual([submitFailure("boom", false).sent, submitFailure("rejected", true).sent], ["no", "unknown"]);
});
