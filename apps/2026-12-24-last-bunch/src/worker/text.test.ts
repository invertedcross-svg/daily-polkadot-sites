import assert from "node:assert/strict";
import { test } from "node:test";
import { Log } from "./log.ts";
import { listLine, pick, typedMessage, withOptions } from "./text.ts";

const OPTIONS = [{ id: "see", title: "See the jar" }, { id: "take", title: "Take out $2.50" }];

test("options are numbered, and a number or the words pick one", () => {
  assert.equal(withOptions("Hi", OPTIONS, "Reply:"), "Hi\n\nReply:\n1. See the jar\n2. Take out $2.50");
  assert.equal(withOptions("Hi", [], "Reply:"), "Hi");
  const id = (t: string) => pick(t, OPTIONS)?.id ?? null;
  assert.deepEqual(["1", " 2. ", "SEE THE JAR!", "take out", "3", "0", "", "see", "5.00", "\u2705"].map(id), ["see", "take", "see", "take", null, null, null, null, null, null]);
});

test("words in any script can be picked", () => {
  assert.equal(pick("\u0432\u0437\u044f\u0442\u044c", [{ id: "take", title: "\u0412\u0437\u044f\u0442\u044c" }])?.id, "take");
});

test("the chat list line is one clean line", () => {
  assert.equal(listLine("a\n\u202eb\u0000  c"), "a b c");
  assert.equal(listLine("x".repeat(200)).length, 100);
});

test("only typed text counts as a message", () => {
  const posted = { roomId: "r", peer: "p", payload: { tag: "MessagePosted", value: { tag: "Text", value: { text: "hi" } } } };
  assert.deepEqual(typedMessage(posted), { roomId: "r", text: "hi" });
  for (const x of [null, {}, "x", { roomId: "r", payload: { tag: "ActionTriggered", value: {} } }, { roomId: "r", payload: { tag: "MessagePosted", value: { tag: "File", value: {} } } }]) assert.equal(typedMessage(x), null);
});

test("the log keeps the last five problems with their time", () => {
  const log = new Log(() => new Date(0));
  assert.equal(log.last(), null);
  for (let i = 0; i < 7; i++) log.note("look", new Error(`e${i}`));
  assert.equal(log.last(), "00:00 UTC look: e6");
});
