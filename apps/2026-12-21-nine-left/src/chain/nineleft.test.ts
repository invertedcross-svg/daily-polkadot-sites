// The fake keeps the contract's promises too: money in equals money out, whatever anyone does.
import assert from "node:assert/strict";
import { test } from "node:test";
import fc from "fast-check";
import { UNIT } from "../domain/cash.ts";
import { DAY } from "../domain/pack.ts";
import { ChainError } from "./errors.ts";
import { FakeContract } from "./fake.ts";
import { addCall, awayCall, buyCall, callOffCall, classesOf, hereCall, packsBy, readTeacher, rules, signals, startCall, stopCall, takeBackCall, walkInCall } from "./nineleft.ts";
import type { Call } from "./ports.ts";

const T0 = 1_800_000_000, HALL = { name: "Ines", what: "Yoga", place: "Hall", zone: "UTC" }, TEN = { count: 10, mats: 3, price: 150n * UNIT, single: 20n * UNIT };
const [INES, ...REST] = ["0x01", "0x02", "0x03", "0x04", "0x05"];
const opened = () => {
  const c = new FakeContract(rules, T0);
  for (const a of [INES!, ...REST]) c.fund(a, 1000n * UNIT);
  return c.as(INES!).run(startCall(HALL, TEN)).run(addCall(Array.from({ length: 12 }, (_, i) => T0 + (i + 1) * DAY), 60));
};
const refuses = (c: FakeContract<never>, call: Call, name: string) => assert.throws(() => c.run(call), (e) => e instanceof ChainError && e.failure.code === "reverted" && e.failure.name === name);

test("one class at a time is paid, and only inside its hour", async () => {
  const c = opened(), t = await readTeacher(c, 1);
  c.as("0x02").run(buyCall(t, "Maren"));
  refuses(c as never, hereCall(1), "DoorShut");
  c.advance(DAY - 600).run(hereCall(1));
  refuses(c as never, hereCall(1), "AlreadyIn");
  assert.equal((await readTeacher(c, 1)).earned, 15n * UNIT);
  assert.equal(await c.as(INES!).cash(), 1015n * UNIT);
  refuses(c as never, takeBackCall(1), "NotYours");
});

test("property: every unit paid in is set aside, earned or back with the student", async () => {
  const step = fc.tuple(fc.integer({ min: 0, max: 3 }), fc.constantFrom("buy", "here", "walk", "back", "wait", "stop", "away", "off"), fc.integer({ min: 1, max: 12 }));
  await fc.assert(fc.asyncProperty(fc.array(step, { maxLength: 40 }), async (steps) => {
    const c = opened();
    for (const [i, what, n] of steps) {
      const t = await readTeacher(c, 1), me = REST[i]!;
      const call = { buy: buyCall(t, "A"), here: hereCall(n), walk: walkInCall(n, "A", t.terms.single), back: takeBackCall(n), stop: stopCall(), away: awayCall(c.clock + n * DAY, c.clock + 2 * n * DAY), off: callOffCall(n) }[what as "buy"];
      if (what === "wait") { c.advance(n * DAY - 900 + (T0 - c.clock) % DAY); continue; }
      try { c.as(what === "stop" || what === "away" || what === "off" ? INES! : me).run(call); } catch (e) { if (!(e instanceof ChainError)) throw e; }
      const w = c.peek(), teacher = w.teachers[0]!;
      const open = w.packs.filter((p) => p.state === "open").reduce((a, p) => a + p.price - (p.price * BigInt(p.taken)) / BigInt(p.count), 0n);
      assert.equal(teacher.aside, open);
      let all = teacher.aside;
      for (const a of [INES!, ...REST]) all += (await c.as(a).cash())!;
      assert.equal(all, 5000n * UNIT);
    }
  }), { numRuns: 60 });
});

test("the views read back what was written", async () => {
  const c = opened(), t = await readTeacher(c, 1);
  c.as("0x02").run(buyCall(t, "Maren"));
  assert.equal((await classesOf(c, 1, T0)).length, 12);
  assert.deepEqual((await packsBy(c, "0x02")).map((p) => [p.name, p.count, p.taken, p.state]), [["Maren", 10, 0, "open"]]);
});

test("a live signal is read whole or not at all", () => {
  const ok = { kind: "coming", lesson: 3, name: "Jonah", late: 5 };
  assert.deepEqual(signals.parse(ok), ok);
  for (const bad of [null, 3, { kind: "coming" }, { ...ok, late: 31 }, { ...ok, name: "" }, { ...ok, name: "x".repeat(25) }, { ...ok, lesson: 1.5 }]) assert.equal(signals.parse(bad), null);
});
