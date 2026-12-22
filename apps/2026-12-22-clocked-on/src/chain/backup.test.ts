import assert from "node:assert/strict";
import { test } from "node:test";
import fc from "fast-check";
import { DEVON_SEED, MARISOL } from "../demo/sample.ts";
import { fitName } from "../domain/seal.ts";
import { sayYes } from "../domain/yes.ts";
import { answerIn, answerSignal, askHash, askIn, askSignal, newPair, readAskHash, readYesHash, roomOf, signals, yesHash, type Ask } from "./backup.ts";
import { MAX_PAYLOAD, parseEnvelope } from "./statements.ts";

const ask = (name: string): Ask => ({ who: MARISOL, index: 2 ** 32 - 1, print: `0x${"ab".repeat(32)}`, at: 1_797_619_560, name });

test("property: a question and its answer reach only the pair, in the store's size, for any name", () => {
  fc.assert(fc.property(fc.string({ unit: "grapheme", minLength: 1, maxLength: 60 }), (raw) => {
    const a = ask(fitName(raw) || "M"), pair = newPair(), other = newPair();
    const answer = { index: a.index, yes: sayYes(a, a.name, DEVON_SEED)! };
    const signed = { ...answer, yes: { ...answer.yes, account: true as const } };
    assert.deepEqual(answerIn(pair, answerSignal(pair, signed)), signed);
    assert.deepEqual(readYesHash(yesHash(signed)), signed);
    for (const s of [askSignal(pair, a), answerSignal(pair, answer), answerSignal(pair, signed)]) {
      const envelope = { v: 1, who: "guest", at: 1_797_619_560, s };
      assert.ok(JSON.stringify(envelope).length <= MAX_PAYLOAD);
      assert.deepEqual(parseEnvelope(envelope, signals)?.s, s);
      assert.ok(!JSON.stringify(s).includes(MARISOL.slice(2)));
    }
    assert.deepEqual(askIn(pair, askSignal(pair, a)), a);
    assert.deepEqual(answerIn(pair, answerSignal(pair, answer)), answer);
    assert.equal(askIn(other, askSignal(pair, a)), null);
    assert.equal(answerIn(pair, askSignal(pair, a)), null);
    assert.deepEqual(readAskHash(askHash(pair, a)), { pair, ask: a });
    assert.deepEqual(readYesHash(yesHash(answer)), answer);
  }), { numRuns: 40 });
});

test("a room's name does not give its secret away, and cut links read as nothing", () => {
  const pair = newPair();
  assert.notEqual(roomOf(pair), roomOf(newPair()));
  assert.ok(!roomOf(pair).includes(pair.secret));
  const link = askHash(pair, ask("Marisol"));
  for (const cut of ["", "#ask=", link.slice(0, -9), "#ask=W10", "#ask=!!", "#yes=W10"]) assert.deepEqual([readAskHash(cut), readYesHash(cut)], [null, null]);
  fc.assert(fc.property(fc.anything(), (x) => { signals.parse(x); }));
});
