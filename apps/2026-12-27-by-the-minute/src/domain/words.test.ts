import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { clock, minutes, money, NB, price, readTimesIn, trouble, when } from "./words.ts";

test("money, minutes and times read as people say them", () => {
  assert.deepEqual([money(15_000_000n), money(400_000n), money(9_200_000n), money(1n)], ["$15", "$0.40", "$9.20", "$0.000001"]);
  assert.deepEqual([minutes(1), minutes(16)], ["1\u00a0minute", "16\u00a0minutes"]);
  assert.deepEqual([price({ rate: 1_000_000n, free: 2 }), price({ rate: 400_000n, free: 0 })], ["$1 a minute, first 2 free", "$0.40 a minute"]);
  readTimesIn("America/New_York");
  assert.deepEqual([clock(1_797_462_600), clock(1_797_462_600 - 6 * 3600), clock(1_797_462_600 + 6 * 3600)], ["6:10\u00a0pm", "12:10\u00a0pm", "12:10\u00a0am"]);
  readTimesIn(undefined);
});

test("every refusal of the contract has words of its own", () => {
  const sol = readFileSync(new URL("../../contracts/ByTheMinute.sol", import.meta.url), "utf8");
  const plain = trouble({ code: "reverted", name: "Nothing", args: [] });
  // These four can't be met from the page or the chat: nothing there offers the call that would meet them.
  const unmet = ["NoPage", "NoAsk", "NothingOwed", "TransferFailed"];
  for (const [, name] of sol.matchAll(/error (\w+)\(/g)) if (!unmet.includes(name!)) assert.notEqual(trouble({ code: "reverted", name: name!, args: [] }), plain, name);
  for (const s of [trouble({ code: "declined" }), trouble({ code: "timeout", during: "x" }), trouble({ code: "submit", detail: "" }, "unknown")]) assert.ok(s.split(" ").length <= 16, s);
});

test("today shows the time, and the days before it the day", () => {
  readTimesIn("America/New_York");
  const now = Date.UTC(2026, 11, 27, 23, 0) / 1000;
  assert.equal(when(now - 3600, now), `5:00${NB}pm`);
  assert.equal(when(now - 86_400, now), `Dec${NB}26`);
  readTimesIn(undefined);
});
