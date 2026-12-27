// The sample's contract behaves as the real one: the same refusals, the same money.
import assert from "node:assert/strict";
import { test } from "node:test";
import { UNIT } from "../domain/cash.ts";
import { ChainError } from "./errors.ts";
import { FakeContract } from "./fake.ts";
import * as x from "./minute.ts";

const [LINA, THEO, ANA] = ["0x00000000000000000000000000000000000a0a01", "0x0000000000000000000000000000000000be0e02", "0x000000000000000000000000000000000000c103"];
const TERMS = { name: "Lina Duarte", about: "Portuguese", rate: UNIT, free: 2, every: 10, walkIn: false };
const KEY = `0x${"01".repeat(32)}`;
const desk = (terms = {}) => new FakeContract(x.rules, 1_797_000_000).fund(THEO, 40n * UNIT).fund(ANA, 40n * UNIT).as(LINA).run(x.openPageCall({ ...TERMS, ...terms }, "Lina", KEY));
const why = async (p: Promise<unknown>) => { try { await p; return null; } catch (e) { return e instanceof ChainError ? (e.failure.code === "reverted" ? e.failure.name : e.failure.code) : e; } };

test("a call from the ask to the receipt, as each side reads it", async () => {
  const c = desk().as(THEO);
  const page = await x.readPage(c, 1);
  assert.deepEqual([page.owner, page.terms.rate, page.people[0]?.name], [LINA, UNIT, "Lina"]);
  c.run(x.askCall(c, 1, page.version, 15n * UNIT, "0x01")).as(LINA).run(x.readyCall(1)).as(THEO).run(x.startCall(1)).advance(16 * 60);
  assert.equal(await c.cash(), 25n * UNIT);
  c.run(x.stopCall(1)); // it stood still at 12
  const [a] = await x.asksBy(c, THEO);
  assert.deepEqual([a?.state, a?.mins, a?.paid, a?.who, a?.sealed], ["over", 12, 10n * UNIT, LINA, "0x"]);
  assert.equal(await c.cash(), 30n * UNIT);
  assert.equal(await c.as(LINA).cash(), 10n * UNIT);
  assert.equal((await x.asksOf(c, 1)).length, 1);
  assert.equal((await x.pagesOf(c, LINA)).length, 1);
});

test("what the approval hides from the dry run is asked by reading", async () => {
  const c = desk();
  const check = (limit: bigint, version = 1) => why(x.askCall(c, 1, version, limit, "0x").precheck!());
  assert.equal(await check(5n * UNIT), "OwnPage");
  c.as(THEO);
  assert.equal(await check(5n * UNIT), null);
  assert.equal(await check(5n * UNIT, 2), "Changed");
  assert.equal(await check(1n), "BadAmount");
  assert.equal(await why(x.keepOnCall(c, 1, UNIT).precheck!()), "NoAsk");
  c.as(LINA).run(x.setOpenCall(1, false)).as(THEO);
  assert.equal(await check(5n * UNIT), "PageClosed");
  const room = desk({ walkIn: true, free: 0, every: 30 }).as(THEO);
  room.run(x.askCall(room, 1, 1, 30n * UNIT, "0x")).as(ANA);
  assert.equal(await why(x.askCall(room, 1, 1, 30n * UNIT, "0x").precheck!()), "InUse");
  room.advance(45 * 60);
  assert.equal(await why(x.askCall(room, 1, 1, 30n * UNIT, "0x").precheck!()), null);
});

test("a missing page or ask is refused by name", async () => {
  const c = desk();
  assert.equal(await why(x.readPage(c, 9)), "NoPage");
  assert.equal(await why(x.readAsks(c, [9])), "NoAsk");
  assert.deepEqual(await x.readAsks(c, []), []);
});
