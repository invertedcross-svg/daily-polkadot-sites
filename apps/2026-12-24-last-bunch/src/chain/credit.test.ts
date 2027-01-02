import assert from "node:assert/strict";
import { test } from "node:test";
import { ENOUGH, haveCredit } from "./credit.ts";

/** An account whose credit lands after `after` pauses, if the app gives any. */
function account(start: bigint | null, gives: boolean, after = 0) {
  const did: string[] = [];
  let pauses = 0;
  return { did, c: {
    balance: async () => (start === null || start >= ENOUGH ? start : gives && did.includes("ask") && pauses >= after ? ENOUGH : start),
    ask: async () => { did.push("ask"); return gives; },
    pause: async () => { pauses++; did.push("pause"); },
  } };
}

test("an account with credit asks for nothing, and so does one that can't be read", async () => {
  for (const start of [ENOUGH, null]) { const a = account(start, false); assert.equal(await haveCredit(a.c), true); assert.deepEqual(a.did, []); }
});
test("a new account asks once, then waits for the credit to land", async () => {
  const a = account(0n, true, 4);
  assert.equal(await haveCredit(a.c), true);
  assert.deepEqual(a.did, ["ask", "pause", "pause", "pause", "pause"]);
});
test("without credit from the app it gives up soon", async () => {
  const a = account(0n, false);
  assert.equal(await haveCredit(a.c), false);
  assert.equal(a.did.length, 4);
});
