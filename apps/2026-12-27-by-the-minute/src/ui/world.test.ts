// What a write needs before it starts. The sample is always signed in, and a new person never is.
import assert from "node:assert/strict";
import { test } from "node:test";
import { ChainError } from "../chain/errors.ts";
import { localStore } from "../chain/host.ts";
import type { Contract } from "../chain/ports.ts";
import type { App, AppState } from "../state/app.ts";
import { createStore } from "../state/store.ts";
import { createTx } from "../state/tx.ts";
import { World } from "./world.ts";

// The world looks again every few seconds, and when the page is shown. Neither matters here.
Object.assign(globalThis, { document: { hidden: false, addEventListener: () => undefined }, setInterval: () => 0 });

/** A page whose account comes only after the app was asked for it, or never. */
function page(has: boolean) {
  const did: string[] = [];
  const contract = {
    me: () => null, now: () => 0,
    prepare: async (call: { fn: string }) => { did.push(`check ${call.fn}`); return { call, takes: 0n, deposit: 0n, checked: true, token: null }; },
    send: async () => { did.push("send"); return { block: 1, events: [], finalized: Promise.resolve({ ok: true, block: 1 }) }; },
  } as unknown as Contract;
  const signer = async () => {
    did.push("account");
    await new Promise((r) => setTimeout(r, 20));
    if (!has) throw new ChainError({ code: "no-account" });
    return contract;
  };
  const app = {
    state: createStore<AppState>({ place: "app", account: { status: "none" }, theme: null }), kv: Promise.resolve(localStore(null)),
    reader: async () => contract, signer, retryAccount: async () => undefined, username: async () => { did.push("name"); return null; },
    tx: createTx(signer as never), live: { subscribe: () => () => undefined, publish: async () => true },
  } as unknown as App;
  return { w: new World(app, null), did };
}

test("the account comes before the call is made, and before anything is checked", async () => {
  const { w, did } = page(true);
  const sent = w.send("stop", () => { did.push("make"); return { fn: "stop", args: [1n] }; });
  assert.equal(w.state.get().doing?.say, "Say yes in the app");
  assert.equal(await sent, true);
  assert.deepEqual(did.filter((x) => x !== "account"), ["make", "check stop", "send"]);
  assert.equal(did[0], "account");
});

test("without an account nothing is made or checked, and the words say what to do", async () => {
  const { w, did } = page(false);
  assert.equal(await w.send("stop", () => { did.push("make"); return { fn: "stop", args: [1n] }; }), false);
  assert.deepEqual(did, ["account"]);
  assert.match(w.state.get().failed?.text ?? "", /say yes when it asks/);
});

test("the name is asked for once, and a no is kept", async () => {
  const { w, did } = page(true);
  assert.deepEqual([await w.appName(), await w.appName()], ["", ""]);
  assert.deepEqual(did, ["name"]);
});
