// Wren's Saturday, the only place the product's sample data lives. PRODUCT.md tells the same story.

import { ChainError } from "../chain/errors.ts";
import type { FakeContract } from "../chain/fake.ts";
import { byHandCall, callOffCall, collectCall, openCall, rules, type Market, type Signal } from "../chain/market.ts";
import type { Call } from "../chain/ports.ts";
import { UNIT } from "../domain/cash.ts";
import type { Terms } from "../domain/sale.ts";
import type { Scenario } from "./scenario.ts";

const who = (n: number) => `0x${(0x1a57b0000000 + n).toString(16).padStart(40, "0")}`;
export const PEOPLE = {
  wren: who(1), nora: who(2), theo: who(3), ana: who(4), joss: who(5), marguerite: who(6),
  bea: who(7), idris: who(8), hollis: who(9), june: who(10), omar: who(11), pilar: who(12), kit: who(13), wendell: who(14),
  /** Someone who walks past when it is over, and someone who opens the app for the first time. */
  passer: who(15), newcomer: who(16),
} as const;

/** Saturday, December 19, 2026, 1:00 pm in Los Angeles. */
export const ONE = 1_797_714_000;
export const NEXT_WEEK = ONE + 7 * 86_400;
const cents = (n: number) => BigInt(n) * (UNIT / 100n);
export const saturday = (opens: number, count: number): Terms => ({
  stall: "Halloran Flowers", place: "Alder Street market", what: "Paperwhites and eucalyptus", count,
  from: cents(1200), floor: cents(400), step: cents(50), every: 180, closesAt: opens + 3600, collectBy: opens + 5400,
});

type C = FakeContract<Market>;
const yes = (name: string): Call => ({ fn: "yes", args: [1n, cents(1200), name], takes: 0n });
/** Runs one person's call at a minute and second past one. */
const at = (c: C, min: number, sec: number, by: string, call: Call) => { c.clock = ONE + min * 60 + sec; c.as(by).run(call); return c; };
const until = (c: C, min: number, sec = 0) => { c.clock = ONE + min * 60 + sec; };

/** The first eight, between $11.50 and $8.50. One more bunch goes for coins at 1:12. */
function toHalfPast(c: C) {
  for (const p of Object.values(PEOPLE)) c.fund(p, 40n * UNIT);
  c.clock = ONE;
  c.as(PEOPLE.wren).run(openCall(saturday(ONE, 14)));
  at(c, 4, 10, PEOPLE.bea, yes("Bea"));
  at(c, 7, 32, PEOPLE.idris, yes("Idris"));
  at(c, 9, 5, PEOPLE.hollis, yes("Hollis"));
  at(c, 12, 20, PEOPLE.wren, byHandCall(1));
  at(c, 13, 48, PEOPLE.june, yes("June"));
  at(c, 16, 2, PEOPLE.omar, yes("Omar"));
  at(c, 18, 40, PEOPLE.pilar, yes("Pilar"));
  at(c, 19, 14, PEOPLE.kit, yes("Kit"));
  at(c, 22, 55, PEOPLE.wendell, yes("Wendell"));
  until(c, 26, 36);
}
/** What happens after Nora's yes, minute by minute. The page plays it, and later stages start after it. */
export const REST: readonly { min: number; sec: number; by: string; call: Call }[] = [
  { min: 27, sec: 20, by: PEOPLE.theo, call: yes("Theo") },
  { min: 30, sec: 12, by: PEOPLE.ana, call: yes("Ana") },
  { min: 30, sec: 50, by: PEOPLE.joss, call: yes("Joss") },
  { min: 33, sec: 26, by: PEOPLE.marguerite, call: yes("Marguerite") },
];
function toStop(c: C) {
  toHalfPast(c);
  at(c, 26, 50, PEOPLE.nora, yes("Nora"));
  for (const r of REST) at(c, r.min, r.sec, r.by, r.call);
  until(c, 40, 10);
}
function toTheEnd(c: C) {
  toStop(c);
  const came = [PEOPLE.nora, PEOPLE.bea, PEOPLE.idris, PEOPLE.june, PEOPLE.omar, PEOPLE.pilar, PEOPLE.kit, PEOPLE.wendell, PEOPLE.theo, PEOPLE.ana, PEOPLE.joss, PEOPLE.marguerite];
  came.forEach((p, i) => at(c, 41 + i * 3, 0, p, collectCall(1)));
  until(c, 95);
}

export const STAGES = [
  "start", "in", "stopped", "served", "refused", "gone-closed", "off", "off-missed", "home", "empty",
  "stall", "stall-stopped", "stall-end", "stall-short", "again", "next",
] as const;
export type Stage = (typeof STAGES)[number];

