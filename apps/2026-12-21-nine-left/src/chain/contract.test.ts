import assert from "node:assert/strict";
import { test } from "node:test";
import { encodeErrorResult, encodeEventTopics } from "viem";
import { ABI, eventsOf, revertOf } from "./contract.ts";
import { submitFailure } from "./errors.ts";
import { UNIT } from "../domain/cash.ts";
import { addCall, awayCall, callOffCall, hereCall, startCall, stopCall, takeBackCall, termsCall, walkInCall } from "./nineleft.ts";

const HERE = `0x${"ab".repeat(20)}` as const;
const WHO = `0x${"01".repeat(20)}` as const;

test("a revert carries the contract error's name", () => {
  assert.deepEqual(revertOf(encodeErrorResult({ abi: ABI, errorName: "NoCash" })).failure, { code: "reverted", name: "NoCash", args: [] });
  assert.deepEqual(revertOf("0x12345678").failure, { code: "reverted", name: "Unknown", args: [] });
});

test("finds this contract's events and skips everything else", () => {
  const topics = encodeEventTopics({ abi: ABI, eventName: "Stopped", args: { teacher: 5 } } as never) as `0x${string}`[];
  const data = new Uint8Array();
  const emitted = (contract: string, d: unknown = data) => ({ type: "Revive", value: { type: "ContractEmitted", value: { contract, data: d, topics } } });
  const found = eventsOf([{ type: "System", value: { type: "ExtrinsicSuccess" } }, emitted(WHO), emitted(HERE, 7), emitted(HERE)], HERE);
  assert.equal(found.length, 1);
  assert.equal(found[0]!.name, "Stopped");
  assert.equal(found[0]!.args.teacher, 5);
  assert.deepEqual(eventsOf(undefined), []);
});

test("the product's calls exist in the ABI", () => {
  const names = ABI.flatMap((x) => (x.type === "function" ? [x.name] : []));
  const terms = { count: 10, mats: 12, price: 150n * UNIT, single: 20n * UNIT };
  for (const c of [startCall({ name: "a", what: "b", place: "c", zone: "UTC" }, terms), termsCall(terms), addCall([1], 60), callOffCall(1), awayCall(1, 2), stopCall(), hereCall(1), walkInCall(1, "a", 1n), takeBackCall(1)]) assert.ok(names.includes(c.fn));
});

test("a refusal in the app is told apart from an error, and an error after broadcast is never called unsent", () => {
  assert.equal(submitFailure("User rejected the request", false).failure.code, "declined");
  assert.equal(submitFailure("Invalid: Payment", false).failure.code, "fees-short");
  assert.deepEqual([submitFailure("boom", false).sent, submitFailure("rejected", true).sent], ["no", "unknown"]);
});
