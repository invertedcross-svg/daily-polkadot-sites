// The page's side of the contract, on the sample: what it reads, and that it refuses for the same reasons.
import assert from "node:assert/strict";
import { test } from "node:test";
import { NIGHT, PEOPLE, sample, song, T_2300, type Stage } from "../demo/sample.ts";
import { openStage } from "../demo/scenario.ts";
import { UNIT } from "../domain/cash.ts";
import { due } from "../domain/night.ts";
import { ChainError } from "./errors.ts";
import type { Call } from "./ports.ts";
import { addSongCall, backCall, backedIn, forgetSongs, nightsOf, notPlayedCall, readBackers, readBook, readHeld, readTonight, settleCall, startCall, takeOffCall } from "./requests.ts";

const at = (stage: Stage) => openStage(sample, stage, 0).contract;
const why = async (p: Promise<unknown>): Promise<string> => { try { await p; } catch (e) { const f = (e as ChainError).failure; return f.code === "reverted" ? f.name : f.code; } return "went through"; };

test("reading a night, one's own money and who is behind a song", async () => {
  const c = at("backed"), n = await readTonight(c, NIGHT);
  assert.deepEqual([n.name, n.place, n.player, n.songs.length], ["Nina", "The Alder Room", PEOPLE.nina, 40]);
  assert.deepEqual(await readHeld(c, NIGHT, PEOPLE.grace), [{ pile: 0, amount: 3n * UNIT, against: false, returned: false }]);
  assert.deepEqual((await readBackers(c, NIGHT, 0)).map((b) => b.name), ["Walt", "June", "Grace"]);
  assert.deepEqual([await nightsOf(c, PEOPLE.nina), await backedIn(c, PEOPLE.grace), await backedIn(c, PEOPLE.omar)], [[1], [1], []]);
  assert.equal((await readBook(c, PEOPLE.nina)).length, 40);
  assert.deepEqual(await readBook(c, PEOPLE.grace), []);
  assert.equal(await why(readTonight(c, 9)), "NoNight");
});

test("the check before an approval gives the reason the contract would give", async () => {
  const cases: [Stage, string | null, number, string][] = [
    ["ted-closed", PEOPLE.grace, 0, "NightOver"], ["start", PEOPLE.nina, 0, "OwnNight"], ["start", PEOPLE.grace, 40, "NoSong"], ["start", PEOPLE.grace, 1, "went through"],
  ];
  for (const [stage, who, s, reason] of cases) {
    const c = at(stage).as(who), call = backCall(c, NIGHT, s, UNIT, "x");
    assert.equal(await why(call.precheck!()), reason);
    assert.equal(await why(c.prepare(call)), reason);
  }
  const c = at("wrong").run(notPlayedCall(NIGHT, 0)); // Grace and Walt have undone it, so both are out tonight
  const again = backCall(c, NIGHT, song("Misty"), UNIT, "Grace");
  assert.deepEqual([await why(again.precheck!()), await why(c.prepare(again))], ["OutTonight", "OutTonight"]);
});

test("two tabs: a tap on what another tab already changed is refused before anything is signed", async () => {
  const c = at("backed");
  const off: Call = takeOffCall(NIGHT, 0);
  await c.send(await c.prepare(off));
  assert.equal(await why(c.prepare(off)), "NothingThere");
  c.as(PEOPLE.nina).run(startCall(NIGHT, 1));
  assert.equal(await why(c.prepare(startCall(NIGHT, 1))), "AlreadyStarted");
  assert.equal(await why(c.as(PEOPLE.priya).prepare(takeOffCall(NIGHT, 1))), "AlreadyStarted");
});

test("money down on a song another tab has just started lands on a new round of it, not on the paid one", async () => {
  const c = at("backed");
  const call = backCall(c, NIGHT, song("At Last"), 2n * UNIT, "Grace");
  c.as(PEOPLE.nina).run(startCall(NIGHT, 0)).as(PEOPLE.grace);
  await c.send(await c.prepare(call));
  const n = await readTonight(c, NIGHT);
  assert.deepEqual(n.stops.filter((s) => s.song === song("At Last")).map((s) => [s.state, s.total / UNIT]), [["started", 9n], ["waiting", 2n]]);
});

test("a song added while the night is open is there after the list is read again", async () => {
  const c = at("nina").run(addSongCall("Clair de Lune"));
  forgetSongs(c);
  assert.equal((await readTonight(c, NIGHT)).songs.at(-1), "Clair de Lune");
});

test("the evening ends with every dollar where it belongs", async () => {
  const c = at("nina-end"), people = Object.values(PEOPLE);
  const sum = async () => { let x = 0n; for (const who of people) x += (await c.as(who).cash())!; return x; };
  const n = await readTonight(c, NIGHT), d = due(n.stops, c.now(), n.closesAt);
  assert.equal(await sum(), BigInt(people.length) * 40n * UNIT - 38n * UNIT);
  c.as(PEOPLE.nina).run(settleCall(NIGHT, d.played, d.unplayed));
  assert.equal(await sum(), BigInt(people.length) * 40n * UNIT);
  const after = await readTonight(c, NIGHT);
  assert.deepEqual(due(after.stops, T_2300, after.closesAt), { played: [], unplayed: [], earned: 0n });
});
