import assert from "node:assert/strict";
import { test } from "node:test";
import fc from "fast-check";
import { KINDS, LUNCH, open, owed, pack, shifts, SIZE, unpack, worked, type Entry, type Line } from "./shifts.ts";

const entry: fc.Arbitrary<Entry> = fc.record({ kind: fc.constantFrom(...KINDS), about: fc.option(fc.integer({ min: 0, max: 1439 })) }, { noNullPrototype: true });
const log: fc.Arbitrary<Line[]> = fc.array(fc.tuple(entry, fc.integer({ min: 1, max: 90_000 })), { maxLength: 80 })
  .map((steps) => { let at = 0; return steps.map(([e, gap]) => ({ ...e, at: (at += gap) })); });

test("a worked lunch adds 30 minutes, and a lunch she got adds none", () => {
  const line = (kind: Line["kind"], at: number): Line => ({ kind, at, about: null });
  assert.equal(owed(shifts([line("in", 0), line("no-lunch", 9)])), LUNCH);
  assert.equal(owed(shifts([line("in", 0), line("got-lunch", 9)])), 0);
  assert.equal(owed(shifts([line("in", 0), line("got-lunch", 9), line("no-lunch", 10)])), 0);
  assert.equal(owed(shifts([line("no-lunch", 9)])), 0);
});

test("property: no shift ever counts for more than one lunch", () => {
  fc.assert(fc.property(log, (lines) => {
    const all = shifts(lines);
    assert.equal(all.length, lines.filter((l) => l.kind === "in").length);
    assert.equal(owed(all), all.filter(worked).length * LUNCH);
    assert.ok(owed(all) <= all.length * LUNCH);
  }));
});

test("property: a new line never changes what an earlier shift says", () => {
  fc.assert(fc.property(log, entry, (lines, e) => {
    const before = shifts(lines), after = shifts([...lines, { ...e, at: (lines.at(-1)?.at ?? 0) + 1 }]);
    assert.deepEqual(after.slice(0, Math.max(0, before.length - 1)), before.slice(0, -1));
    assert.ok(owed(after) - owed(before) === 0 || owed(after) - owed(before) === LUNCH);
  }));
});

test("property: whatever is offered next counts once it is written", () => {
  fc.assert(fc.property(log, (lines) => {
    const now = (lines.at(-1)?.at ?? 0) + 60, all = shifts(lines);
    for (const kind of open(all, now)) {
      const next = shifts([...lines, { kind, about: null, at: now }]);
      assert.notDeepEqual(next, all);
      assert.ok(!open(next, now).includes(kind));
    }
  }));
});

test("property: every line has one size and reads back the same", () => {
  fc.assert(fc.property(entry, (e) => {
    assert.equal(pack(e).length, 2 + SIZE * 2);
    assert.deepEqual(unpack(pack(e)), e);
  }));
  for (const bad of ["0x", pack({ kind: "in", about: null }).replace("0x01", "0x02"), `0x0109ffff${"0".repeat(56)}`, `0x010105a0${"0".repeat(56)}`]) assert.equal(unpack(bad), null);
});
