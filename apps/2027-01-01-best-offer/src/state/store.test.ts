import assert from "node:assert/strict";
import { test } from "node:test";
import { begin, confirmedAs, createStore, refresh, rollBack, shown } from "./store.ts";

test("listeners hear changes until they leave", () => {
  const s = createStore({ a: 1, b: 2 });
  const heard: number[] = [];
  const stop = s.subscribe((x) => heard.push(x.a));
  s.set({ a: 3 });
  s.set((x) => x); // no change, no call
  stop();
  s.set({ a: 4 });
  assert.deepEqual(heard, [3]);
  assert.deepEqual(s.get(), { a: 4, b: 2 });
});

test("a pending write shows, rolls back when it fails, and never counts twice when it lands", () => {
  const add = (n: number) => (s: number) => s + n;
  let o = begin(begin(confirmedAs(10), "a", add(1)), "b", add(5));
  o = begin(o, "a", add(1));
  assert.equal(shown(o), 16);
  assert.equal(shown(rollBack(o, "b")), 11);
  assert.equal(shown(refresh(o, 11, ["a"])), 16);
  assert.equal(shown(refresh(o, 10)), 16);
});
