import assert from "node:assert/strict";
import { test } from "node:test";
import { shifts, type Kind } from "../domain/shifts.ts";
import { offerFor } from "./offer.ts";

const day = (n: number, ...kinds: Kind[]) => kinds.map((kind, i) => ({ kind, about: null, yes: null, at: n * 86_400 + i * 3600, index: n * 3 + i }));
const none = { chat: false, remind: null, kept: 0 };

test("one offer at a time, each at its moment", () => {
  const week = [0, 1, 2, 3, 4].flatMap((n) => day(n, "in", "no-lunch", "out"));
  const at = (lines: ReturnType<typeof day>, k = none) => offerFor(shifts(lines), lines.length, (lines.at(-1)?.at ?? 0) + 60, k);
  assert.equal(at([]), null);
  assert.equal(at(day(0, "in")), "keep");
  assert.equal(at(day(0, "in", "no-lunch")), "chat");
  assert.equal(at(day(0, "in", "got-lunch")), "keep");
  assert.equal(at(day(0, "in", "no-lunch"), { ...none, chat: true }), "keep");
  assert.equal(at(day(0, "in", "no-lunch", "out")), "keep");
  assert.equal(at(week), "remind");
  assert.equal(at(week, { ...none, remind: 765 }), "keep");
  assert.equal(at(week, { chat: true, remind: 765, kept: 15 }), null);
});
