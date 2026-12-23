import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { readFront } from "../domain/lock.ts";
import { ChainError } from "./errors.ts";
import { FakeFiles, hasDigest } from "./files.ts";

const DIR = new URL("../../public/puzzles/", import.meta.url);
/** The public dev account that put the product's own puzzles up. */
const HOUSE = "0x9621dde636de098b43efb0fa9b61facfe328f99d";

test("the puzzles that travel with the page are named by their fingerprint, and none gives its locked half away", async () => {
  const names = readdirSync(DIR);
  assert.ok(names.length > 0);
  for (const n of names) {
    const bytes = new Uint8Array(readFileSync(new URL(n, DIR))), digest = `0x${n.replace(".json", "")}` as const;
    assert.ok(await hasDigest(bytes, digest), n);
    assert.ok(readFront(bytes, HOUSE), n);
    bytes[5]! ^= 1;
    assert.equal(await hasDigest(bytes, digest), false);
  }
});

test("a file in memory comes back by its fingerprint, runs out, and can be put back", async () => {
  const f = new FakeFiles(), bytes = new TextEncoder().encode("a puzzle"), d = await f.put(bytes);
  assert.deepEqual(await f.get(d), bytes);
  f.drop(d);
  assert.equal(await f.get(d), null);
  assert.equal(await f.put(bytes), d);
  f.works = false;
  await assert.rejects(f.get(d), ChainError);
});
