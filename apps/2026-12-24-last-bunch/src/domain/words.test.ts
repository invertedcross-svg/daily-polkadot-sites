import assert from "node:assert/strict";
import { test } from "node:test";
import { clock, countdown, date, step, trouble, usd, useZone, weekday } from "./words.ts";

test("money always shows its cents, and never rounds", () => {
  assert.deepEqual([8_000_000n, 6_500_000n, 1n, 1_234_500_000n].map(usd), ["$8.00", "$6.50", "$0.000001", "$1,234.50"]);
  assert.deepEqual([500_000n, 1_250_000n].map(step), ["50¢", "$1.25"]);
});

test("the sample keeps its market's time wherever it is opened", () => {
  useZone("America/Los_Angeles");
  assert.deepEqual([clock(1_797_714_000 + 27 * 60), weekday(1_797_714_000), date(1_797_714_000)], ["1:27\u00a0pm", "Saturday", "Dec 19"]);
  useZone(undefined);
  assert.deepEqual([22, 72, 0, -3].map(countdown), ["0:22", "1:12", "0:00", "0:00"]);
});

test("a send that may still land never says the money stayed put", () => {
  assert.match(trouble({ code: "submit", detail: "" }, "unknown"), /may still go through/);
  assert.match(trouble({ code: "declined" }), /never moved/);
});
