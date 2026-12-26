import assert from "node:assert/strict";
import { test } from "node:test";
import { encodeAbiParameters, encodeErrorResult, encodeEventTopics, hexToBytes } from "viem";
import { ABI, eventsOf, revertOf } from "./contract.ts";
import { submitFailure } from "./errors.ts";
import { byHandCall, callOffCall, collectCall, nobodyCall, openCall, rules, settleCall, withdrawCall, yesCall } from "./market.ts";
import { FakeContract } from "./fake.ts";

const HERE = `0x${"ab".repeat(20)}` as const;
const WHO = `0x${"01".repeat(20)}` as const;

test("a revert carries the contract error's name", () => {
  assert.deepEqual(revertOf(encodeErrorResult({ abi: ABI, errorName: "NoCash" })).failure, { code: "reverted", name: "NoCash", args: [] });
  assert.deepEqual(revertOf("0x12345678").failure, { code: "reverted", name: "Unknown", args: [] });
});

test("finds this contract's events and skips everything else", () => {
  const topics = encodeEventTopics({ abi: ABI, eventName: "NobodyThere", args: { id: 3n, who: WHO } } as never) as `0x${string}`[];
  const data = hexToBytes(encodeAbiParameters([{ type: "uint64" }], [5n]));
  const emitted = (contract: string, d: unknown = data) => ({ type: "Revive", value: { type: "ContractEmitted", value: { contract, data: d, topics } } });
  const found = eventsOf([{ type: "System", value: { type: "ExtrinsicSuccess" } }, emitted(WHO), emitted(HERE, "junk"), emitted(HERE)], HERE);
  assert.equal(found.length, 1);
  assert.equal(found[0].name, "NobodyThere");
  assert.equal(found[0].args.back, 5n);
  assert.deepEqual(eventsOf(undefined), []);
});

test("every call and view of the fake exists in the ABI, with as many arguments", () => {
  const inputs = new Map(ABI.flatMap((x) => (x.type === "function" ? [[x.name, x.inputs.length] as const] : [])));
  const terms = { stall: "a", place: "c", what: "b", count: 1, from: 2n, floor: 1n, step: 1n, every: 60, closesAt: 9, collectBy: 9 };
  for (const c of [openCall(terms), yesCall(new FakeContract(rules, 0), 1, 2n, "A"), byHandCall(1), callOffCall(1), collectCall(1), nobodyCall(1), settleCall(1), withdrawCall()]) assert.equal(inputs.get(c.fn), c.args.length, c.fn);
  for (const fn of [...Object.keys(rules.calls), ...Object.keys(rules.views)]) assert.ok(inputs.has(fn), fn);
});

test("a refusal in the app is told apart from an error, and an error after broadcast is never called unsent", () => {
  assert.equal(submitFailure("User rejected the request", false).failure.code, "declined");
  assert.equal(submitFailure("Invalid: Payment", false).failure.code, "fees-short");
  assert.deepEqual([submitFailure("boom", false).sent, submitFailure("rejected", true).sent], ["no", "unknown"]);
});
