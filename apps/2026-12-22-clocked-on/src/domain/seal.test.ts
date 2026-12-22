import assert from "node:assert/strict";
import { test } from "node:test";
import fc from "fast-check";
import { bytesToHex, stringToBytes, type Hex } from "viem";
import { brokenAt, fitName, keyOf, NAME, openLog, pack, printOf, seal, SIZE, START, unpack, unseal, type Sealed } from "./seal.ts";
import { isLunch, KINDS, type Entry } from "./shifts.ts";

const WHO = "0x00000000000000000000000000000000004b0a01";
const SECRET = new Uint8Array(32).fill(7);
const bytes = (n: number) => fc.uint8Array({ minLength: n, maxLength: n }).map((b) => bytesToHex(b));
const name = fc.string({ unit: "grapheme", minLength: 1, maxLength: 40 }).map((s) => fitName(s) || "Devon");
const entry: fc.Arbitrary<Entry> = fc.record({
  kind: fc.constantFrom(...KINDS), about: fc.option(fc.integer({ min: 0, max: 4_000_000_000 }).map((m) => m * 60)),
  yes: fc.option(fc.tuple(fc.record({ name, key: bytes(32), sig: bytes(64) }, { noNullPrototype: true }), fc.boolean()).map(([y, account]) => (account ? { ...y, account: true as const } : y))),
}, { noNullPrototype: true }).chain((e) => fc.boolean().map((held): Entry => (!isLunch(e.kind) ? { ...e, about: null } : held && e.about !== null ? { ...e, held: true } : e))).chain((e) => fc.option(fc.nat(100_000)).map((fixes): Entry => (fixes === null || e.kind === "out" ? e : { kind: e.kind, about: null, yes: e.yes, fixes })));
/** A log as the contract would hold it. */
const written = (entries: readonly Entry[]): Sealed[] => {
  let last: Hex = START;
  return entries.map((e, i) => { const at = 1000 + i * 60, body = seal(e, keyOf(SECRET, WHO, i)); last = printOf(last, WHO, i, at, body); return { at, print: last, body }; });
};

test("the page and the contract make the same print", () => {
  // The same numbers are in contracts/test/ShiftLog.t.sol, test_printMatchesThePage.
  const body = bytesToHex(Uint8Array.from({ length: 192 }, (_, i) => i));
  assert.equal(printOf(START, WHO, 0, 1_795_410_000, body), "0x78e55391bcb587e3ff111e25b51f32f103d4a01e80da6a63aef4c78ea057ec63");
});

test("property: every line has one size, and only its own key opens it", () => {
  fc.assert(fc.property(entry, fc.nat(1000), fc.nat(1000), (e, i, j) => {
    const body = seal(e, keyOf(SECRET, WHO, i));
    assert.equal(body.length, 2 + SIZE * 2);
    assert.deepEqual(unseal(body, keyOf(SECRET, WHO, i)), e);
    if (i !== j) assert.equal(unseal(body, keyOf(SECRET, WHO, j)), null);
  }));
});

test("property: a sealed line with any byte changed does not open", () => {
  fc.assert(fc.property(entry, fc.integer({ min: 0, max: SIZE - 1 }), fc.integer({ min: 1, max: 255 }), (e, at, flip) => {
    const key = keyOf(SECRET, WHO, 0), b = Buffer.from(seal(e, key).slice(2), "hex");
    b[at]! ^= flip;
    assert.equal(unseal(bytesToHex(b), key), null);
  }));
});

test("property: change, drop, repeat or swap any line and the check says so", () => {
  fc.assert(fc.property(fc.array(entry, { minLength: 2, maxLength: 12 }), fc.nat(), fc.constantFrom("time", "body", "drop", "repeat", "swap"), (entries, n, how) => {
    const log = written(entries);
    assert.equal(brokenAt(WHO, 0, START, log), -1);
    const i = n % (log.length - 1), bad = [...log];
    if (how === "time") bad[i] = { ...log[i]!, at: log[i]!.at + 1 };
    if (how === "body") bad[i] = { ...log[i]!, body: log[i + 1]!.body };
    if (how === "drop") bad.splice(i, 1);
    if (how === "repeat") bad.splice(i, 0, log[i]!);
    if (how === "swap") [bad[i], bad[i + 1]] = [log[i + 1]!, log[i]!];
    assert.ok(brokenAt(WHO, 0, START, bad) >= 0);
  }), { numRuns: 60 });
});

test("another phone's secret opens nothing, and says how much is shut", () => {
  const log = written([{ kind: "in", about: null, yes: null }, { kind: "no-lunch", about: 60, yes: null }]);
  assert.deepEqual(openLog(log, WHO, SECRET), { shut: 0, lines: [{ kind: "in", about: null, yes: null, at: 1000, index: 0 }, { kind: "no-lunch", about: 60, yes: null, at: 1060, index: 1 }] });
  assert.deepEqual(openLog(log, WHO, new Uint8Array(32)), { shut: 2, lines: [] });
});

test("a name is cut between letters, to fit", () => {
  assert.equal(fitName("  Devon \n Clarke "), "Devon Clarke");
  assert.equal(fitName("é".repeat(40)), "é".repeat(NAME / 2));
  assert.equal(fitName("\u0000 "), "");
  fc.assert(fc.property(fc.string({ unit: "binary" }), (s) => { assert.ok(stringToBytes(fitName(s)).length <= NAME); assert.equal(fitName(fitName(s)), fitName(s)); }));
});

test("bytes that pack() did not write are refused", () => {
  const good = pack({ kind: "in", about: null, yes: null });
  const bad = (at: number, v: number) => { const b = good.slice(); b[at] = v; return b; };
  assert.deepEqual(unpack(good), { kind: "in", about: null, yes: null });
  for (const b of [bad(0, 2), bad(1, 4), bad(2, 0), bad(6, 1), bad(6, 2), bad(7, 1), bad(7, 2), bad(7, 3), good.slice(1)]) assert.equal(unpack(b), null);
});
