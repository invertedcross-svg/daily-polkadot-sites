import assert from "node:assert/strict";
import { test } from "node:test";
import fc from "fast-check";
import { crc32, readFront, seal, unseal, zip } from "./parcel.ts";

const PNG = "data:image/png;base64,iVBORw0KGgo=";
const files = [{ name: "boats/tug.glb", bytes: Uint8Array.from([1, 2, 3, 4]) }, { name: "readme.txt", bytes: new TextEncoder().encode("Use them in anything.") }];

test("a parcel shows its front to anyone and its files only to the key", async () => {
  const { bytes, key } = await seal(PNG, files);
  assert.deepEqual(readFront(bytes), { picture: PNG, files: [{ name: "boats/tug.glb", size: 4 }, { name: "readme.txt", size: 21 }] });
  assert.deepEqual(await unseal(bytes, key), zip(files));
  assert.equal(await unseal(bytes, `0x${"11".repeat(32)}`), null);
});

test("no byte of a parcel can change without the seal breaking", async () => {
  const { bytes, key } = await seal(PNG, files);
  for (const at of [0, 5, 12, bytes.length - 40, bytes.length - 1]) { const bad = Uint8Array.from(bytes); bad[at]! ^= 1; assert.equal(await unseal(bad, key), null); }
});

test("property: junk is refused and never throws", () => {
  fc.assert(fc.property(fc.uint8Array({ maxLength: 200 }), (b) => { assert.equal(readFront(b), null); }));
  assert.equal(crc32(new TextEncoder().encode("123456789")), 0xcbf43926);
});
