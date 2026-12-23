import assert from "node:assert/strict";
import { test } from "node:test";
import { encodeAbiParameters, encodeErrorResult, encodeEventTopics, encodeFunctionData, hexToBytes } from "viem";
import { ABI, eventsOf, revertOf } from "./contract.ts";
import { submitFailure } from "./errors.ts";
import { buyCall, publishCall, shelveCall, signCall } from "./fifty.ts";

const HERE = `0x${"ab".repeat(20)}` as const;
const WHO = `0x${"01".repeat(20)}` as const;

test("a revert carries the contract error's name", () => {
  assert.deepEqual(revertOf(encodeErrorResult({ abi: ABI, errorName: "NoCash" })).failure, { code: "reverted", name: "NoCash", args: [] });
  assert.deepEqual(revertOf("0x12345678").failure, { code: "reverted", name: "Unknown", args: [] });
});

test("finds this contract's events and skips everything else", () => {
  const topics = encodeEventTopics({ abi: ABI, eventName: "Opened", args: { id: 7n, who: WHO } } as never) as `0x${string}`[];
  const data = hexToBytes(encodeAbiParameters([{ type: "uint64" }], [500_000n]));
  const emitted = (contract: string, d: unknown = data) => ({ type: "Revive", value: { type: "ContractEmitted", value: { contract, data: d, topics } } });
  const found = eventsOf([{ type: "System", value: { type: "ExtrinsicSuccess" } }, emitted(WHO), emitted(HERE, "junk"), emitted(HERE)], HERE);
  assert.equal(found.length, 1);
  assert.equal(found[0].name, "Opened");
  assert.deepEqual([found[0].args.id, found[0].args.price], [7n, 500_000n]);
  assert.deepEqual(eventsOf(undefined), []);
});

test("every call encodes against the deployed contract's ABI", () => {
  const h32 = `0x${"01".repeat(32)}` as const;
  const calls = [
    publishCall({ title: "Short Days", by: "Dev Malhotra", file: h32, lockKey: h32, grid: WHO, price: 500_000n, helper: null, share: 0n }),
    buyCall(async () => { throw new Error("not read here"); }, { id: 1, price: 500_000n }), signCall(1, "Ruth", 0, { v: 27, r: h32, s: h32 }), shelveCall(1, true),
  ];
  for (const c of calls) assert.match(encodeFunctionData({ abi: ABI, functionName: c.fn, args: c.args }), /^0x[0-9a-f]{8}/);
});

test("a refusal in the app is told apart from an error, and an error after broadcast is never called unsent", () => {
  assert.equal(submitFailure("User rejected the request", false).failure.code, "declined");
  assert.equal(submitFailure("Invalid: Payment", false).failure.code, "fees-short");
  assert.deepEqual([submitFailure("boom", false).sent, submitFailure("rejected", true).sent], ["no", "unknown"]);
});
