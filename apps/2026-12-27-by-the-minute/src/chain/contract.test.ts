import assert from "node:assert/strict";
import { test } from "node:test";
import { encodeErrorResult, encodeEventTopics, encodeFunctionData } from "viem";
import type { Contract } from "./ports.ts";
import { ABI, eventsOf, revertOf } from "./contract.ts";
import { submitFailure } from "./errors.ts";
import * as minute from "./minute.ts";

const HERE = `0x${"ab".repeat(20)}` as const;
const WHO = `0x${"01".repeat(20)}` as const;

test("a revert carries the contract error's name", () => {
  assert.deepEqual(revertOf(encodeErrorResult({ abi: ABI, errorName: "NoCash" })).failure, { code: "reverted", name: "NoCash", args: [] });
  assert.deepEqual(revertOf("0x12345678").failure, { code: "reverted", name: "Unknown", args: [] });
});

test("finds this contract's events and skips everything else", () => {
  const topics = encodeEventTopics({ abi: ABI, eventName: "Ready", args: { id: 5n, who: WHO } } as never) as `0x${string}`[];
  const data = "0x";
  const emitted = (contract: string, d: unknown = data) => ({ type: "Revive", value: { type: "ContractEmitted", value: { contract, data: d, topics } } });
  const found = eventsOf([{ type: "System", value: { type: "ExtrinsicSuccess" } }, emitted(WHO), emitted(HERE, 7), emitted(HERE)], HERE);
  assert.equal(found.length, 1);
  assert.equal(found[0].name, "Ready");
  assert.equal(found[0].args.id, 5n);
  assert.deepEqual(eventsOf(undefined), []);
});

test("every call the page and the chat make fits the contract", () => {
  const c = {} as Contract;
  const terms = { name: "Lina Duarte", about: "Portuguese", rate: 1_000_000n, free: 2, every: 10, walkIn: false }, key = `0x${"01".repeat(32)}`;
  const calls = [
    minute.openPageCall(terms, "Lina", key), minute.setPageCall(1, terms), minute.setOpenCall(1, false), minute.addPersonCall(1, { who: WHO, name: "Ana", key }), minute.removePersonCall(1, WHO),
    minute.setKeyCall(1, key), minute.askCall(c, 1, 1, 15_000_000n, "0x01"), minute.readyCall(1), minute.startCall(1), minute.keepOnCall(c, 1), minute.keepOnCall(c, 1, 5n), minute.stopCall(1), minute.stopForCall(1, 0n), minute.withdrawCall(),
  ];
  for (const x of calls) assert.match(encodeFunctionData({ abi: ABI, functionName: x.fn, args: x.args as unknown[] }), /^0x[0-9a-f]{8}/, x.fn);
});

test("a refusal in the app is told apart from an error, and an error after broadcast is never called unsent", () => {
  assert.equal(submitFailure("User rejected the request", false).failure.code, "declined");
  assert.equal(submitFailure("Invalid: Payment", false).failure.code, "fees-short");
  assert.deepEqual([submitFailure("boom", false).sent, submitFailure("rejected", true).sent], ["no", "unknown"]);
});
