import assert from "node:assert/strict";
import { test } from "node:test";
import { encodeAbiParameters, encodeErrorResult, encodeEventTopics, hexToBytes } from "viem";
import { ABI, eventsOf, revertOf } from "./contract.ts";
import { submitFailure } from "./errors.ts";
import * as calls from "./bestoffer.ts";

const HERE = `0x${"ab".repeat(20)}` as const;
const WHO = `0x${"01".repeat(20)}` as const;

test("a revert carries the contract error's name", () => {
  assert.deepEqual(revertOf(encodeErrorResult({ abi: ABI, errorName: "NoCash" })).failure, { code: "reverted", name: "NoCash", args: [] });
  assert.deepEqual(revertOf("0x12345678").failure, { code: "reverted", name: "Unknown", args: [] });
});

test("finds this contract's events and skips everything else", () => {
  const topics = encodeEventTopics({ abi: ABI, eventName: "Opened", args: { id: 7n, who: WHO } } as never) as `0x${string}`[];
  const data = hexToBytes(encodeAbiParameters([{ type: "uint256" }], [5n]));
  const emitted = (contract: string, d: unknown = data) => ({ type: "Revive", value: { type: "ContractEmitted", value: { contract, data: d, topics } } });
  const found = eventsOf([{ type: "System", value: { type: "ExtrinsicSuccess" } }, emitted(WHO), emitted(HERE, "junk"), emitted(HERE)], HERE);
  assert.equal(found.length, 1);
  assert.equal(found[0].name, "Opened");
  assert.equal(found[0].args.amount, 5n);
  assert.deepEqual(eventsOf(undefined), []);
});

test("every call exists in the ABI, with the right number of arguments", () => {
  const H = `0x${"0".repeat(64)}` as const;
  const all = [calls.listCall({ name: "a", poster: H, floor: 1n, hold: 2n, opensAt: 3, collectBy: 4 }), calls.offerCall(1, H, "0x", 1n, true), calls.openCall(1, []), ...[calls.takeBackCall, calls.callOffCall, calls.settleCall, calls.payBackCall, calls.gotItCall, calls.noShowCall, calls.objectCall, calls.finishCall].map((f) => f(1))];
  for (const c of all) assert.equal(ABI.find((x) => x.type === "function" && x.name === c.fn && x.inputs.length === c.args.length)?.type, "function", c.fn);
});

test("a refusal in the app is told apart from an error, and an error after broadcast is never called unsent", () => {
  assert.equal(submitFailure("User rejected the request", false).failure.code, "declined");
  assert.equal(submitFailure("Invalid: Payment", false).failure.code, "fees-short");
  assert.deepEqual([submitFailure("boom", false).sent, submitFailure("rejected", true).sent], ["no", "unknown"]);
});
