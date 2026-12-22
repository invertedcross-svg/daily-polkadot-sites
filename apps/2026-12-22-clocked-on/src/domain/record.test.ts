import assert from "node:assert/strict";
import { before, test } from "node:test";
import fc from "fast-check";
import { FakeContract } from "../chain/fake.ts";
import { readChain, readLog, rules, writeCall, type Log, type LogState } from "../chain/log.ts";
import { DEVON, DEVON_SEED, MARISOL, NAMES, PERIOD, sample, SECRET, ZONE } from "../demo/sample.ts";
import { openStage } from "../demo/scenario.ts";
import { check, inPeriod, parseHours } from "./payday.ts";
import { checkRecord, fromFile, makeRecord, openRecord, parseRecord, reach, sealRecord, toFile, type Record } from "./record.ts";
import { keyOf, unseal, type Sealed } from "./seal.ts";
import { shifts, worked, type Entry } from "./shifts.ts";
import { addressOf, isYes, sayYes, sayYesAs, withTrueYes } from "./yes.ts";
import { getPublicKey, secretFromSeed, sign } from "@scure/sr25519";
import { bytesToHex, stringToBytes, concat } from "viem";

let contract: FakeContract<LogState>, log: Log, record: Record;
before(async () => {
  contract = openStage(sample, "payday", 0).contract;
  log = await readLog(contract, SECRET);
  record = makeRecord({ ...log, who: MARISOL, secret: SECRET, name: NAMES.marisol, zone: ZONE, period: PERIOD })!;
});
const chain = () => readChain(contract, record);

test("the stub that says 80 hours is 3 h 30 short, and the record shows all ten shifts", async () => {
  assert.deepEqual((({ log: l, missing, lunches }) => [l, missing, lunches])(check(shifts(log.lines), PERIOD, 480, 80 * 60)), [83 * 60 + 30, 210, 7]);
  const opened = checkRecord(record, await chain());
  assert.equal(opened.fault, null);
  assert.deepEqual([opened.shifts.length, opened.shifts.filter(worked).length], [10, 7]);
});

test("the check never blames a stub for more than the lunches", () => {
  const all = shifts(log.lines), missing = (stub: number | null) => check(all, PERIOD, 480, stub).missing;
  assert.deepEqual([missing(null), missing(83.5 * 60), missing(90 * 60), missing(82 * 60), missing(60)], [210, 0, 0, 90, 210]);
  assert.deepEqual(check(all, { start: 0, end: 1 }, 480, null), { shifts: [], log: 0, missing: 0, lunches: 0 });
  assert.deepEqual(["80", "83.5", "83:30", " 80 h", "80 hours", "", "x", "8:60", "0", "999", "-1"].map(parseHours), [4800, 5010, 5010, 4800, 4800, null, null, null, null, null, null]);
});

test("the keys in a record open its own lines and no others", () => {
  const other = log.sealed.filter((_, i) => i < record.from || i >= record.from + record.lines.length);
  assert.ok(other.length > 20);
  for (const line of other) for (const key of record.keys) assert.equal(unseal(line.body, key), null);
});

test("a changed, dropped or swapped day is found, and so is one left out at the edge", async () => {
  const c = await chain();
  const fault = (r: Partial<Record>) => checkRecord({ ...record, ...r }, c).fault;
  const lines = record.lines, keys = record.keys;
  assert.equal(fault({ lines: lines.map((l, i) => (i === 4 ? { ...l, at: l.at - 60 } : l)) }), "changed");
  assert.equal(fault({ lines: lines.filter((_, i) => i !== 4), keys: keys.filter((_, i) => i !== 4) }), "changed");
  assert.equal(fault({ keys: keys.map((k, i) => (i === 4 ? keys[5]! : k)) }), "shut");
  const short = { ...record, lines: lines.slice(0, -3), keys: keys.slice(0, -3) };
  assert.equal(checkRecord(short, await readChain(contract, short)).fault, "left-out");
  const lateStart = { ...record, from: record.from + 3, before: lines[2]!.print, lines: lines.slice(3), keys: keys.slice(3) };
  assert.equal(checkRecord(lateStart, await readChain(contract, lateStart)).fault, "left-out");
  // Without the network a copy can only answer for itself.
  assert.equal(checkRecord(short, null).fault, null);
});

