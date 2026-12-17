import { test } from "node:test";
import assert from "node:assert/strict";
import { accountForms, fundAccount, scanGovernance, spendAmount, submittedAfter, type GovReader } from "./governance.ts";

const FUND = "0x1234567890abcdef1234567890abcdef12345678";
const OTHER = "0x9999999999999999999999999999999999999999";

function reader(refs: Record<number, unknown>, preimages: Record<string, Uint8Array>, decoded: Record<string, unknown>, spends: { keyArgs: [number]; value: unknown }[] = []): GovReader {
  const keys = Object.keys(refs).map(Number);
  return {
    query: {
      Referenda: {
        ReferendumCount: { getValue: async () => (keys.length ? Math.max(...keys) + 1 : 0) },
        ReferendumInfoFor: { getValue: async (i: number) => refs[i] },
      },
      Preimage: { PreimageFor: { getValue: async ([h]: [unknown, number]) => preimages[String(h)] } },
      Treasury: { Spends: { getEntries: async () => spends } },
    },
    decode: async (b) => decoded[Array.from(b).join(",")] ?? null,
  };
}

const ongoing = (hash: string, submitted: number) => ({
  type: "Ongoing",
  value: { track: 32, proposal: { type: "Lookup", value: { hash, len: 40 } }, submitted, tally: { ayes: 5n, nays: 1n } },
});

test("the fund account is the h160 then twelve 0xEE bytes", () => {
  const a = fundAccount(FUND);
  assert.equal(a.length, 32);
  assert.equal(a[0], 0x12);
  assert.equal(a[19], 0x78);
  assert.ok(a.slice(20).every((x) => x === 0xee));
  assert.ok(accountForms(FUND).length >= 3);
});

test("a spend to the fund is found, with its amount and whether it came after the fund", async () => {
  const forFund = new Uint8Array([1, 2, ...fundAccount(FUND)]);
  const forOther = new Uint8Array([1, 2, ...fundAccount(OTHER)]);
  const spend = (who: string) => ({ type: "Treasury", value: { type: "spend", value: { amount: 60_000_000_000n, beneficiary: { type: "V4", value: { location: {}, account: { interior: { X1: [{ AccountId32: { id: "0x" + Buffer.from(fundAccount(who)).toString("hex") } }] } } } } } } });
  const r = reader(
    { 0: ongoing("a", 100), 1: ongoing("b", 50), 2: { type: "TimedOut", value: [77, null, null] } },
    { a: forFund, b: forOther },
    { [Array.from(forFund).join(",")]: spend(FUND), [Array.from(forOther).join(",")]: spend(OTHER) },
  );
  const g = await scanGovernance(r, FUND, 80, 0);
  assert.equal(g.total, 3);
  assert.equal(g.looked, 3);
  assert.equal(g.proposals.length, 1);
  const p = g.proposals[0];
  assert.equal(p.index, 0);
  assert.equal(p.amount, 60_000_000_000n);
  assert.equal(p.call, "Treasury.spend");
  assert.equal(p.afterFund, true);
  assert.equal(g.noted?.index, 0);
});

test("a proposal submitted before the fund existed is marked so", async () => {
  const bytes = new Uint8Array([...fundAccount(FUND)]);
  const g = await scanGovernance(reader({ 0: ongoing("a", 10) }, { a: bytes }, {}), FUND, 80, null);
  assert.equal(g.proposals.length, 1);
  assert.equal(g.proposals[0].afterFund, false);
  assert.equal(g.proposals[0].amount, null);
});

test("finished referenda keep only their end block and never claim the fund", async () => {
  const g = await scanGovernance(reader({ 0: { type: "Approved", value: [500, null, null] } }, {}, {}), FUND, 80, 0);
  assert.equal(g.proposals.length, 0);
  assert.equal(g.noted?.status, "approved");
  assert.equal(g.noted?.ended, 500);
});

test("treasury spends are matched by beneficiary", async () => {
  const spends = [
    { keyArgs: [3] as [number], value: { amount: 7n, beneficiary: { id: "0x" + Buffer.from(fundAccount(FUND)).toString("hex") }, status: { type: "Pending" } } },
    { keyArgs: [4] as [number], value: { amount: 9n, beneficiary: { id: "0x" + Buffer.from(fundAccount(OTHER)).toString("hex") }, status: { type: "Pending" } } },
  ];
  const g = await scanGovernance(reader({}, {}, {}, spends), FUND, 0, null);
  assert.deepEqual(g.spends.map((s) => s.index), [3]);
});

test("spendAmount looks inside batches", () => {
  const inner = { type: "Treasury", value: { type: "spend", value: { amount: 3n, beneficiary: { id: Buffer.from(fundAccount(FUND)).toString("hex") } } } };
  const batch = { type: "Utility", value: { type: "batch_all", value: { calls: [{ type: "System", value: { type: "remark", value: {} } }, inner] } } };
  assert.equal(spendAmount(batch, accountForms(FUND)), 3n);
});

test("a referendum is placed before or after the fund by time, since Referenda counts relay blocks", () => {
  const clock = { relayNow: 2_416_300, nowSec: 1_800_000_000, createdAt: 1_800_000_000 - 7_200 };
  assert.equal(submittedAfter(2_416_268, clock), true); // about 3 minutes ago, fund made 2 hours ago
  assert.equal(submittedAfter(2_416_300 - 3_600, clock), false); // 6 hours ago
  assert.equal(submittedAfter(2_416_300 - 1_200, clock), null); // within a minute of the fund
});
