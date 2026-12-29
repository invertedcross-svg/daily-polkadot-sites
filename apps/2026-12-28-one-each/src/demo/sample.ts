// The sample: one bakery's loaves, Saturday after Saturday, and one maker's beta keys. The same
// people, numbers and draws every run. Nobody's name shows anywhere, because the giver never sees one.

import { ChainError } from "../chain/errors.ts";
import { FakeContract } from "../chain/fake.ts";
import { collectCall, drawCall, fakeProof, giveCall, joinCall, moreCall, passCall, rules, sealCall, type World } from "../chain/gives.ts";
import { boxOf } from "../domain/codes.ts";
import { WEEK, type Offer } from "../domain/give.ts";
import { at } from "../domain/when.ts";
import type { Place } from "../ui/parts.ts";
import type { Scenario } from "./scenario.ts";

export const EXAMPLES = ["loaves", "tickets", "keys"] as const;
export type Example = (typeof EXAMPLES)[number];
const SAT = at(2027, 1, 2, 10);
export const DEALS: Record<Example, Offer & { tab: string }> = {
  loaves: { tab: "Loaves", what: "loaves", from: "Corner Bakery", place: "the side door, until 12 pm", count: 12, who: "person", closesAt: SAT, every: WEEK, shape: 0, color: 0 },
  tickets: { tab: "Tickets", what: "Friday tickets", from: "The Assembly Rooms", place: "the box office", count: 20, who: "scanned", closesAt: at(2027, 1, 7, 18), every: WEEK, shape: 1, color: 1 },
  keys: { tab: "Keys", what: "beta keys", from: "Small Hours Games", place: "", count: 5, who: "person", closesAt: at(2027, 1, 8, 12), every: 0, shape: 2, color: 2 },
};
export const CODE = "KITE-7Q2M-08XA";

const address = (n: number) => `0x${n.toString(16).padStart(40, "0")}`;
export const GIVER = address(0xba4e);
/** Someone who has never been here. */
const NEW = address(0x4e3);
const people = (from: number, to: number) => Array.from({ length: to - from }, (_, i) => address(0x1000 + from + i));
export const [LOAVES, KEYS] = [1, 2];

type C = FakeContract<World>;
const PHONE = boxOf(new Uint8Array(32).fill(7));
const join = (c: C, who: string, id: number, round: number) => c.as(who).run(joinCall(id, round, PHONE, fakeProof(who)));
const to = (c: C, t: number) => c.advance(t - c.now());
const draw = (c: C, id: number, round: number) => { c.as(GIVER).run(sealCall(id, round)).advance(12).run(drawCall(id, round)); };
const mine = (c: C, id: number, round: number, who: string) => c.peek<{ state: number; got: boolean }>("mineIn", [id, round, who]);

const first = (c: C): C => {
  to(c, at(2026, 12, 29, 9));
  const { tab: _t, ...loaves } = DEALS.loaves;
  c.as(GIVER).run(giveCall(loaves));
  for (const p of people(0, 16)) join(c.advance(3600), p, LOAVES, 1);
  to(c, SAT + 60);
  draw(c, LOAVES, 1);
  return c;
};
const missedFirst = (c: C) => people(0, 16).filter((p) => !mine(c, LOAVES, 1, p).got);
/** The first Saturday: 5 of the 12 have been handed over. */
const counter = (c: C): C => {
  first(c);
  to(c, SAT + 42 * 60);
  for (const p of people(0, 16).filter((x) => mine(c, LOAVES, 1, x).got).slice(0, 5)) c.advance(200).as(p).run(collectCall(LOAVES, 1));
  return c;
};
/** Noon: 7 loaves nobody came for. */
const unclaimed = (c: C): C => { counter(c); to(c, SAT + 2 * 3600 + 300); return c; };
/** The Wednesday after: 9 in line for the next one, 3 of them owed a turn. */
const wednesday = (c: C): C => {
  first(c);
  for (const p of people(0, 16).filter((x) => mine(c, LOAVES, 1, x).got)) c.as(p).advance(60).run(collectCall(LOAVES, 1));
  to(c, at(2027, 1, 6, 9));
  for (const p of missedFirst(c).slice(0, 3)) join(c, p, LOAVES, 2);
  for (const p of people(20, 26)) join(c, p, LOAVES, 2);
  return c;
};
/** The second Saturday, 10 am: 19 in line for 12. */
const saturday = (c: C): C => {
  wednesday(c);
  for (const p of people(26, 36)) join(c.advance(3600), p, LOAVES, 2);
  to(c, SAT + WEEK + 40);
  return c;
};
const second = (c: C): C => { saturday(c); draw(c, LOAVES, 2); return c; };
const keys = (c: C): C => {
  wednesday(c);
  const { tab: _t, ...k } = DEALS.keys;
  c.as(GIVER).run(giveCall(k));
  for (const p of people(40, 47)) join(c.advance(600), p, KEYS, 1);
  to(c, k.closesAt + 30);
  draw(c, KEYS, 1);
  return c;
};

