import { test } from "node:test";
import assert from "node:assert/strict";
import { deriveView, until, type PersonState, type ViewInput } from "./view.ts";

const A = "0xaaaa", B = "0xbbbb", C = "0xcccc";
const p = (who: string, name: string, o: Partial<PersonState> = {}): PersonState => ({ who, name, hasSealed: false, revealed: false, agreed: false, disagreed: false, ...o });
const base: ViewInput = { phase: "sealing", rooms: 3, round: 0, host: A, sealBy: 2000, revealBy: 0, now: 1000, me: A, people: [p(A, "Ana"), p(B, "Ben")], hasLocalBid: false, canSign: true };
const v = (o: Partial<ViewInput>) => deriveView({ ...base, ...o });

test("an invited person in the app can join; outside the app they're told where to open it", () => {
  assert.equal(v({ me: C }).action, "join");
  assert.equal(v({ me: null, canSign: false }).action, "open-in-app");
  assert.equal(v({ me: C, people: [p(A, "Ana"), p(B, "Ben"), p("0xdddd", "Dee")] }).action, "none");
});

test("members bid, then can change it while waiting, and the wait names people", () => {
  assert.equal(v({}).action, "bid");
  assert.equal(v({}).role, "host");
  const w = v({ people: [p(A, "Ana", { hasSealed: true }), p(B, "Ben")] });
  assert.equal(w.action, "change-bid");
  assert.match(w.detail, /one more person to join and for Ben to bid/);
  const full = v({ people: [p(A, "Ana", { hasSealed: true }), p(B, "Ben"), p(C, "Cy")] });
  assert.match(full.detail, /Waiting for Ben and Cy\./);
  assert.deepEqual(full.waitingOn, ["Ben", "Cy"]);
  assert.equal(full.steps[1]!.state, "current");
});

test("reveal needs the bid on this device", () => {
  const sealedAll = [p(A, "Ana", { hasSealed: true }), p(B, "Ben", { hasSealed: true }), p(C, "Cy", { hasSealed: true })];
  assert.equal(v({ phase: "revealing", revealBy: 3000, people: sealedAll, hasLocalBid: true }).action, "reveal");
  assert.equal(v({ phase: "revealing", revealBy: 3000, people: sealedAll, hasLocalBid: false }).action, "lost-bid");
  const r = v({ phase: "revealing", revealBy: 3000, people: sealedAll.map((x, i) => ({ ...x, revealed: i === 0 })) });
  assert.equal(r.action, "wait");
  assert.equal(r.deadline?.at, 3000);
});

test("signing, signed, and who gets which repair action", () => {
  const all = [A, B, C].map((w, i) => p(w, ["Ana", "Ben", "Cy"][i]!, { hasSealed: true, revealed: true }));
  assert.equal(v({ phase: "agreeing", people: all }).action, "agree");
  assert.equal(v({ phase: "signed", people: all }).action, "done");
  assert.ok(v({ phase: "signed", people: all }).steps.every((s) => s.state === "done"));
  assert.equal(v({ phase: "disputed", people: all }).action, "reopen");
  assert.equal(v({ phase: "disputed", people: all, me: B }).action, "none");
  const lapsedSeal = v({ phase: "lapsed", people: [p(A, "Ana", { hasSealed: true }), p(B, "Ben"), p(C, "Cy")] });
  assert.equal(lapsedSeal.action, "extend");
  assert.match(lapsedSeal.detail, /before Ben and Cy bid/);
  assert.equal(v({ phase: "lapsed", revealBy: 1500, people: all.map((x) => ({ ...x, revealed: false })) }).action, "reopen");
  const odd = v({ phase: "disputed", people: all.map((x, i) => ({ ...x, agreed: true, disagreed: i === 2 })), me: B });
  assert.match(odd.detail, /Cy's site worked out a different result/);
});

test("countdowns read naturally", () => {
  assert.equal(until(1000, 1000), "now");
  assert.equal(until(1060, 1000), "in 1 minute");
  assert.equal(until(1000 + 5 * 3600, 1000), "in 5 hours");
  assert.equal(until(1000 + 3 * 86400, 1000), "in 3 days");
});
