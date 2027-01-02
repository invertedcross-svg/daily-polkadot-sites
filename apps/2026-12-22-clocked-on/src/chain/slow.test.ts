// The app asks the person before it hands the account over, and people take their time.
import assert from "node:assert/strict";
import { test } from "node:test";
import { createFakeHost } from "@parity/product-sdk-host/testing";
import { connect } from "./host.ts";

test("an account that comes after the page gave up waiting is still the one that signs", async () => {
  const host = createFakeHost({ publicKey: new Uint8Array(32).fill(7) });
  const { account } = host.client, first = account.getAccount.bind(account);
  // The question stays on the screen for nine seconds, one longer than connect() waits.
  account.getAccount = ((ask: never) => first(ask).map(async (got) => { await new Promise((r) => setTimeout(r, 9000)); return got; })) as typeof account.getAccount;
  try {
    const session = await connect();
    assert.equal(session?.signing(), null);
    assert.match((await session?.account())?.h160 ?? "", /^0x[0-9a-f]{40}$/);
  } finally { host.dispose(); }
});
