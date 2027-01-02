// Runs a sample story on the fakes, the same way every time: a fixed start time, seeded randomness,
// a clock that only the story moves. No Math.random and no Date here or in sample.ts, so
// screenshots and reviews all show the same thing.

import { FakeContract, type Rules } from "../chain/fake.ts";
import { createTx, type Tx } from "../state/tx.ts";

/** Repeatable numbers in [0, 1) from a seed (mulberry32). */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface Scenario<S, Stage extends string> {
  rules: Rules<S>;
  /** Unix seconds at which the story starts. */
  start: number;
  seed: number;
  /** Every stage from the start of the story: whose phone it shows, and what has happened by then. */
  stages: Record<Stage, { as: string; play(contract: FakeContract<S>, random: () => number): void }>;
}

/** Opens one stage. `delay` is the pause between the steps of a send, in milliseconds. */
export function openStage<S, Stage extends string>(s: Scenario<S, Stage>, stage: Stage, delay = 400): { contract: FakeContract<S>; tx: Tx } {
  const contract = new FakeContract(s.rules, s.start);
  s.stages[stage].play(contract, seeded(s.seed));
  contract.as(s.stages[stage].as);
  contract.delay = delay;
  return { contract, tx: createTx(async () => contract) };
}
