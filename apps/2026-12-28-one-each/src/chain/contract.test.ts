import assert from "node:assert/strict";
import { test } from "node:test";
import { encodeAbiParameters, encodeErrorResult, encodeEventTopics, hexToBytes } from "viem";
import { ABI, eventsOf, revertOf } from "./contract.ts";
import { submitFailure } from "./errors.ts";
import { againCall, collectCall, drawCall, giveCall, joinCall, moreCall, passCall, postCall, rules, sealCall, stopCall } from "./gives.ts";

const HERE = `0x${"ab".repeat(20)}` as const;
const WHO = `0x${"01".repeat(20)}` as const;

test("a revert carries the contract error's name", () => {
  assert.deepEqual(revertOf(encodeErrorResult({ abi: ABI, errorName: "NoneLeft" })).failure, { code: "reverted", name: "NoneLeft", args: [] });
  assert.deepEqual(revertOf("0x12345678").failure, { code: "reverted", name: "Unknown", args: [] });
});

test("finds this contract's events and skips everything else", () => {
  const topics = encodeEventTopics({ abi: ABI, eventName: "Collected", args: { id: 3n, account: WHO } } as never) as `0x${string}`[];
  const data = hexToBytes(encodeAbiParameters([{ type: "uint256" }, { type: "uint32" }], [2n, 7]));
  const emitted = (contract: string, d: unknown = data) => ({ type: "Revive", value: { type: "ContractEmitted", value: { contract, data: d, topics } } });
  const found = eventsOf([{ type: "System", value: { type: "ExtrinsicSuccess" } }, emitted(WHO), emitted(HERE, "junk"), emitted(HERE)], HERE);
  assert.equal(found.length, 1);
  assert.equal(found[0].name, "Collected");
  assert.equal(Number(found[0].args.rank), 7);
  assert.deepEqual(eventsOf(undefined), []);
});

test("every call exists in the ABI with as many arguments, and in the fake", () => {
  const o = { from: "", what: "loaves", place: "", count: 1, who: "person", closesAt: 9, every: 0, shape: 0, color: 0 } as const;
  for (const c of [giveCall(o), joinCall(1, 1, "0x"), sealCall(1, 1), drawCall(1, 1), collectCall(1, 1), passCall(1, 1), moreCall(1, 1, 1), againCall(1, 1, 9), stopCall(1), postCall(1, 1, "0x")]) {
    const f = ABI.find((x) => x.type === "function" && x.name === c.fn);
    assert.ok(f && f.type === "function" && f.inputs.length === c.args.length, c.fn);
    assert.ok(c.fn in rules.calls);
  }
  for (const v of Object.keys(rules.views)) assert.ok(ABI.some((x) => x.type === "function" && x.name === v), v);
});

test("a refusal in the app is told apart from an error, and an error after broadcast is never called unsent", () => {
  assert.equal(submitFailure("User rejected the request", false).failure.code, "declined");
  assert.equal(submitFailure("Invalid: Payment", false).failure.code, "fees-short");
  assert.deepEqual([submitFailure("boom", false).sent, submitFailure("rejected", true).sent], ["no", "unknown"]);
});
