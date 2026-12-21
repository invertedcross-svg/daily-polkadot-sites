import assert from "node:assert/strict";
import { test } from "node:test";
import fc from "fast-check";
import { canAdd, current, isLunch, KINDS, late, LUNCH, open, owed, shifts, worked, type Kind, type Line, type Yes } from "./shifts.ts";

const YES: Yes = { name: "Devon", key: "0x01", sig: "0x02" };
const line = (kind: Kind, at: number, about: number | null = null, yes: Yes | null = null): Line => ({ kind, at, about, yes, index: 0 });
/** Any log: kinds in any order, times that only go forward, and late lunches about any moment before now. */
const log: fc.Arbitrary<Line[]> = fc.array(fc.tuple(fc.constantFrom(...KINDS), fc.integer({ min: 1, max: 90_000 }), fc.option(fc.integer({ min: 0, max: 400_000 }))), { maxLength: 60 })
  .map((steps) => { let at = 500_000; return steps.map(([kind, gap, ago], index) => { at += gap; return { kind, at, index, yes: null, about: isLunch(kind) && ago !== null ? at - ago : null }; }); });

test("a worked lunch adds 30 minutes, and a lunch she got adds none", () => {
  assert.equal(owed(shifts([])), 0);
  assert.equal(owed(shifts([line("in", 0), line("no-lunch", 9)])), LUNCH);
  assert.equal(owed(shifts([line("in", 0), line("got-lunch", 9)])), 0);
  assert.equal(owed(shifts([line("in", 0), line("got-lunch", 9), line("no-lunch", 10)])), 0);
  assert.equal(owed(shifts([line("no-lunch", 9)])), 0);
});

test("a late lunch goes to the shift that was open then", () => {
  const [mon, tue] = [100_000, 186_400];
  const lines = [line("in", mon), line("out", mon + 30_000), line("in", tue), line("no-lunch", tue + 20_000, mon + 20_000)];
  const all = shifts(lines);
  assert.deepEqual([all.map(worked), all.map(late)], [[true, false], [true, false]]);
  assert.deepEqual(open(all, tue + 20_000), ["no-lunch", "got-lunch", "out"]);
});

test("a day she never clocked in gets its own shift, once", () => {
  const missed = line("no-lunch", 400_000, 200_000);
  const all = shifts([line("in", 100_000), missed, line("no-lunch", 400_001, 203_600), line("no-lunch", 400_002, 196_400), line("in", 400_003)]);
  assert.deepEqual(all.map((s) => [s.at, s.in === null, worked(s)]), [[100_000, false, false], [200_000, true, true], [400_003, false, false]]);
  assert.equal(owed(all), LUNCH);
});

test("a yes stands beside the last lunch she worked", () => {
  const all = shifts([line("in", 0), line("no-lunch", 9), line("out", 20, null, YES), line("in", 90_000)]);
  assert.deepEqual(all.map((s) => s.backed), [YES, null]);
  assert.deepEqual(shifts([line("in", 0, null, YES)]).map((s) => s.backed), [null]);
});

test("a shift ends with out, or when she forgot it", () => {
  const all = shifts([line("in", 0)]);
  assert.equal(current(all, 16 * 3600), all[0]);
  assert.equal(current(all, 16 * 3600 + 1), null);
  assert.deepEqual(open(all, 16 * 3600 + 1), ["in"]);
});

test("property: no shift ever counts for more than one lunch, and no missed day counts twice", () => {
  fc.assert(fc.property(log, (lines) => {
    const all = shifts(lines);
    assert.equal(all.filter((s) => s.in).length, lines.filter((l) => l.kind === "in").length);
    assert.equal(owed(all), all.filter(worked).length * LUNCH);
    const missed = all.filter((s) => !s.in).map((s) => s.at);
    missed.forEach((at, i) => { if (i) assert.ok(at - missed[i - 1]! >= 12 * 3600); });
    assert.deepEqual(all.map((s) => s.at), all.map((s) => s.at).sort((a, b) => a - b));
  }));
});

test("property: a new line never changes an answer that is there, and never adds more than one lunch", () => {
  fc.assert(fc.property(log, fc.constantFrom(...KINDS), fc.option(fc.integer({ min: 0, max: 400_000 })), (lines, kind, ago) => {
    const at = (lines.at(-1)?.at ?? 500_000) + 1;
    const before = shifts(lines), after = shifts([...lines, line(kind, at, isLunch(kind) && ago !== null ? at - ago : null)]);
    for (const s of before) if (s.lunch) assert.ok(after.some((x) => x.lunch === s.lunch));
    assert.ok([0, LUNCH].includes(owed(after) - owed(before)));
  }));
});

test("property: whatever is offered next counts once it is written", () => {
  fc.assert(fc.property(log, (lines) => {
    const now = (lines.at(-1)?.at ?? 0) + 60, all = shifts(lines);
    for (const kind of open(all, now)) {
      const next = shifts([...lines, line(kind, now)]);
      assert.notDeepEqual(next, all);
      assert.ok(!open(next, now).includes(kind));
    }
  }));
});

test("property: a late lunch is offered exactly when it would count", () => {
  fc.assert(fc.property(log, fc.integer({ min: -5000, max: 400_000 }), (lines, ago) => {
    const now = (lines.at(-1)?.at ?? 500_000) + 60;
    const added = shifts([...lines, line("no-lunch", now, now - ago)]);
    assert.equal(canAdd(lines, now - ago, now), owed(added) === owed(shifts(lines)) + LUNCH);
  }));
});