test("a log made up on another account's name does not match the network", async () => {
  const other = new FakeContract(rules, PERIOD.start).as(MARISOL);
  for (let i = 0; i < 40; i++) other.advance(3600).run(writeCall(i, { kind: i % 2 ? "no-lunch" : "in", about: null, yes: null }, MARISOL, SECRET));
  const l = await readLog(other, SECRET);
  const fake = makeRecord({ ...l, who: MARISOL, secret: SECRET, name: "M", zone: ZONE, period: { start: PERIOD.start, end: PERIOD.start + 86_400 } })!;
  assert.equal(checkRecord(fake, await readChain(contract, fake)).fault, "differs");
});

test("property: a record holds every line written in its dates, whatever the log", () => {
  const step = fc.tuple(fc.constantFrom<Entry["kind"]>("in", "no-lunch", "got-lunch", "out"), fc.integer({ min: 60, max: 60_000 }));
  fc.assert(fc.property(fc.array(step, { minLength: 1, maxLength: 25 }), fc.nat(600_000), fc.integer({ min: 1, max: 400_000 }), (steps, start, length) => {
    const c = new FakeContract(rules, 1000).as(MARISOL);
    steps.forEach(([kind, gap], i) => c.advance(gap).run(writeCall(i, { kind, about: null, yes: null }, MARISOL, SECRET)));
    const sealed = c.peek<Sealed[]>("linesOf", [MARISOL, 0, 60]);
    const lines = sealed.map((s, index) => ({ ...unseal(s.body, keyOf(SECRET, MARISOL, index))!, at: s.at, index }));
    const period = { start, end: start + length };
    const r = makeRecord({ sealed, lines, who: MARISOL, secret: SECRET, name: "M", zone: ZONE, period });
    if (!r) return assert.equal(reach(lines, period), null);
    const end = r.from + r.lines.length;
    const got = checkRecord(r, { before: sealed[r.from - 1] ?? null, lines: sealed.slice(r.from, end), after: sealed[end] ?? null });
    assert.equal(got.fault, null);
    assert.deepEqual(got.shifts.map((s) => s.at), inPeriod(shifts(lines), period).map((s) => s.at));
  }), { numRuns: 60 });
});

test("a record survives sealing and saving, and junk is refused", () => {
  const key = keyOf(SECRET, MARISOL, 999);
  assert.deepEqual(openRecord(sealRecord(record, key), key), record);
  assert.equal(openRecord(sealRecord(record, key), keyOf(SECRET, MARISOL, 998)), null);
  assert.deepEqual(fromFile(toFile(record, "Mon: no lunch")), record);
  for (const junk of ["", "{}", "null", JSON.stringify({ ...record, zone: "Nowhere/Here" }), JSON.stringify({ ...record, keys: [] }), JSON.stringify({ ...record, start: PERIOD.end })]) assert.equal(parseRecord(junk), null);
  fc.assert(fc.property(fc.string(), (s) => { assert.equal(fromFile(s), null); }));
});

test("a yes fits one lunch, one name and one account", () => {
  const lunch = { who: MARISOL, index: 3, print: log.sealed[3]!.print };
  const yes = sayYes(lunch, " Devon  Clarke ", DEVON_SEED)!;
  assert.equal(yes.name, "Devon Clarke");
  assert.ok(isYes(lunch, yes));
  for (const l of [{ ...lunch, index: 4 }, { ...lunch, print: log.sealed[4]!.print }, { ...lunch, who: `0x${"01".repeat(20)}` }]) assert.ok(!isYes(l, yes));
  assert.ok(!isYes(lunch, { ...yes, name: "Someone Else" }));
  assert.ok(!isYes(lunch, { ...yes, sig: "0x00" }));
  assert.equal(sayYes(lunch, "  ", DEVON_SEED), null);
});

