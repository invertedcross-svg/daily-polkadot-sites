import { test } from "node:test";
import assert from "node:assert/strict";
import fc from "fast-check";
import { buildDemo, demoThursday, demoSaturday, demoClose, DEMO_CLOCK, DEMO_WEEK } from "../demo.ts";
import {
  bakeSource, bakerEvents, bakerOptions, canRefund, cleanAlt, decideBaker, decideRegular, decideSpares, doughText, loadMemory, optionsText,
  prune, readMessage, regularEvents, regularOptions, roomOfSource, usualSource, type RegularCtx,
} from "./logic.ts";

const items = [{ name: "Country loaf" }, { name: "Seeded rye" }, { name: "Olive and rosemary" }, { name: "Bun box" }];

async function regular(d: ReturnType<typeof buildDemo>, who: string): Promise<RegularCtx> {
  const c = d.club;
  const u = (await c.usualsOf(who))[0];
  return { v: await c.week(d.bakery.id, DEMO_WEEK), u, allowance: await c.allowance(who), now: c.now(), clock: DEMO_CLOCK };
}

test("room sources round-trip, and nothing else parses", () => {
  assert.deepEqual(roomOfSource(usualSource(7)), { kind: "usual", bakery: 7 });
  assert.deepEqual(roomOfSource(bakeSource(12)), { kind: "bake", bakery: 12 });
  assert.equal(roomOfSource("the-usual/home"), null);
  assert.equal(roomOfSource("pens-down/quiz/1"), null);
  fc.assert(fc.property(fc.integer({ min: 0, max: 999_999_999 }), (n) => roomOfSource(usualSource(n))?.bakery === n));
});

test("a typed number picks what the room last showed", () => {
  const opts = [{ id: "skip:7", title: "Skip this week" }, { id: "spares", title: "Add a spare loaf" }];
  assert.deepEqual(readMessage("1", opts, items), { kind: "option", option: opts[0] });
  assert.deepEqual(readMessage(" 2 ", opts, items), { kind: "option", option: opts[1] });
  assert.deepEqual(readMessage("3", opts, items), { kind: "noOption", n: 3 });
  assert.deepEqual(readMessage("skip", opts, items), { kind: "option", option: opts[0] });
  assert.deepEqual(readMessage("help", opts, items), { kind: "help" });
  assert.deepEqual(readMessage("lovely, thanks", opts, items), { kind: "unknown" });
});

test("spares in words find the item by the start of its name", () => {
  assert.deepEqual(readMessage("spare 1 rye", [], items), { kind: "spare", qty: [0, 1, 0, 0] });
  assert.deepEqual(readMessage("add 2 country", [], items), { kind: "spare", qty: [2, 0, 0, 0] });
  assert.deepEqual(readMessage("Spare an olive", [], items), { kind: "spare", qty: [0, 0, 1, 0] });
  assert.deepEqual(readMessage("spare 2 bun boxes", [], items), { kind: "spare", qty: [0, 0, 0, 2] });
  assert.equal(readMessage("spare 40 rye", [], items).kind, "unknown");
  assert.equal(readMessage("spare 1 baguette", [], items).kind, "unknown");
});

test("options are numbered lines, and the chat list line is clean", () => {
  assert.equal(optionsText("Hi", [{ id: "a", title: "One" }, { id: "b", title: "Two" }]), "Hi\n\nReply with a number:\n1. One\n2. Two");
  assert.equal(optionsText("Hi", []), "Hi");
  fc.assert(fc.property(fc.string({ maxLength: 300 }), (s) => { const a = cleanAlt(s); return a.length <= 100 && !/[\u0000-\u001f\u202a-\u202e]/.test(a); }));
});

test("memory loads only what it recognises, and old posts are pruned", () => {
  assert.deepEqual(loadMemory(null).rooms, {});
  const m = loadMemory({ v: 1, rooms: { a: "r1", b: 4 }, posted: { k: 10, j: "x" }, seen: {}, offers: { r1: [{ id: "x", title: "X" }], r2: [1] } });
  assert.deepEqual(m.rooms, { a: "r1" });
  assert.deepEqual(m.posted, { k: 10 });
  assert.deepEqual(Object.keys(m.offers), ["r1"]);
  assert.deepEqual(prune({ ...m, posted: { old: 0, fresh: 100 * 86_400 } }, 100 * 86_400).posted, { fresh: 100 * 86_400 });
});

test("Mira's room on Wednesday: her usual is on, and she can skip or add a spare", async () => {
  const d = buildDemo();
  const x = await regular(d, d.who.mira);
  const ev = regularEvents(x);
  assert.match(ev[0].text, /Your usual at Small Hours Bakery: 1 country loaf every week, up to \$12/);
  assert.match(ev[1].text, /This week: 1 country loaf for \$12, bought Thursday at 8 pm unless you skip\. Pickup Saturday 26 Dec, 9 to 11 am\./);
  assert.deepEqual(regularOptions(x, false).map((o) => o.id), [`skip:${DEMO_WEEK}`, "spares", "page"]);
  const skip = decideRegular({ id: `skip:${DEMO_WEEK}`, title: "" }, x);
  assert.equal(skip.kind, "call");
  if (skip.kind === "call") assert.deepEqual(skip.call, { fn: "skip", usual: x.u.id, week: DEMO_WEEK, on: true });
});

