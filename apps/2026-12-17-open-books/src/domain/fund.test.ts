import { test } from "node:test";
import assert from "node:assert/strict";
import fc from "fast-check";
import { askProblem, barOf, curatorCan, left, marks, neededFor, stateWords, when } from "./fund.ts";
import { educationFund, PEOPLE } from "../chain/fake.ts";

const D = 1_000_000n;

test("signatures needed follow the contract's rule", () => {
  assert.equal(neededFor(2, 3, 2, false), 2); // a verified payee: the threshold
  assert.equal(neededFor(2, 3, 0, false), 3); // nobody vouches: every curator
  assert.equal(neededFor(2, 3, 255, false), 3); // no answer counts as unverified
  assert.equal(neededFor(3, 3, 2, true), 2); // a curator payee: the others carry it
});

test("an ask is checked like the contract checks it", async () => {
  const f = await educationFund().load();
  assert.equal(askProblem(f, 1, 7_000n * D, "Workshop", "", false), "OverLine");
  assert.equal(askProblem(f, 1, 400n * D, "", "", false), "BadRequest");
  assert.equal(askProblem(f, 0, 400n * D, "Ana's pay", "", true), "CuratorPayWrongLine");
  assert.equal(askProblem(f, 4, 400n * D, "Ana's pay", "", true), null);
});

test("a request moves from asked to paid with two different people", async () => {
  const c = educationFund();
  c.act(PEOPLE.kemi);
  await c.send(await c.prepare({ fn: "ask", line: 1, amount: 400n * D, purpose: "Lagos workshop", link: "" }));
  let f = await c.load();
  assert.equal(left(f.lines[1]), 5_600n * D);
  assert.equal(stateWords(f.requests[0], c.now()), "0 of 2 signed, 2 more to pay");
  assert.deepEqual(curatorCan(f, f.requests[0], PEOPLE.kemi, c.now()), { sign: false, refuse: false, why: "NotCurator" });
  c.act(PEOPLE.tomasz);
  await c.send(await c.prepare({ fn: "sign", id: 0 }));
  c.act(PEOPLE.joy);
  await c.send(await c.prepare({ fn: "sign", id: 0 }));
  f = await c.load();
  assert.equal(f.requests[0].state, "paid");
  assert.deepEqual(marks(f.requests[0], 3), ["waiting", "signed", "signed"]);
  assert.equal(c.cash.get(PEOPLE.kemi), 400n * D);
  assert.equal(f.lines[1].spent, 400n * D);
});

test("a second account of a curator can't pass with one signature", async () => {
  const c = educationFund();
  c.people.set(PEOPLE.rafael, { status: 2, alias: "alias-ana" }); // Ana's other account
  c.act(PEOPLE.rafael);
  await assert.rejects(c.prepare({ fn: "ask", line: 1, amount: 100n * D, purpose: "x", link: "" }), /curators' line/);
  await c.send(await c.prepare({ fn: "ask", line: 4, amount: 100n * D, purpose: "x", link: "" }));
  c.act(PEOPLE.ana);
  await assert.rejects(c.prepare({ fn: "sign", id: 0 }), /to yourself/);
});

test("the bars add up to the whole line", () => {
  const b = barOf({ name: "W", approved: 6_000n * D, spent: 2_400n * D, held: 400n * D }, 400n * D);
  assert.ok(Math.abs(b.spent + b.held + b.left - 1) < 1e-9);
  assert.ok(Math.abs(b.pending - 400 / 6000) < 1e-3);
});

test("times read naturally", () => {
  assert.equal(when(1_000 + 86_400 * 29, 1_000), "in 29 days");
  assert.equal(when(1_000 - 7_200, 1_000), "2 hours ago");
  assert.equal(when(1_030, 1_000), "just now");
  assert.equal(when(1_000 - 40, 1_000), "just now");
});

test("random asks, signatures and refusals never overspend a line or the fund", async () => {
  const who = [PEOPLE.ana, PEOPLE.tomasz, PEOPLE.joy, PEOPLE.kemi, PEOPLE.rafael];
  await fc.assert(fc.asyncProperty(
    fc.array(fc.record({ kind: fc.integer({ min: 0, max: 4 }), as: fc.integer({ min: 0, max: 4 }), line: fc.integer({ min: 0, max: 4 }), amount: fc.integer({ min: 1, max: 30_000 }), id: fc.nat(20) }), { maxLength: 40 }),
    async (steps) => {
      const c = educationFund();
      c.cash.set(c.info.address, 9_000n * D); // less than the budget, so NotFunded happens too
      for (const s of steps) {
        c.act(who[s.as]);
        const call = s.kind === 0 ? { fn: "ask" as const, line: s.line, amount: BigInt(s.amount) * D, purpose: "work", link: "" }
          : s.kind === 1 || s.kind === 2 ? { fn: "sign" as const, id: s.id }
          : s.kind === 3 ? { fn: "refuse" as const, id: s.id } : { fn: "withdraw" as const, id: s.id };
        try { await c.send(await c.prepare(call)); } catch { /* refused: nothing changed */ }
        const f = await c.load();
        let spent = 0n;
        for (const l of f.lines) { assert.ok(l.spent + l.held <= l.approved); assert.ok(l.held >= 0n); spent += l.spent; }
        assert.equal(spent, f.info.spentTotal);
        assert.equal(f.info.balance + spent, 9_000n * D);
        for (const r of f.requests) if (r.state === "paid") assert.ok(r.signatures >= r.needed);
      }
    },
  ), { numRuns: 120 });
});
