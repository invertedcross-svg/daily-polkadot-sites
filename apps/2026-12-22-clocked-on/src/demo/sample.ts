// The sample: Marisol Reyes, a nursing aide on Ward 4B at Larch Street Hospital, 7:00 to 3:30.
// It opens on Friday, December 18, 2026, at 12:46 pm, on her 20th weekday shift since November 23.

import { ChainError } from "../chain/errors.ts";
import { writeCall, rules, type LogState } from "../chain/log.ts";
import type { FakeContract } from "../chain/fake.ts";
import type { Kind } from "../domain/shifts.ts";
import type { Scenario } from "./scenario.ts";

export const MARISOL = "0x00000000000000000000000000000000004b0a01";
/** Larch Street's clock. The sample reads the same wherever it is opened. */
export const ZONE = "America/New_York";

export const STAGES = ["start", "refused", "empty"] as const;
export type Stage = (typeof STAGES)[number];

/** Midnight at the hospital on Monday, November 23, 2026. */
const FIRST = 1_795_410_000;
const clock = (hhmm: string) => { const [h, m] = hhmm.split(":").map(Number); return (h! * 60 + m!) * 60; };
const FRIDAY = FIRST + 25 * 86_400;
/** When Friday's shift ends. The sample's clock moves here before it writes "out". */
export const HOME_TIME = FRIDAY + clock("15:32");

// One letter a shift: n worked through lunch, y got it. 3, 4 and 3 lunches worked.
const EARLIER = ["nynyn", "nnynn", "ynnyn"];

const story = (c: FakeContract<LogState>, random: () => number) => {
  let index = 0;
  const write = (at: number, kind: Kind, about: number | null = null) => { c.advance(at - c.clock).run(writeCall(index++, { kind, about })); };
  const about = (hhmm: string, spread: number) => clock(hhmm) + Math.floor(random() * spread) * 60;
  c.as(MARISOL);
  EARLIER.forEach((week, w) => [...week].forEach((lunch, d) => {
    const day = FIRST + (w * 7 + d) * 86_400;
    write(day + about("06:51", 9), "in");
    write(day + about("12:20", 45), lunch === "n" ? "no-lunch" : "got-lunch");
    write(day + about("15:30", 9), "out");
  }));
  const [mon, tue, wed, thu] = [21, 22, 23, 24].map((d) => FIRST + d * 86_400) as [number, number, number, number];
  write(mon + clock("06:55"), "in"); write(mon + clock("12:40"), "no-lunch"); write(mon + clock("15:33"), "out");
  write(tue + clock("06:54"), "in"); write(tue + clock("12:31"), "got-lunch"); write(tue + clock("15:30"), "out");
  // A fall on the ward, and she forgets until she is on her way out.
  write(wed + clock("06:57"), "in"); write(wed + clock("16:10"), "no-lunch", 12 * 60 + 30); write(wed + clock("16:11"), "out");
  write(thu + clock("06:53"), "in"); write(thu + clock("12:58"), "no-lunch"); write(thu + clock("15:35"), "out");
  write(FRIDAY + clock("06:52"), "in");
  c.advance(FRIDAY + clock("12:46") - c.clock);
};

export const sample: Scenario<LogState, never, Stage> = {
  rules,
  start: FIRST,
  seed: 7,
  stages: {
    start: { as: MARISOL, play: story },
    /** The next send is turned down in the app. */
    refused: { as: MARISOL, play: (c, random) => { story(c, random); c.failNext = new ChainError({ code: "declined" }); } },
    /** Her first morning, before any shift. */
    empty: { as: MARISOL, play: (c) => { c.advance(clock("06:51")); } },
  },
};

/** The stage in "#demo=<stage>", the first one for "#demo", or null for any other hash. */
export function stageFromHash(hash: string): Stage | null {
  const m = /^#demo(?:=(.*))?$/.exec(hash);
  return m ? STAGES.find((s) => s === m[1]) ?? STAGES[0] : null;
}

/**
 * Which stage of the sample to open, or null for the person's own data. A "#demo" hash names one
 * anywhere. The bare address opens the first stage in a plain browser, where there is no chain.
 * Inside the Polkadot app it shows the person's own data. Any other hash is a link to real data.
 */
export function stageFor(hash: string, place: "app" | "browser"): Stage | null {
  return stageFromHash(hash) ?? (place === "browser" && (hash === "" || hash === "#") ? STAGES[0] : null);
}