test("June's room says she's skipping, and offers to buy after all", async () => {
  const d = buildDemo();
  const x = await regular(d, d.who.june);
  assert.ok(regularEvents(x).some((e) => /You're skipping the week of 26 Dec/.test(e.text)));
  assert.equal(regularOptions(x, false)[0].id, `unskip:${DEMO_WEEK}`);
});

test("spares are checked against what's left", async () => {
  const d = buildDemo();
  const x = await regular(d, d.who.mira);
  const ok = decideSpares([0, 1, 0, 0], x);
  assert.equal(ok.kind, "call");
  if (ok.kind === "call") assert.match(ok.asking, /Approve \$13/);
  const none = decideSpares([0, 0, 0, 1], x);
  assert.deepEqual(none, { kind: "say", text: "The Bun box is sold out this week." });
  const few = decideSpares([0, 0, 3, 0], x);
  assert.deepEqual(few, { kind: "say", text: "Only 1 left of the Olive and rosemary." });
});

test("after Thursday's run: receipts for the regulars, a missed week for Leo, the final list for Ines", async () => {
  const d = buildDemo();
  await demoThursday(d);
  const mira = regularEvents(await regular(d, d.who.mira));
  const receipt = mira.find((e) => e.key.includes("bought"));
  assert.ok(receipt);
  assert.match(receipt.text, /^Receipt: 1 country loaf, \$12, bought at the cutoff\. Pickup Saturday 26 Dec, 9 to 11 am\./);
  assert.ok(receipt.notify);
  const leo = regularEvents(await regular(d, d.who.leo));
  assert.ok(leo.some((e) => /Not bought this week: your allowance or your CASH couldn't cover \$12/.test(e.text)));
  const v = await d.club.week(d.bakery.id, DEMO_WEEK);
  const ines = bakerEvents({ v, now: d.club.now(), clock: DEMO_CLOCK });
  const list = ines.find((e) => e.key.includes("list"));
  assert.ok(list);
  assert.match(list.text, /57 items to bake: 31 country loaves, 12 seeded rye, 8 olive and rosemary, 6 bun boxes\. \$736 held\. 1 usual couldn't pay\./);
  assert.match(doughText(v), /country loaf, 28\.5 kg in 2 mixes \(16 and 15\)/);
  assert.deepEqual(bakerOptions({ v, now: d.club.now(), clock: DEMO_CLOCK }).map((o) => o.id), [`baked:${DEMO_WEEK}`, "list", "page"]);
});

test("before the run, Ines's room offers the run itself, with the count", async () => {
  const d = buildDemo();
  const { cutoff } = await import("../domain/club.ts");
  d.club.setNow(cutoff(d.bakery, DEMO_WEEK) + 60);
  const v = await d.club.week(d.bakery.id, DEMO_WEEK);
  const x = { v, now: d.club.now(), clock: DEMO_CLOCK };
  const ev = bakerEvents(x);
  assert.ok(ev.some((e) => /Orders closed\. 32 usuals to buy, \$710 in all; 1 skipped\. Reply 1 to run them\./.test(e.text)));
  const opts = bakerOptions(x);
  assert.equal(opts[0].title, "Buy this week's usuals (32)");
  const run = decideBaker(opts[0], x);
  assert.equal(run.kind, "call");
  if (run.kind === "call" && run.call.fn === "buyUsuals") assert.equal(run.call.ids.length, 32);
});

test("Saturday: out of the oven reaches the regulars; after pickup Ines can collect $736", async () => {
  const d = buildDemo();
  await demoThursday(d);
  await demoSaturday(d);
  const mira = await regular(d, d.who.mira);
  assert.ok(regularEvents(mira).some((e) => e.text === "Out of the oven. Pickup Saturday 26 Dec, 9 to 11 am."));
  assert.ok(regularOptions(mira, false).some((o) => o.id === `here:${DEMO_WEEK}`));
  await demoClose(d);
  const v = await d.club.week(d.bakery.id, DEMO_WEEK);
  assert.equal(v.week.paidOut, true);
  assert.equal(v.handedOver.includes(d.who.kofi), false);
});

test("a cancelled week offers every regular their money back, once", async () => {
  const d = buildDemo();
  await demoThursday(d);
  d.club.apply({ fn: "cancelWeek", bakery: d.bakery.id, week: DEMO_WEEK }, d.who.ines);
  const x = await regular(d, d.who.mira);
  assert.equal(canRefund(x.v, d.who.mira, x.now), true);
  assert.ok(regularEvents(x).some((e) => /cancelled the bake .* Your \$12 is yours to take back\./.test(e.text)));
  assert.equal(regularOptions(x, false)[0].id, `refund:${DEMO_WEEK}`);
  assert.equal(regularOptions(x, true).some((o) => o.id.startsWith("refund")), false);
});

test("every event key is unique within a room, for any moment of the week", async () => {
  const d = buildDemo();
  const { pickupStart, WEEK } = await import("../domain/club.ts");
  const start = pickupStart(d.bakery, DEMO_WEEK) - WEEK;
  await fc.assert(fc.asyncProperty(fc.integer({ min: 0, max: WEEK + 4 * 3600 }), async (dt) => {
    d.club.setNow(start + dt);
    const x = await regular(d, d.who.theo);
    const keys = regularEvents(x).map((e) => e.key);
    assert.equal(new Set(keys).size, keys.length);
    const b = bakerEvents({ v: x.v, now: x.now, clock: DEMO_CLOCK }).map((e) => e.key);
    assert.equal(new Set(b).size, b.length);
  }), { numRuns: 40 });
});
