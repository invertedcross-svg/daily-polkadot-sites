import assert from "node:assert/strict";
import { test } from "node:test";
import fc from "fast-check";
import { ChainError } from "../chain/errors.ts";
import { putCall, rules, takeCall } from "../chain/example.ts";
import { FakeContract } from "../chain/fake.ts";
import type { Contract, Finality, Landed, Prepared } from "../chain/ports.ts";
import { canRetry, createTx, txReduce, underway, type TxEvent, type TxPhase } from "./tx.ts";

const ANA = "0xa1";
const phases = (tx: ReturnType<typeof createTx>) => { const seen: string[] = []; tx.state.subscribe((s) => { if (seen.at(-1) !== s.phase) seen.push(s.phase); }); return seen; };
const settle = () => new Promise((r) => setTimeout(r, 5));

test("a write goes through every phase, and only after the person confirms", async () => {
  const c = new FakeContract(rules, 0).fund(ANA, 10n).as(ANA);
  const landed: string[] = [];
  const tx = createTx(async () => c, (_l, call) => landed.push(call.fn));
  const seen = phases(tx);
  await tx.check(putCall(4n));
  assert.deepEqual(seen, ["checking", "review"]);
  assert.equal(await c.read("total"), 0n);
  await Promise.all([tx.confirm(), tx.confirm()]); // a double tap
  await settle();
  assert.deepEqual(seen, ["checking", "review", "approval", "permission", "approval", "sending", "in-block", "finalized"]);
  assert.equal(await c.read("total"), 4n);
  assert.deepEqual(landed, ["put"]);
  tx.reset();
  assert.equal(tx.state.get().phase, "idle");
});

test("a failed check and a refusal carry their reason, and may be tried again", async () => {
  const c = new FakeContract(rules, 0).fund(ANA, 10n).as(ANA);
  const tx = createTx(async () => c);
  await tx.check(takeCall());
  let s = tx.state.get();
  assert.ok(s.phase === "failed" && s.failure.code === "reverted" && s.failure.name === "NothingToTake" && s.at === "checking");
  c.failNext = new ChainError({ code: "declined" });
  await tx.check(putCall(1n));
  await tx.confirm();
  s = tx.state.get();
  assert.ok(s.phase === "failed" && s.failure.code === "declined" && s.sent === "no");
  assert.equal(canRetry(s), true);
});

/** A contract whose send is answered by hand. */
function manual(finality: Finality) {
  let settle: { ok(l: Landed): void; fail(e: unknown): void };
  const answer = new Promise<Landed>((ok, fail) => { settle = { ok, fail }; });
  const c = { prepare: async (call) => ({ call, takes: 0n, deposit: 0n, checked: true, token: null }), send: () => answer } as Partial<Contract> as Contract;
  return { c, land: () => settle.ok({ block: 1, events: [], finalized: Promise.resolve(finality) }), fail: (e: unknown) => settle.fail(e) };
}

test("nothing can restart or reset a write that is out, and an unknown outcome is not retried", async () => {
  const m = manual({ ok: true, block: 2 });
  const tx = createTx(async () => m.c);
  await tx.check(takeCall());
  const sending = tx.confirm();
  tx.reset();
  await tx.check(putCall(1n));
  assert.equal(underway(tx.state.get()), true);
  m.fail(new ChainError({ code: "unconfirmed" }, "unknown"));
  await sending;
  assert.equal(tx.state.get().phase, "failed");
  assert.equal(canRetry(tx.state.get()), false);
});

test("a block that is lost turns the write into a failure", async () => {
  const m = manual({ ok: false, failure: { code: "unconfirmed" } });
  const tx = createTx(async () => m.c);
  await tx.check(takeCall());
  m.land();
  await tx.confirm();
  await settle();
  const s = tx.state.get();
  assert.ok(s.phase === "failed" && s.at === "in-block" && s.sent === "unknown");
});

test("an answer to a check the person left is dropped", async () => {
  let give: (p: Prepared) => void = () => undefined;
  const c = { prepare: () => new Promise<Prepared>((r) => { give = r; }) } as Partial<Contract> as Contract;
  const tx = createTx(async () => c);
  const checking = tx.check(takeCall());
  await settle();
  tx.reset();
  give({ call: takeCall(), takes: 0n, deposit: 0n, checked: true, token: null });
  await checking;
  assert.equal(tx.state.get().phase, "idle");
});

test("property: no order of events gets past the review without a confirm", () => {
  const call = takeCall();
  const prepared: Prepared = { call, takes: 0n, deposit: 0n, checked: true, token: null };
  const event = fc.constantFrom<TxEvent>(
    { type: "check", call }, { type: "checked", prepared }, { type: "confirm" }, { type: "step", step: { at: "sending" } }, { type: "step", step: { at: "permission" } },
    { type: "landed", block: 1, events: [] }, { type: "finalized", block: 1 }, { type: "failed", failure: { code: "unconfirmed" }, sent: "unknown" }, { type: "reset" },
  );
  fc.assert(fc.property(fc.array(event, { maxLength: 40 }), (events) => {
    let s: TxPhase = { phase: "idle" };
    let confirmed = false;
    for (const e of events) {
      const before: TxPhase = s;
      s = txReduce(s, e);
      if (s.phase === "checking") confirmed = false;
      if (before.phase === "review" && e.type === "confirm") confirmed = true;
      if (underway(s) || s.phase === "in-block" || s.phase === "finalized") assert.ok(confirmed);
    }
  }));
});
