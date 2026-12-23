// Runs the sample story on the fakes, the same way every time: a fixed start time, fixed keys, a
// clock that only the story moves. No dice and no real clock here or in sample.ts, so screenshots
// and reviews all show the same thing.

import { FakeContract, type Rules } from "../chain/fake.ts";
import { FakeFiles } from "../chain/files.ts";
import { localStore } from "../chain/host.ts";
import type { KV } from "../chain/ports.ts";

export interface Set<S> { contract: FakeContract<S>; files: FakeFiles; kv: KV }
export interface Scenario<S, Stage extends string> {
  rules: Rules<S>;
  /** Unix seconds at which the story starts. */
  start: number;
  /** Every stage from the start of the story: whose phone it shows, and what has happened by then. */
  stages: Record<Stage, { as: string; play(set: Set<S>): Promise<void> }>;
}

/** Opens one stage. `delay` is the pause between the steps of a send, in milliseconds. */
export async function openStage<S, Stage extends string>(s: Scenario<S, Stage>, stage: Stage, delay = 200): Promise<Set<S>> {
  const set = { contract: new FakeContract(s.rules, s.start), files: new FakeFiles(), kv: localStore(null) };
  await s.stages[stage].play(set);
  set.contract.as(s.stages[stage].as);
  set.contract.delay = delay;
  set.files.delay = delay / 2;
  return set;
}