/** Who will get one, looked up by making the draw on a copy that is thrown away. */
const willGet = (_c: C, id: number, round: number, crowd: string[]): string => {
  const copy = new FakeContract<World>(rules, at(2026, 12, 29, 8));
  saturday(copy); copy.as(GIVER).run(sealCall(id, round)).advance(120).run(drawCall(id, round));
  return crowd.find((p) => mine(copy, id, round, p).got)!;
};
export type Stage = "start" | "empty" | "broken" | "declined" | "open" | "due" | "waiting" | "ready" | "unclaimed" | "drawing" | "counter" | "codes" | "off" | "mine" | "join" | "first" | "stranger" | "in" | "got" | "code" | "missed" | "left" | "gone" | "passed";
const from = (id: number, round: number, crowd: string[], got: boolean) => (c: C) => crowd.find((p) => mine(c, id, round, p).got === got)!;
interface Step { play(c: C): void; who: string | ((c: C) => string); opens: Place }
const give = (id: number): Place => ({ at: "give", id }), take = (id: number): Place => ({ at: "take", id });
const STEPS: Record<Stage, Step> = {
  start: { play: wednesday, who: GIVER, opens: { at: "write" } },
  empty: { play: (c) => void to(c, at(2026, 12, 29, 9)), who: NEW, opens: { at: "write" } },
  broken: { play: wednesday, who: NEW, opens: { at: "bad" } },
  declined: { play: (c) => { wednesday(c).failNext = new ChainError({ code: "declined" }); }, who: GIVER, opens: { at: "write" } },
  open: { play: wednesday, who: GIVER, opens: give(LOAVES) },
  due: { play: saturday, who: GIVER, opens: give(LOAVES) },
  waiting: { play: saturday, who: () => people(26, 27)[0]!, opens: take(LOAVES) },
  ready: { play: (c) => { saturday(c); c.as(GIVER).run(sealCall(LOAVES, 2)).advance(120); }, who: (c) => willGet(c, LOAVES, 2, people(20, 36)), opens: take(LOAVES) },
  unclaimed: { play: unclaimed, who: GIVER, opens: give(LOAVES) },
  drawing: { play: (c) => void saturday(c).as(GIVER).run(sealCall(LOAVES, 2)), who: NEW, opens: take(LOAVES) },
  counter: { play: counter, who: GIVER, opens: give(LOAVES) },
  codes: { play: keys, who: GIVER, opens: give(KEYS) },
  off: { play: (c) => void wednesday(c).as(GIVER).run({ fn: "stop", args: [1n] }), who: GIVER, opens: give(LOAVES) },
  mine: { play: keys, who: GIVER, opens: { at: "all" } },
  join: { play: wednesday, who: NEW, opens: take(LOAVES) },
  first: { play: wednesday, who: (c) => missedFirst(c)[3]!, opens: take(LOAVES) },
  stranger: { play: wednesday, who: NEW, opens: take(LOAVES) },
  in: { play: (c) => void join(wednesday(c), NEW, LOAVES, 2), who: NEW, opens: take(LOAVES) },
  got: { play: second, who: from(LOAVES, 2, people(20, 36), true), opens: take(LOAVES) },
  code: { play: keys, who: from(KEYS, 1, people(40, 47), true), opens: take(KEYS) },
  missed: { play: second, who: from(LOAVES, 2, people(20, 36), false), opens: take(LOAVES) },
  left: { play: (c) => { keys(c).as(GIVER).run(moreCall(KEYS, 1, 6)); }, who: NEW, opens: take(KEYS) },
  gone: { play: keys, who: NEW, opens: take(KEYS) },
  passed: { play: (c) => { second(c); const p = from(LOAVES, 2, people(20, 36), true)(c); c.as(p).run(passCall(LOAVES, 2)); }, who: (c) => people(20, 36).find((p) => mine(c, LOAVES, 2, p).state === 2)!, opens: take(LOAVES) },
};
export const OPENS = Object.fromEntries(Object.entries(STEPS).map(([k, s]) => [k, s.opens])) as Record<Stage, Place>;
export const sample: Scenario<World, never, Stage> = {
  rules, start: at(2026, 12, 29, 8), seed: 28,
  stages: Object.fromEntries(Object.entries(STEPS).map(([k, s]) => [k, { as: GIVER, play: (c: C) => { s.play(c); c.as(typeof s.who === "string" ? s.who : s.who(c)); } }])) as unknown as Scenario<World, never, Stage>["stages"],
};

/** The stage an address opens on: "#demo=<stage>", or the start of the sample outside the app. */
export function stageFor(hash: string, place: "app" | "browser"): Stage | null {
  const m = /^#demo(?:=([a-z]+))?$/.exec(hash);
  if (m) return m[1] && m[1] in STEPS ? (m[1] as Stage) : "start";
  return place === "browser" && !hash.startsWith("#one=") ? "start" : null;
}
