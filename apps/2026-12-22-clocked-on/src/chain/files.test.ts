import assert from "node:assert/strict";
import { test } from "node:test";
import { calculateCid } from "@parity/product-sdk-cloud-storage";
import { BulletinFiles, FakeFiles, isContentOf } from "./files.ts";

test("bytes that do not hash to their ID are refused", async () => {
  const bytes = new TextEncoder().encode("sealed record");
  const cid = (await calculateCid(bytes)).toString();
  assert.equal(await isContentOf(bytes, cid), true);
  assert.equal(await isContentOf(new TextEncoder().encode("sealed recorD"), cid), false);
  assert.equal(await isContentOf(bytes, "not an id"), false);
});

test("outside the app nothing is stored, and a file nobody has is null", async () => {
  await assert.rejects(new BulletinFiles(() => null).put(new Uint8Array(1)), { message: "no-account" });
  await assert.rejects(new BulletinFiles(() => ({})).get("bafk"), { message: "timeout" });
  const f = new FakeFiles();
  assert.deepEqual(await f.get(await f.put(new Uint8Array([1]))), new Uint8Array([1]));
  assert.equal(await f.get("gone"), null);
});
