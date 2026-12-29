import assert from "node:assert/strict";
import { test } from "node:test";
import fc from "fast-check";
import { ANSWER, LONGEST, NOBODY, SETTLE, accept, answer, back, claim, decide, dueAt, fine, gone, inside, lock, roleOf, stageOf, waitsFor, type Loan, type Step } from "./deposit.ts";

const [DAN, PRIYA, SAM, EVE] = ["0xda", "0xb0", "0x5a", "0xee"];
const T = 1_798_000_000;
const DAY = 86400;
const terms = (over = {}) => ({ lender: DAN, decider: SAM, amount: 150n, backAt: T + 2 * DAY, terms: "0x01", ...over });
const ok = (s: Step): Loan => { assert.ok("loan" in s, JSON.stringify(s, (_k, v: unknown) => (typeof v === "bigint" ? String(v) : v))); return s.loan; };
const err = (s: Step) => ("error" in s ? s.error : "fine");
const held = (over = {}) => ok(lock(terms(over), PRIYA, T));
const claimed = (sum = 40n) => ok(claim(held(), sum, "0x02", DAN, T + DAY));

test("a deposit starts only on terms that make sense", () => {
  assert.equal(err(lock(terms({ amount: 0n }), PRIYA, T)), "NoAmount");
  for (const backAt of [T, T - 1, T + LONGEST + 1]) assert.equal(err(lock(terms({ backAt }), PRIYA, T)), "BadDay");
  for (const [t, me] of [[terms(), DAN], [terms(), SAM], [terms({ decider: DAN }), PRIYA], [terms({ lender: NOBODY }), PRIYA]] as const) assert.equal(err(lock(t, me, T)), "SamePerson");
  assert.equal(held({ decider: NOBODY }).state, "held");
});

test("every step belongs to one person", () => {
  const l = claimed();
  for (const who of [PRIYA, SAM, EVE]) {
    assert.equal(err(fine(held(), who)), "NotYours");
    assert.equal(err(claim(held(), 1n, "", who, T)), "NotYours");
    assert.equal(err(accept(l, 0n, who)), "NotYours");
  }
  for (const who of [DAN, SAM, EVE]) assert.equal(err(answer(l, 1n, who)), "NotYours");
  for (const who of [DAN, PRIYA, EVE]) assert.equal(err(decide(l, 1n, who, T + 4 * DAY)), "NotYours");
});

test("a claim comes before the day, once, and only its sum waits", () => {
  const s = claim(held(), 40n, "0x02", DAN, T + DAY);
  assert.ok("loan" in s && s.toBorrower === 110n && inside(s.loan) === 40n);
  assert.equal(err(claim(held(), 40n, "", DAN, T + 2 * DAY)), "TooLate");
  assert.equal(err(claim(claimed(), 1n, "", DAN, T + DAY)), "AlreadyClaimed");
  assert.equal(err(claim(held(), 151n, "", DAN, T)), "TooMuch");
  assert.equal(err(claim(held(), 0n, "", DAN, T)), "NoAmount");
});

test("an offer has to be the one the lender saw", () => {
  const offered = ok(answer(claimed(), 25n, PRIYA));
  assert.deepEqual(accept(offered, 30n, DAN), { error: "OfferChanged", arg: 25n });
  assert.equal(err(accept(claimed(), 0n, DAN)), "OfferChanged");
  const s = accept(offered, 25n, DAN);
  assert.ok("loan" in s && s.toLender === 25n && s.toBorrower === 15n);
  const full = answer(claimed(), 40n, PRIYA);
  assert.ok("loan" in full && full.loan.state === "done" && full.toLender === 40n);
});

test("the decider waits for an answer, two days at most, and has a week", () => {
  const l = claimed();
  assert.equal(err(decide(l, 10n, SAM, l.claimedAt + ANSWER - 1)), "TooEarly");
  assert.equal(err(decide(l, 10n, SAM, l.claimedAt + ANSWER)), "fine");
  assert.equal(err(decide(ok(answer(l, 0n, PRIYA)), 10n, SAM, l.claimedAt)), "fine");
  assert.equal(err(decide(l, 10n, SAM, l.claimedAt + SETTLE)), "TooLate");
  assert.equal(err(decide(held(), 10n, SAM, T)), "NoClaim");
});

test("silence sends it back", () => {
  assert.equal(err(back(held(), T + 2 * DAY - 1)), "TooEarly");
  const quiet = back(held(), T + 2 * DAY);
  assert.ok("loan" in quiet && quiet.toBorrower === 150n && quiet.toLender === 0n);
  const l = claimed();
  assert.equal(err(back(l, dueAt(l) - 1)), "TooEarly");
  const s = back(l, dueAt(l));
  assert.ok("loan" in s && s.toBorrower === 40n && s.toLender === 0n);
  assert.equal(err(back(s.loan, dueAt(l))), "AlreadyOver");
});

type Move = { who: string; fn: "fine" | "claim" | "answer" | "accept" | "decide" | "back"; sum: bigint; wait: number };
const move: fc.Arbitrary<Move> = fc.record({
  who: fc.constantFrom(DAN, PRIYA, SAM, EVE), fn: fc.constantFrom("fine", "claim", "answer", "accept", "decide", "back"),
  sum: fc.bigInt({ min: 0n, max: 160n }), wait: fc.integer({ min: 0, max: 3 * DAY }),
});
const play = (l: Loan, m: Move, now: number): Step => {
  switch (m.fn) {
    case "fine": return fine(l, m.who);
    case "claim": return claim(l, m.sum, "0x", m.who, now);
    case "answer": return answer(l, m.sum, m.who);
    case "accept": return accept(l, m.sum, m.who);
    case "decide": return decide(l, m.sum, m.who, now);
    case "back": return back(l, now);
  }
};

test("property: whatever anyone does, no cent is lost, and the lender is paid only after a yes", () => {
  fc.assert(fc.property(fc.array(move, { maxLength: 40 }), (moves) => {
    let l = held();
    let [now, lender, borrower, yes] = [T, 0n, 0n, 0n];
    for (const m of moves) {
      now += m.wait;
      const s = play(l, m, now);
      if (!("loan" in s)) continue;
      // The most anyone with the right to agree has agreed to.
      if (m.fn === "answer" || m.fn === "decide") yes = m.sum;
      l = s.loan;
      lender += s.toLender;
      borrower += s.toBorrower;
      assert.equal(lender + borrower + inside(l), 150n);
      assert.equal(lender, l.paid);
      assert.ok(s.toLender <= yes);
    }
    assert.ok(l.state === "done" || err(back(l, dueAt(l))) === "fine"); // always a way out
  }), { numRuns: 500 });
});

test("what each person sees", () => {
  const l = claimed();
  assert.deepEqual([DAN, PRIYA, SAM, EVE, null].map((w) => roleOf(l, w)), ["lender", "borrower", "decider", "other", "other"]);
  assert.equal(roleOf(held({ decider: NOBODY }), NOBODY), "other");
  assert.deepEqual([stageOf(held(), T), stageOf(held(), T + 2 * DAY), stageOf(l, T + DAY), stageOf(ok(answer(l, 5n, PRIYA)), T + DAY)], ["held", "due", "asked", "open"]);
  assert.deepEqual(["lender", "borrower", "decider"].map((r) => waitsFor(l, r as "lender", T + DAY)), [false, true, false]);
  assert.equal(waitsFor(l, "decider", l.claimedAt + ANSWER), true);
  assert.deepEqual([gone(held(), T), gone(held(), T + DAY), gone(held(), T + 9 * DAY)], [0, 0.5, 1]);
});
