import assert from "node:assert/strict";
import { test } from "node:test";
import { ChainError } from "./errors.ts";
import { store, type Uploads } from "./files.ts";

const bytes = new Uint8Array([1, 2, 3]);
function app(answers: (string | null | Error)[]) {
  const log: string[] = [];
  const u: Uploads = {
    upload: async () => { log.push("upload"); const a = answers.shift(); if (a instanceof Error) throw a; return a ?? null; },
    ask: async () => { log.push("ask"); return true; },
    pause: async () => undefined,
  };
  return { u, log };
}
const code = (c: string) => (e: unknown) => e instanceof ChainError && e.failure.code === c;

test("a photo goes up through the app, with nothing asked first", async () => {
  const { u, log } = app(["0xAB"]);
  assert.equal(await store(bytes, u), "0xab");
  assert.deepEqual(log, ["upload"]);
});
test("a missing allowance is asked for once, then the photo goes again", async () => {
  const { u, log } = app([new Error("no allowance"), new Error("Payment"), "0xab"]);
  assert.equal(await store(bytes, u), "0xab");
  assert.deepEqual(log, ["upload", "ask", "upload", "upload"]);
});
test("a no stays a no, and silence is not sent twice", async () => {
  const no = app([new Error("User rejected")]);
  await assert.rejects(store(bytes, no.u), code("not-allowed"));
  const quiet = app([null, "0xab"]);
  await assert.rejects(store(bytes, quiet.u), code("photo"));
  assert.deepEqual([no.log, quiet.log], [["upload"], ["upload"]]);
});
test("the app's reason survives the last try, and never reads as a fee", async () => {
  const { u } = app(Array.from({ length: 4 }, () => new Error("Invalid: Payment")));
  await assert.rejects(store(bytes, u), (e) => e instanceof ChainError && e.failure.code === "photo" && e.failure.detail === "Invalid: Payment");
});
