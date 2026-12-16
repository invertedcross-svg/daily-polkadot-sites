// The two promises Sign Off makes, checked over thousands of random histories:
// 1. the money always adds up: what was locked equals what was paid out plus what is still held;
// 2. nobody is stuck: from any state, one side can end the job alone once its clock runs out;
// 3. fair exchange: the rest reaches the freelancer only in the step that publishes the key to the
//    files of her first delivery (a hash-locked payment, as in zero-knowledge contingent payments,
//    Maxwell 2011, and the optimistic fair exchange of Asokan, Schunter and Waidner, 1997).

import { test } from "node:test";
import assert from "node:assert/strict";
import fc from "fast-check";
import { apply, create, DAY, exitFor, FILES_KEPT, refundOf, restOf, RuleError, settled, type Action, type Job } from "./job.ts";
import { keccak, fromHex, invite, keyHash, toHex } from "./crypto.ts";
import { ANA, LINK, MARCO, SECRET, T0, terms } from "../test/fixtures.ts";

const INV = keccak(fromHex(invite(LINK)));
const KH = keyHash(SECRET);
const lock = (amount = terms().amount): Action => ({ kind: "lock", inviteHash: INV, value: amount, person: 2, note: "0x" });
const deliver: Action = { kind: "deliver", previewCid: "bafkprev", filesCid: "bafkfiles", keyHash: KH };
const collect: Action = { kind: "collect", keyHashOfSecret: KH, secret: toHex(SECRET) };
// Someone else's key: a redelivery with new files, or a collect that publishes the wrong key.
const OTHER = new Uint8Array(32).fill(7);
const otherDeliver: Action = { kind: "deliver", previewCid: "bafkprev2", filesCid: "bafkfiles2", keyHash: keyHash(OTHER) };
const otherCollect: Action = { kind: "collect", keyHashOfSecret: keyHash(OTHER), secret: toHex(OTHER) };

function code(f: () => unknown): string {
  try { f(); return "ok"; } catch (e) { if (e instanceof RuleError) return e.code; throw e; }
}

test("the happy path pays the kickoff on delivery and the rest on collect", () => {
  let j = create(0, terms(), ANA, T0, 2);
  j = apply(j, MARCO, lock(), T0 + 100).job;
  const d = apply(j, ANA, deliver, T0 + 3 * DAY);
  assert.deepEqual(d.payout, { to: ANA, amount: j.kickoff, why: "kickoff" });
  j = apply(d.job, MARCO, { kind: "signOff" }, T0 + 4 * DAY).job;
  const c = apply(j, ANA, collect, T0 + 4 * DAY + 60);
  assert.equal(c.payout?.amount, restOf(j));
  assert.equal(c.job.phase, "paid");
  assert.equal(c.job.key, toHex(SECRET));
});

test("rules match the contract's errors", () => {
  const j = create(0, terms(), ANA, T0, 2);
  assert.equal(code(() => apply(j, ANA, lock(), T0)), "SelfDeal");
  assert.equal(code(() => apply(j, MARCO, { ...lock(), inviteHash: "0x" + "11".repeat(32) } as Action, T0)), "BadInvite");
  assert.equal(code(() => apply(j, MARCO, lock(1n), T0)), "WrongAmount");
  assert.equal(code(() => apply(j, MARCO, lock(), j.deliverBy)), "TooLate");
  assert.equal(code(() => apply(create(0, terms({ peopleOnly: true }), ANA, T0, 2), MARCO, { ...lock(), person: 0 } as Action, T0)), "NotAPerson");
  const l = apply(j, MARCO, lock(), T0).job;
  assert.equal(code(() => apply(l, MARCO, deliver, T0)), "NotFreelancer");
  assert.equal(code(() => apply(l, MARCO, { kind: "reclaim" }, T0)), "TooEarly");
  const d = apply(l, ANA, deliver, T0 + DAY).job;
  assert.equal(code(() => apply(d, MARCO, { kind: "flag", item: 1 }, T0 + DAY)), "ChangesLeft");
  assert.equal(code(() => apply(d, ANA, collect, T0 + DAY)), "TooEarly");
  assert.equal(code(() => apply(d, ANA, { ...collect, keyHashOfSecret: "0x" + "22".repeat(32) } as Action, d.reviewEnds)), "BadKey");
  assert.equal(code(() => apply(d, ANA, collect, d.deliveredAt + FILES_KEPT + 1)), "TooLate");
  assert.equal(code(() => create(0, terms({ items: 9 }), ANA, T0, 2)), "BadTerms");
  assert.equal(code(() => create(0, terms({ deliverBy: T0 + 60 }), ANA, T0, 2)), "BadTerms");
});

