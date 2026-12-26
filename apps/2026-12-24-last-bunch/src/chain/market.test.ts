import assert from "node:assert/strict";
import { test } from "node:test";
import fc from "fast-check";
import { saturday } from "../demo/sample.ts";
import { UNIT } from "../domain/cash.ts";
import { ChainError } from "./errors.ts";
import { FakeContract } from "./fake.ts";
import { byHandCall, callOffCall, collectCall, newestOf, nobodyCall, openCall, readMine, readSale, rules, settleCall, signals, yesCall } from "./market.ts";
import type { Call } from "./ports.ts";

const [WREN, NORA, THEO] = ["0xa1", "0xb2", "0xc3"];
const make = (count = 2) => { const c = new FakeContract(rules, 1000); for (const p of [WREN, NORA, THEO]) c.fund(p, 40n * UNIT); return c.as(WREN).run(openCall(saturday(1000, count))); };
const yes = (c: FakeContract<never> | ReturnType<typeof make>, who: string, price = 12n * UNIT) => (c as ReturnType<typeof make>).as(who).run(yesCall(c, 1, price, who));
const why = (f: () => unknown): string => { try { f(); } catch (e) { return e instanceof ChainError && e.failure.code === "reverted" ? e.failure.name : String(e); } return "done"; };

test("a whole sale through the calls the page makes", async () => {
  const c = make();
  yes(c, NORA);
  c.advance(24 * 60);
  yes(c, THEO, 8n * UNIT);
  assert.equal((await readSale(c, 1)).lastPrice, 8n * UNIT);
  c.as(NORA).run(collectCall(1));
  assert.equal(await c.cash(), 32n * UNIT);
  assert.equal(await c.as(WREN).cash(), 48n * UNIT);
  const mine = await readMine(c.as(NORA));
  assert.deepEqual([mine.said.length, mine.opened.length], [1, 0]);
  assert.equal(await newestOf(c, WREN), 1);
});

test("nobody at the stall: the money comes back and that stall is closed to the account", async () => {
  const c = make(1);
  yes(c, NORA);
  c.as(NORA).run(nobodyCall(1));
  assert.equal(await c.cash(), 40n * UNIT);
  c.as(WREN).run(openCall(saturday(1000, 3)));
  const call = yesCall(c.as(NORA), 2, 12n * UNIT, "Nora");
  assert.equal(why(() => c.run(call)), "Parted");
  await assert.rejects(async () => call.precheck?.(), (e: ChainError) => e.failure.code === "reverted" && e.failure.name === "Parted");
});

test("the check before a yes gives the same refusals as the contract", async () => {
  const c = make(1);
  const asked = async (who: string, price: bigint) => { const call = yesCall(c.as(who), 1, price, "N"); const e = await (call.precheck?.() ?? Promise.resolve()).then(() => null, (x: ChainError) => x); return [e?.failure.code === "reverted" ? e.failure.name : e?.failure.code ?? "done", why(() => c.run(call))]; };
  for (const [who, price] of [[WREN, 12n], [NORA, 11n], [NORA, 12n], [THEO, 12n]] as const) { const [a, b] = await asked(who, price * UNIT); assert.equal(a, b); }
});

test("property: no order of calls creates or loses CASH", () => {
  const call = fc.record({ who: fc.constantFrom(WREN, NORA, THEO), what: fc.constantFrom("yes", "hand", "collect", "nobody", "off", "settle"), wait: fc.integer({ min: 0, max: 1500 }) });
  fc.assert(fc.property(fc.array(call, { maxLength: 14 }), (steps) => {
    const c = make(3);
    for (const s of steps) {
      c.advance(s.wait).as(s.who);
      const calls: Record<string, Call> = { yes: yesCall(c, 1, 12n * UNIT, "x"), hand: byHandCall(1), collect: collectCall(1), nobody: nobodyCall(1), off: callOffCall(1), settle: settleCall(1) };
      why(() => c.run(calls[s.what]));
    }
    const world = (c as unknown as { world: { cash: Map<string, bigint>; state: { sales: { yeses: { state: string; paid: bigint }[] }[] } } }).world;
    const held = world.state.sales[0].yeses.filter((y) => y.state === "waiting").reduce((a, y) => a + y.paid, 0n);
    assert.equal([...world.cash.values()].reduce((a, b) => a + b, 0n) + held, 120n * UNIT);
  }));
});

test("a live signal is only one of the three, with a walk from the list", () => {
  assert.deepEqual(signals.parse({ kind: "walk", minutes: 5 }), { kind: "walk", minutes: 5 });
  for (const bad of [{ kind: "walk", minutes: 7 }, { kind: "walk" }, { kind: "sold" }, null, 3]) assert.equal(signals.parse(bad), null);
});
