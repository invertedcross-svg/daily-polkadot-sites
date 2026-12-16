import { test } from "node:test";
import assert from "node:assert/strict";
import { invite } from "../domain/crypto.ts";
import { DAY } from "../domain/job.ts";
import { callFor } from "./calls.ts";
import { loadView } from "./load.ts";
import { KeyRing } from "./keys.ts";
import { ANA, LINK, MARCO, MemKV, CASH, world } from "../test/fixtures.ts";

const TZ = "Europe/Malta";

test("the invitee sees the job's words and one clear way to start", async () => {
  const { chain, id, marco } = await world();
  chain.as(MARCO);
  const v = (await loadView(chain, id, marco, TZ))!;
  assert.equal(v.role, "invitee");
  assert.equal(v.title, "Logo for Harbour Street Roasters");
  assert.equal(v.freelancer, "Ana");
  assert.deepEqual(v.acts.map((a) => a.id), ["lock"]);
  assert.equal(v.acts[0].title, "Lock $600");
  assert.match(v.acts[0].words, /\$300 of it is Ana's on an on-time delivery/);
  const call = await callFor("lock", v, marco, { clientName: "Marco Ferreira", tz: "America/Toronto" });
  assert.equal(call.fn, "lock");
});

test("without the link the job is private, even its title", async () => {
  const { chain, id } = await world();
  chain.as("0x00000000000000000000000000000000000000ee");
  const v = (await loadView(chain, id, new KeyRing(new MemKV()), TZ))!;
  assert.equal(v.role, "visitor");
  assert.equal(v.title, "A private job");
  assert.equal(v.acts.length, 0);
});

test("after delivery the client holds the clock, and silence pays the freelancer", async () => {
  const { chain, id, ana, marco, deliver } = await world();
  chain.run(MARCO, { fn: "lock", id, invite: invite(LINK), note: "0x", value: CASH(600) });
  chain.advance(2 * DAY);
  chain.run(ANA, deliver);
  chain.as(MARCO);
  let v = (await loadView(chain, id, marco, TZ))!;
  assert.equal(v.role, "client");
  assert.equal(v.clock?.whose, "client");
  assert.match(v.clock!.then, /Ana is paid \$300/);
  assert.deepEqual(v.acts.map((a) => a.id), ["signOff", "askChanges"]);
  assert.deepEqual([v.money.toFreelancer, v.money.held], [CASH(300), CASH(300)]);
  chain.advance(5 * DAY + 1);
  chain.as(ANA);
  v = (await loadView(chain, id, ana, TZ))!;
  assert.equal(v.tone, "ready");
  assert.deepEqual(v.acts.map((a) => a.id), ["collect", "giveBack"]);
  const call = await callFor("collect", v, ana);
  assert.equal(call.fn, "collect");
  await assert.rejects(callFor("collect", v, marco));
});

test("the client's sealed name replaces the name the freelancer typed", async () => {
  const { chain, id, ana, marco } = await world();
  chain.as(MARCO);
  const v0 = (await loadView(chain, id, marco, TZ))!;
  const lock = await callFor("lock", v0, marco, { clientName: "Marco F.", tz: "America/Toronto" });
  chain.run(MARCO, lock);
  chain.as(ANA);
  const v = (await loadView(chain, id, ana, TZ))!;
  assert.equal(v.client, "Marco");
  assert.match(v.clock!.other ?? "", /Toronto/);
  assert.equal(v.trail.at(-1)?.text, "Marco locked the money");
});

test("a missed delivery date lets the client take the money back", async () => {
  const { chain, id, marco } = await world();
  chain.run(MARCO, { fn: "lock", id, invite: invite(LINK), note: "0x", value: CASH(600) });
  chain.advance(4 * DAY + 10);
  chain.as(MARCO);
  const v = (await loadView(chain, id, marco, TZ))!;
  assert.equal(v.tone, "back");
  assert.equal(v.acts[0].id, "reclaim");
  assert.equal(v.acts[0].money, CASH(600));
});
