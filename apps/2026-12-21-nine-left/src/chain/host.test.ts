// The host adapter against the SDK's own fake host. The fake has no chat, permissions or theme.
import assert from "node:assert/strict";
import { test } from "node:test";
import { createFakeHost } from "@parity/product-sdk-host/testing";
import { connect, followTheme, insideHost, localStore, notify, openStore, roomLink, secretFor, timeout } from "./host.ts";

test("timeout settles once with a value or the fallback, and never rejects", async () => {
  assert.equal(await timeout(Promise.resolve(1), 20, 0), 1);
  assert.equal(await timeout(Promise.reject(new Error("no")), 20, 0), 0);
  assert.equal(await timeout(new Promise<number>(() => undefined), 5, 0), 0);
});

test("a store in memory keeps values, tells watchers, and reads junk as nothing", async () => {
  const kv = localStore(null);
  const seen: unknown[] = [];
  const stop = kv.watch("a", (v) => seen.push(v));
  await kv.set("a", { n: 5n });
  stop();
  await kv.set("a", 2);
  assert.deepEqual(seen, [null, { n: "5" }]);
  assert.equal(await kv.get("a"), 2);
  const full = { getItem: () => "{", setItem: () => { throw new Error("full"); } } as unknown as Storage;
  const small = localStore(full);
  assert.equal(await small.get("b"), null);
  await small.set("b", 1);
  assert.equal(await small.get("b"), 1);
});

test("a secret stays the same once it exists", async () => {
  const kv = localStore(null);
  const first = await secretFor(kv, "seal");
  assert.equal(first.length, 32);
  assert.deepEqual(await secretFor(kv, "seal"), first);
});

test("the room link is hex of the app's own id for the room", () => {
  assert.equal(Buffer.from(roomLink("a.paseo", "r1").split("chatId=")[1], "hex").toString(), "ChatExtension:ProductBot_a.paseo:r1");
});

test("inside a host: shared storage, live changes, the account; missing features answer quietly", async () => {
  const host = createFakeHost({ publicKey: new Uint8Array(32).fill(7) });
  try {
    assert.equal(await insideHost(), true);
    const page = await openStore(true);
    const worker = await openStore(true);
    assert.equal(page.where, "app");
    const seen: unknown[] = [];
    const stop = page.watch<string>("note", (v) => seen.push(v));
    await new Promise((r) => setTimeout(r, 30));
    await worker.set("note", "caf\u00e9");
    await new Promise((r) => setTimeout(r, 30));
    stop();
    assert.deepEqual(seen, [null, "caf\u00e9"]);

    const session = await connect();
    assert.match(session?.signing()?.h160 ?? "", /^0x[0-9a-f]{40}$/);
    assert.equal(await followTheme(() => undefined), false);
    assert.equal(await notify("x"), null);
  } finally { host.dispose(); }
});
