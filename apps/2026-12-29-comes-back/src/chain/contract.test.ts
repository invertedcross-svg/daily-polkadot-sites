import assert from "node:assert/strict";
import { test } from "node:test";
import { encodeAbiParameters, encodeErrorResult, encodeEventTopics, hexToBytes } from "viem";
import { ABI, eventsOf, revertOf } from "./contract.ts";
import { submitFailure } from "./errors.ts";
import { acceptCall, answerCall, backCall, claimCall, decideCall, fineCall, lockCall, rules } from "./deposits.ts";

const HERE = `0x${"ab".repeat(20)}` as const;
const WHO = `0x${"01".repeat(20)}` as const;

test("a revert carries the contract error's name", () => {
  assert.deepEqual(revertOf(encodeErrorResult({ abi: ABI, errorName: "NoCash" })).failure, { code: "reverted", name: "NoCash", args: [] });
  assert.deepEqual(revertOf("0x12345678").failure, { code: "reverted", name: "Unknown", args: [] });
});

test("finds this contract's events and skips everything else", () => {
  const topics = encodeEventTopics({ abi: ABI, eventName: "Withdrawn", args: { who: WHO } } as never) as `0x${string}`[];
  const data = hexToBytes(encodeAbiParameters([{ type: "uint256" }], [5n]));
  const emitted = (contract: string, d: unknown = data) => ({ type: "Revive", value: { type: "ContractEmitted", value: { contract, data: d, topics } } });
  const found = eventsOf([{ type: "System", value: { type: "ExtrinsicSuccess" } }, emitted(WHO), emitted(HERE, "junk"), emitted(HERE)], HERE);
  assert.equal(found.length, 1);
  assert.equal(found[0].name, "Withdrawn");
  assert.equal(found[0].args.amount, 5n);
  assert.deepEqual(eventsOf(undefined), []);
});

test("every call exists in the ABI with as many arguments, and in the fake", () => {
  const terms = { lender: WHO, decider: WHO, amount: 1n, backAt: 1, terms: "0x" };
  for (const c of [lockCall(terms), fineCall(1), claimCall(1, 1n, "0x"), answerCall(1, 1n), acceptCall(1, 1n), decideCall(1, 1n), backCall(1)]) {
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
