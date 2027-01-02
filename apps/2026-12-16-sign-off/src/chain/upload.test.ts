import assert from "node:assert/strict";
import { test } from "node:test";
import { getPieces, putPieces, store, type Uploads } from "./upload.ts";

test("a big delivery goes up in pieces and comes back whole; a small one is one file", async () => {
  const shelf = new Map<string, Uint8Array>();
  const put = async (b: Uint8Array) => { const id = `f${shelf.size}`; shelf.set(id, b.slice()); return id; };
  const get = async (id: string) => shelf.get(id)!;
  for (const [n, files] of [[1, 1], [64, 1], [65, 3], [640, 11], [641, 12]] as const) {
    shelf.clear();
    const bytes = Uint8Array.from({ length: n }, (_, i) => (i * 31) % 256);
    assert.deepEqual(await getPieces(await putPieces(bytes, put, 64), get), bytes);
    assert.equal(shelf.size, files);
  }
});

function app(answers: (string | null | Error)[]) {
  const log: string[] = [];
  const u: Uploads = {
    upload: async () => { log.push("upload"); const a = answers.shift(); if (a instanceof Error) throw a; return a ?? null; },
    ask: async () => { log.push("ask"); return true; },
    pause: async () => undefined,
  };
  return { u, log };
}
test("a missing allowance is asked for once, then the file goes again", async () => {
  const { u, log } = app([new Error("Payment"), "0xAB"]);
  assert.equal(await store(new Uint8Array(1), u), "0xab");
  assert.deepEqual(log, ["upload", "ask", "upload"]);
});
test("when the app keeps refusing, its reason is shown", async () => {
  const { u } = app(Array.from({ length: 4 }, () => new Error("no room")));
  await assert.rejects(store(new Uint8Array(1), u), /no room/);
  await assert.rejects(store(new Uint8Array(1), app([null]).u), /didn't answer/);
});
