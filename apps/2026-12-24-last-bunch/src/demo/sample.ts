// EXAMPLE, replace it: the product's sample data. This is the only place it lives.

import { ChainError } from "../chain/errors.ts";
import { putCall, rules, type Signal } from "../chain/example.ts";
import type { FakeContract } from "../chain/fake.ts";
import { UNIT } from "../domain/cash.ts";
import type { Jar } from "../domain/example.ts";
import type { Scenario } from "./scenario.ts";

export const PEOPLE = {
  ana: "0x00000000000000000000000000000000000a0a01",
  ben: "0x0000000000000000000000000000000000be0e02",
  cy: "0x000000000000000000000000000000000000c103",
} as const;

export const STAGES = ["start", "filled", "refused"] as const;
export type Stage = (typeof STAGES)[number];

const funded = (c: FakeContract<{ jar: Jar }>) => { for (const who of Object.values(PEOPLE)) c.fund(who, 40n * UNIT); return c; };
const filled = (c: FakeContract<{ jar: Jar }>, random: () => number) => {
  funded(c);
  for (const who of [PEOPLE.ben, PEOPLE.cy]) c.as(who).run(putCall(BigInt(1 + Math.floor(random() * 9)) * UNIT)).advance(3600);
  return c;
};

export const sample: Scenario<{ jar: Jar }, Signal, Stage> = {
  rules,
  start: 1_798_480_800,
  seed: 7,
  stages: {
    start: { as: PEOPLE.ana, play: funded },
    filled: { as: PEOPLE.ana, play: filled },
    /** The next send is turned down in the app. */
    refused: { as: PEOPLE.ana, play: (c, random) => { filled(c, random).failNext = new ChainError({ code: "declined" }); } },
  },
  live: { filled: [{ after: 800, room: "jar", who: PEOPLE.ben, signal: { kind: "typing", amount: "5" } }] },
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