test("changes, then a flag, then a failed fix sends the rest back at once", () => {
  let j = create(0, terms({ rounds: 1 }), ANA, T0, 2);
  j = apply(j, MARCO, lock(), T0).job;
  j = apply(j, ANA, deliver, T0 + DAY).job;
  j = apply(j, MARCO, { kind: "askChanges" }, T0 + 2 * DAY).job;
  assert.equal(code(() => apply(j, MARCO, { kind: "askChanges" }, T0 + 2 * DAY)), "WrongPhase");
  j = apply(j, ANA, deliver, T0 + 3 * DAY).job;
  assert.equal(code(() => apply(j, MARCO, { kind: "askChanges" }, T0 + 3 * DAY)), "NoRoundsLeft");
  j = apply(j, MARCO, { kind: "flag", item: 2 }, T0 + 4 * DAY).job;
  assert.equal(j.phase, "flagged");
  j = apply(j, ANA, deliver, T0 + 5 * DAY).job;
  assert.ok(j.isFix);
  const out = apply(j, MARCO, { kind: "flag", item: 2 }, T0 + 6 * DAY);
  assert.equal(out.job.phase, "refunded");
  assert.equal(out.payout?.amount, restOf(j));
  assert.deepEqual(out.log, [[5, 2], [8, 1], [9, 0]]);
  assert.ok(settled(out.job));
});

// ---------------------------------------------------------------- random histories

const ACTORS = [ANA, MARCO, "0x00000000000000000000000000000000000000ee"];
const arbAction = fc.oneof(
  fc.constant<Action>({ kind: "cancel" }), fc.constant(lock()), fc.constant(deliver), fc.constant<Action>({ kind: "askChanges" }),
  fc.integer({ min: 0, max: 4 }).map((item): Action => ({ kind: "flag", item })), fc.constant<Action>({ kind: "giveBack" }),
  fc.constant<Action>({ kind: "signOff" }), fc.constant(collect), fc.constant<Action>({ kind: "reclaim" }),
  fc.constant(otherDeliver), fc.constant(otherCollect),
);
const arbStep = fc.record({ who: fc.constantFrom(...ACTORS), action: arbAction, wait: fc.integer({ min: 0, max: 9 * DAY }) });
const arbTerms = fc.record({
  kickoffBps: fc.integer({ min: 0, max: 5000 }), rounds: fc.integer({ min: 0, max: 3 }), reviewDays: fc.integer({ min: 3, max: 7 }),
  turnaroundDays: fc.integer({ min: 1, max: 7 }), amount: fc.bigInt({ min: 1n, max: 10n ** 16n }), days: fc.integer({ min: 1, max: 20 }),
});

function play(t: { kickoffBps: number; rounds: number; reviewDays: number; turnaroundDays: number; amount: bigint; days: number }, steps: { who: string; action: Action; wait: number }[]) {
  let now = T0;
  let j: Job = create(0, terms({ ...t, deliverBy: T0 + t.days * DAY }), ANA, now, 2);
  let locked = 0n;
  let paid = 0n;
  let firstKey: string | null = null;
  for (const s of steps) {
    now += s.wait;
    const a = s.action.kind === "lock" ? lock(t.amount) : s.action;
    try {
      const o = apply(j, s.who, a, now);
      if (a.kind === "lock") locked += t.amount;
      if (a.kind === "deliver") {
        firstKey ??= a.keyHash;
        // 3. once delivered, the fingerprint never changes.
        assert.equal(o.job.keyHash, firstKey);
      }
      if (o.payout?.why === "rest") {
        // 3. the rest goes to the freelancer, in a collect that publishes the first delivery's key.
        assert.equal(a.kind, "collect");
        assert.equal(o.payout.to, o.job.freelancer);
        assert.ok(o.job.key, "paid without publishing the key");
        assert.equal(keyHash(fromHex(o.job.key)), firstKey);
      }
      if (o.payout) {
        paid += o.payout.amount;
        // Payouts only ever reach the two people in the job, and only the one who asked.
        assert.ok(o.payout.to === o.job.freelancer || o.payout.to === o.job.client);
        assert.equal(o.payout.to, s.who);
      }
      j = o.job;
    } catch (e) { if (!(e instanceof RuleError)) throw e; }
    // 1. the money adds up, and the contract never pays out more than it was given.
    assert.ok(paid <= locked);
    if (settled(j)) assert.equal(paid, locked);
  }
  return { j, now, locked, paid };
}

test("the money always adds up", () => {
  fc.assert(fc.property(arbTerms, fc.array(arbStep, { maxLength: 30 }), (t, steps) => { play(t, steps); }), { numRuns: 3000 });
});

test("fair exchange: the rest is paid only with the key to the first delivery's files", () => {
  fc.assert(fc.property(arbTerms, fc.array(arbStep, { maxLength: 30 }), (t, steps) => { play(t, steps); }), { numRuns: 3000 });
});

test("nobody is stuck: one side can always finish the job alone", () => {
  fc.assert(fc.property(arbTerms, fc.array(arbStep, { maxLength: 30 }), (t, steps) => {
    let { j, now, locked, paid } = play(t, steps);
    // Follow exitFor until it's over; it must end within a few steps and settle every penny.
    for (let n = 0; n < 4 && !settled(j); n++) {
      const e = exitFor(j, now);
      assert.ok(e, `no way out of ${j.phase}`);
      now = Math.max(now, e.at);
      const who = e.who === "freelancer" ? j.freelancer : j.client!;
      const a: Action = j.phase === "open" ? { kind: "cancel" } : e.who === "freelancer" ? (j.keyHash === KH ? collect : otherCollect) : { kind: "reclaim" };
      const o = apply(j, who, a, now);
      paid += o.payout?.amount ?? 0n;
      j = o.job;
    }
    assert.ok(settled(j), `still ${j.phase}`);
    assert.equal(paid, locked);
    if (j.phase === "refunded") assert.ok(refundOf(j) >= 0n);
  }), { numRuns: 3000 });
});