export const sample: Scenario<Market, Signal, Stage> = {
  rules,
  start: ONE,
  seed: 7,
  stages: {
    /** Nora scans the sign. $8.00, five left, and the next fall is seconds away. */
    start: { as: PEOPLE.nora, play: toHalfPast },
    in: { as: PEOPLE.nora, play: (c) => { toHalfPast(c); at(c, 26, 50, PEOPLE.nora, yes("Nora")); until(c, 27, 5); } },
    stopped: { as: PEOPLE.nora, play: toStop },
    /** A quarter to two: Theo and Ana have their flowers, and Nora is still on her way. */
    served: { as: PEOPLE.nora, play: (c) => { toStop(c); at(c, 41, 0, PEOPLE.theo, collectCall(1)); at(c, 43, 20, PEOPLE.ana, collectCall(1)); until(c, 45); } },
    /** The next send is turned down in the app. */
    refused: { as: PEOPLE.nora, play: (c) => { toHalfPast(c); c.failNext = new ChainError({ code: "declined" }); } },
    "gone-closed": { as: PEOPLE.passer, play: toStop },
    /** Rain at ten to two. */
    off: { as: PEOPLE.nora, play: (c) => { toHalfPast(c); at(c, 26, 50, PEOPLE.nora, yes("Nora")); at(c, 29, 0, PEOPLE.wren, callOffCall(1)); until(c, 29, 30); } },
    "off-missed": { as: PEOPLE.passer, play: (c) => { toHalfPast(c); at(c, 29, 0, PEOPLE.wren, callOffCall(1)); until(c, 29, 30); } },
    home: { as: PEOPLE.newcomer, play: toHalfPast },
    empty: { as: PEOPLE.newcomer, play: () => undefined },
    stall: { as: PEOPLE.wren, play: toHalfPast },
    "stall-stopped": { as: PEOPLE.wren, play: toStop },
    /** 2:35. One buyer never came. */
    "stall-end": { as: PEOPLE.wren, play: toTheEnd },
    /** A slower Saturday: two o'clock comes with three bunches still on the table. */
    "stall-short": { as: PEOPLE.wren, play: (c) => { toHalfPast(c); at(c, 26, 50, PEOPLE.nora, yes("Nora")); at(c, 44, 5, PEOPLE.theo, yes("Theo")); until(c, 60, 20); } },
    /** Next Saturday, one o'clock: Wren opens again. */
    again: { as: PEOPLE.wren, play: (c) => { toTheEnd(c); c.clock = NEXT_WEEK; } },
    /** Next Saturday, two past one, on Nora's phone. */
    next: { as: PEOPLE.nora, play: (c) => { toTheEnd(c); c.clock = NEXT_WEEK; c.as(PEOPLE.wren).run(openCall(saturday(NEXT_WEEK, 9))); c.clock = NEXT_WEEK + 125; } },
  },
  live: {
    start: [900, 1300, 1700, 2600].map((after, i) => ({ after, room: "sale-1", who: [PEOPLE.theo, PEOPLE.ana, PEOPLE.joss, PEOPLE.marguerite][i], signal: { kind: "here" } as const })),
    stall: [
      ...[PEOPLE.nora, PEOPLE.theo, PEOPLE.ana, PEOPLE.joss].map((p, i) => ({ after: 600 + i * 300, room: "sale-1", who: p, signal: { kind: "here" } as const })),
    ],
    "stall-stopped": [
      { after: 500, room: "sale-1", who: PEOPLE.nora, signal: { kind: "walk", minutes: 5 } },
      { after: 900, room: "sale-1", who: PEOPLE.theo, signal: { kind: "walk", minutes: 2 } },
    ],
  },
};

/** The screen each stage opens on. */
export const FIRST: Record<Stage, { at: "home" } | { at: "stall"; id: number } | { at: "open" }> = {
  start: { at: "stall", id: 1 }, in: { at: "stall", id: 1 }, stopped: { at: "stall", id: 1 }, served: { at: "stall", id: 1 }, refused: { at: "stall", id: 1 },
  "gone-closed": { at: "stall", id: 1 }, off: { at: "stall", id: 1 }, "off-missed": { at: "stall", id: 1 }, home: { at: "home" }, empty: { at: "home" },
  stall: { at: "stall", id: 1 }, "stall-stopped": { at: "stall", id: 1 }, "stall-end": { at: "stall", id: 1 }, "stall-short": { at: "stall", id: 1 }, again: { at: "open" }, next: { at: "stall", id: 2 },
};

/** The stage in "#demo=<stage>", the first one for "#demo", or null for any other hash. */
export function stageFromHash(hash: string): Stage | null {
  const m = /^#demo(?:=(.*))?$/.exec(hash);
  return m ? STAGES.find((s) => s === m[1]) ?? STAGES[0] : null;
}

/**
 * Which stage of the sample to open, or null for the person's own data. A "#demo" hash names one
 * anywhere. The bare address opens the first stage in a plain browser, where there is no chain, so
 * the first screen is the working product and never a cover with a "Try the demo" button. Inside the
 * Polkadot app the bare address shows the person's own data. Any other hash is a link to real data.
 */
export function stageFor(hash: string, place: "app" | "browser"): Stage | null {
  return stageFromHash(hash) ?? (place === "browser" && (hash === "" || hash === "#") ? STAGES[0] : null);
}
