// Some Android builds answer two questions at once with silence, so this page never asks two at once.
import assert from "node:assert/strict";
import { test } from "node:test";
import { inLine } from "./host.ts";

test("questions to the app go one after another, and one that fails holds nobody up", async () => {
  let open = 0, most = 0;
  const ask = (answer: string | Error) => inLine(async () => {
    most = Math.max(most, ++open);
    await new Promise((r) => setTimeout(r, 5));
    open--;
    if (answer instanceof Error) throw answer;
    return answer;
  });
  const all = await Promise.allSettled([ask("name"), ask(new Error("no")), ask("send")]);
  assert.deepEqual(all.map((x) => (x.status === "fulfilled" ? x.value : "failed")), ["name", "failed", "send"]);
  assert.equal(most, 1);
});