test("an account's yes fits one lunch and name, as the app signs it, and never her own account", async () => {
  const lunch = { who: MARISOL, index: 3, print: log.sealed[3]!.print };
  const secret = secretFromSeed(DEVON_SEED), key = getPublicKey(secret);
  const app = { key, sign: async (b: Uint8Array) => sign(secret, concat([stringToBytes("<Bytes>"), b, stringToBytes("</Bytes>")])) };
  for (const by of [DEVON, app]) {
    const yes = (await sayYesAs(lunch, "Devon Clarke", by))!;
    assert.ok(yes.account && isYes(lunch, yes));
    assert.ok(!isYes({ ...lunch, index: 4 }, yes) && !isYes(lunch, { ...yes, name: "Someone Else" }));
    const { account: _, ...bare } = yes;
    assert.ok(!isYes(lunch, bare)); // one kind can't pass for the other
  }
  assert.ok(!isYes(lunch, { ...sayYes(lunch, "Devon", DEVON_SEED)!, account: true }));
  assert.equal(await sayYesAs({ ...lunch, who: addressOf(bytesToHex(key)) }, "Marisol", DEVON), null);
});

test("Devon's yes stands in the stub's weeks and on Monday and Thursday, and a false one is dropped", async () => {
  assert.deepEqual(checkRecord(record, await chain()).shifts.map((s) => s.backed?.name ?? null), [null, null, null, NAMES.devon, null, null, null, NAMES.devon, null, null]);
  const week = shifts(log.lines).slice(15);
  assert.deepEqual(week.map((s) => s.backed?.name ?? null), [NAMES.devon, null, null, NAMES.devon, null]);
  const carrier = log.lines.findIndex((l) => l.yes && l.at > PERIOD.end);
  const forged = log.lines.map((l, i) => (i === carrier ? { ...l, yes: { ...l.yes!, name: "Someone Else" } } : l));
  assert.deepEqual(shifts(withTrueYes(forged, MARISOL, log.sealed)).slice(15).map((s) => s.backed?.name ?? null), [null, null, null, NAMES.devon, null]);
});

test("a wrong tap is put right once, both answers stay, and payroll gets both", async () => {
  const c = openStage(sample, "payday", 0).contract;
  const before = await readLog(c, SECRET);
  const lunch = shifts(before.lines)[8]!.lunch!; // Thursday, December 3, which Devon backs up
  const say = (kind: Entry["kind"], fixes: number, n: number) => c.advance(60).run(writeCall(before.sealed.length + n, { kind, about: null, yes: null, fixes }, MARISOL, SECRET));
  say("got-lunch", lunch.index, 0);
  say("no-lunch", lunch.index, 1); // a second change does nothing
  const after = await readLog(c, SECRET);
  const day = shifts(after.lines)[8]!;
  assert.deepEqual([day.lunch!.kind, day.lunch!.at, day.fixed!.at, day.backed], ["got-lunch", lunch.at, after.lines.at(-2)!.at, null]);
  assert.equal(after.lines[lunch.index]!.kind, "no-lunch");
  // A record of that pay period reaches on to the change, so it can't be left out by accident.
  const r = makeRecord({ ...after, who: MARISOL, secret: SECRET, name: NAMES.marisol, zone: ZONE, period: PERIOD })!;
  const opened = checkRecord(r, await readChain(c, r));
  assert.equal(opened.fault, null);
  assert.deepEqual([opened.shifts.length, opened.shifts.filter(worked).length, opened.shifts.filter((s) => s.fixed).length], [10, 6, 1]);
});
