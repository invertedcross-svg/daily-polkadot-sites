import { test } from "node:test";
import assert from "node:assert/strict";
import fc from "fast-check";
import { cutAnswer, parseTeamMessage, type Command } from "./chat.ts";
import { MAX_ANSWER } from "./answers.ts";

const Q = 10;
const one = (text: string, questions = Q): Command => {
  const cmds = parseTeamMessage(text, questions);
  assert.equal(cmds.length, 1, text);
  return cmds[0];
};

test("an answer, written every way people write one", () => {
  for (const text of ["4 Ulaanbaatar", "4. Ulaanbaatar", "4: Ulaanbaatar", "4) Ulaanbaatar", "4 - Ulaanbaatar", "4 \u2014 Ulaanbaatar", "q4 Ulaanbaatar", "Q4: Ulaanbaatar", "Q 4 Ulaanbaatar", "#4 Ulaanbaatar", "# 4 Ulaanbaatar", "question 4: Ulaanbaatar", "  4   Ulaanbaatar  ", "4.Ulaanbaatar", "04 Ulaanbaatar"]) {
    assert.deepEqual(one(text), { kind: "answer", q: 4, text: "Ulaanbaatar" }, text);
  }
  assert.deepEqual(one("7 1066"), { kind: "answer", q: 7, text: "1066" });
  assert.deepEqual(one("2 -5"), { kind: "answer", q: 2, text: "-5" });
  assert.deepEqual(one("3 Rock & Roll Hall of Fame"), { kind: "answer", q: 3, text: "Rock & Roll Hall of Fame" });
  assert.deepEqual(one("1 東京"), { kind: "answer", q: 1, text: "東京" });
  assert.deepEqual(one("10 the end"), { kind: "answer", q: 10, text: "the end" });
});

test("several answers in one message, on lines or with semicolons", () => {
  assert.deepEqual(parseTeamMessage("1 Paris; 2 Rome", Q), [{ kind: "answer", q: 1, text: "Paris" }, { kind: "answer", q: 2, text: "Rome" }]);
  assert.deepEqual(parseTeamMessage("1 Paris;2 Rome;", Q), [{ kind: "answer", q: 1, text: "Paris" }, { kind: "answer", q: 2, text: "Rome" }]);
  assert.deepEqual(parseTeamMessage("3. Amphicar\r\n\n5) 1066\nhand in", Q), [{ kind: "answer", q: 3, text: "Amphicar" }, { kind: "answer", q: 5, text: "1066" }, { kind: "handin" }]);
});

test("hand in, show the sheet, help", () => {
  for (const t of ["hand in", "Hand In", "handin", "hand it in", "HAND IT IN!", "submit", "Submit.", "done", "Done!", "/handin"]) assert.deepEqual(one(t), { kind: "handin" }, t);
  for (const t of ["sheet", "Show", "show sheet", "my answers", "My Answers", "show my sheet"]) assert.deepEqual(one(t), { kind: "sheet" }, t);
  for (const t of ["help", "HELP", "?", "/help"]) assert.deepEqual(one(t), { kind: "help" }, t);
});

test("clearing an answer", () => {
  for (const t of ["clear 4", "Clear 4", "clear q4", "clear #4", "4 -", "4-", "4 ?", "4 \u2014", "q4 ?"]) assert.deepEqual(one(t), { kind: "clear", q: 4 }, t);
  assert.deepEqual(one("clear 11"), { kind: "unknown" });
  assert.deepEqual(one("clear"), { kind: "unknown" });
});

test("a bare number picks an option", () => {
  assert.deepEqual(one("2"), { kind: "pick", n: 2 });
  assert.deepEqual(one(" 3 "), { kind: "pick", n: 3 });
  assert.deepEqual(one("2."), { kind: "pick", n: 2 });
  assert.deepEqual(one("12"), { kind: "pick", n: 12 }); // options aren't questions: no range here
  assert.deepEqual(one("0"), { kind: "unknown" });
  assert.deepEqual(one("q2"), { kind: "unknown" });
});

test("out of range, unclear or empty", () => {
  assert.deepEqual(one("11 Paris"), { kind: "unknown" });
  assert.deepEqual(one("0 Paris"), { kind: "unknown" });
  assert.deepEqual(one("4 Paris", 3), { kind: "unknown" });
  assert.deepEqual(one("Paris"), { kind: "unknown" });
  assert.deepEqual(one("1990s"), { kind: "unknown" });
  assert.deepEqual(one("4.5"), { kind: "unknown" });
  assert.deepEqual(one("1234567 x"), { kind: "unknown" });
  assert.deepEqual(parseTeamMessage("", Q), []);
  assert.deepEqual(parseTeamMessage(" \n ; \n", Q), []);
});

test("answers are trimmed and cut to 48 characters, never half a character", () => {
  const long = "x".repeat(60);
  assert.deepEqual(one(`1 ${long}`), { kind: "answer", q: 1, text: "x".repeat(MAX_ANSWER) });
  const emoji = "😀".repeat(50);
  const cut = one(`1 ${emoji}`);
  assert.equal(cut.kind, "answer");
  if (cut.kind === "answer") assert.equal(cut.text, "😀".repeat(MAX_ANSWER));
  assert.equal(cutAnswer("  a" + " ".repeat(47) + "b  "), "a"); // the cut leaves no trailing space
});

test("parsing never throws, and every answer is in range, trimmed and short enough", () => {
  const typed = fc.oneof(
    fc.string({ unit: "binary", maxLength: 200 }),
    fc.string({ unit: fc.constantFrom("1", "4", "9", "q", "Q", "#", ".", ":", ")", "-", "?", ";", "\n", " ", "hand in", "clear ", "Paris", "😀"), maxLength: 30 }),
  );
  fc.assert(fc.property(typed, fc.integer({ min: 1, max: 16 }), (text, questions) => {
    const cmds = parseTeamMessage(text, questions);
    for (const c of cmds) {
      if (c.kind === "answer" || c.kind === "clear") assert.ok(Number.isInteger(c.q) && c.q >= 1 && c.q <= questions);
      if (c.kind === "answer") {
        assert.ok(c.text.length > 0);
        assert.equal(c.text, c.text.trim());
        assert.ok(Array.from(c.text).length <= MAX_ANSWER);
      }
      if (c.kind === "pick") assert.ok(Number.isInteger(c.n) && c.n >= 1);
    }
  }), { numRuns: 500 });
});
