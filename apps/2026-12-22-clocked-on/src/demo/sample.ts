// The sample: Marisol Reyes, a nursing aide on Ward 4B at Larch Street Hospital, 7:00 to 3:30.
// It opens on Friday, December 18, 2026, at 12:46 pm, on her 20th weekday shift since November 23.
// Devon Clarke works the same ward. Anita Whitlow in payroll opens the record.

import { getPublicKey, secretFromSeed, sign } from "@scure/sr25519";
import { bytesToHex, hexToBytes } from "viem";
import type { Pair, Signal } from "../chain/backup.ts";
import { ChainError } from "../chain/errors.ts";
import { rules, writeCall, type LogState } from "../chain/log.ts";
import type { FakeContract } from "../chain/fake.ts";
import type { Period } from "../domain/payday.ts";
import type { Sealed } from "../domain/seal.ts";
import type { Kind, Yes } from "../domain/shifts.ts";
import { letter, type Account, type Lunch } from "../domain/yes.ts";
import type { Scenario } from "./scenario.ts";

export const MARISOL = "0x00000000000000000000000000000000004b0a01";
export const NAMES = { marisol: "Marisol Reyes", devon: "Devon Clarke", anita: "Anita Whitlow" } as const;
/** Larch Street's clock. The sample reads the same wherever it is opened. */
export const ZONE = "America/New_York";
/** Made-up secrets for made-up phones. */
export const SECRET = hexToBytes(`0x${"4b".repeat(32)}`);
export const DEVON_SEED = hexToBytes(`0x${"0d".repeat(32)}`);
const DEVON_KEY = secretFromSeed(DEVON_SEED);
/** The same signature every time, so every visit shows the same log. */
const devonSigns = (bytes: Uint8Array) => sign(DEVON_KEY, bytes, new Uint8Array(32));
/** Devon's made-up account. */
export const DEVON: Account = { key: getPublicKey(DEVON_KEY), sign: async (bytes) => devonSigns(bytes) };
export const devonsYes = (lunch: Lunch): Yes => ({ name: NAMES.devon, key: bytesToHex(DEVON.key), sig: bytesToHex(devonSigns(letter(lunch, NAMES.devon))), account: true });
export const PAIR: Pair = { secret: "4b".repeat(16), name: NAMES.devon };

export const STAGES = ["start", "refused", "empty", "late", "payday", "record", "expired", "ask", "offline", "alone"] as const;
export type Stage = (typeof STAGES)[number];

/** Midnight at the hospital on Monday, November 23, 2026. */
const FIRST = 1_795_410_000;
const DAY = 86_400;
const clock = (hhmm: string) => { const [h, m] = hhmm.split(":").map(Number); return (h! * 60 + m!) * 60; };
const [MON, TUE, WED, THU, FRI] = [21, 22, 23, 24, 25].map((d) => FIRST + d * DAY) as [number, number, number, number, number];
/** When Friday's shift ends. */
const HOME_TIME = FRI + clock("15:32");
/** When her next tap would come: 6:52 on the next weekday, 12:46, or 3:32 pm. So the sample goes on for as long as someone does. */
export function nextMoment(kind: Kind, now: number): number {
  const day = Math.floor((now - FIRST) / DAY), midnight = FIRST + day * DAY;
  if (kind === "out") return midnight + clock("15:32");
  if (kind !== "in") return midnight + clock("12:46");
  const skip = [1, 1, 1, 1, 3, 2, 1][day % 7]!;
  return now - midnight < clock("12:00") ? now : midnight + skip * DAY + clock("06:52");
}
/** The stub she gets on Friday: November 30 to December 11, 80 hours. */
export const PERIOD: Period = { start: FIRST + 7 * DAY, end: FIRST + 19 * DAY };
export const STUB = "80";

// One letter a shift: n worked through lunch, y got it. 3, 4 and 3 lunches worked.
const EARLIER = ["nynyn", "nnynn", "ynnyn"];
/** Lunches Devon saw in the stub's two weeks, as week and day: Thursday, December 3 and Wednesday, December 9. */
const SEEN = ["1 3", "2 2"];

/** Her log up to a moment. Everything after `until` has not happened yet. */
const story = (until: number) => (c: FakeContract<LogState>, random: () => number) => {
  let index = 0;
  const write = (at: number, kind: Kind, about: number | null = null, yes: Yes | null = null) => {
    if (at <= until) c.advance(at - c.clock).run(writeCall(index++, { kind, about, yes }, MARISOL, SECRET));
  };
  /** Devon's yes to the lunch she just wrote. */
  const devon = (): Yes | null => {
    const last = c.peek<Sealed[]>("linesOf", [MARISOL, index - 1, 1])[0];
    return last ? devonsYes({ who: MARISOL, index: index - 1, print: last.print }) : null;
  };
  const about = (hhmm: string, spread: number) => clock(hhmm) + Math.floor(random() * spread) * 60;
  c.as(MARISOL);
  EARLIER.forEach((week, w) => [...week].forEach((lunch, d) => {
    const day = FIRST + (w * 7 + d) * DAY;
    write(day + about("06:51", 9), "in");
    write(day + about("12:20", 45), lunch === "n" ? "no-lunch" : "got-lunch");
    write(day + about("15:30", 9), "out", null, SEEN.includes(`${w} ${d}`) ? devon() : null);
  }));
  write(MON + clock("06:55"), "in"); write(MON + clock("12:40"), "no-lunch"); write(MON + clock("15:33"), "out", null, devon());
  write(TUE + clock("06:54"), "in"); write(TUE + clock("12:31"), "got-lunch"); write(TUE + clock("15:30"), "out");
  // A fall on the ward, and she forgets until she is on her way out.
  write(WED + clock("06:57"), "in"); write(WED + clock("16:10"), "no-lunch", WED + clock("12:30")); write(WED + clock("16:11"), "out");
  write(THU + clock("06:53"), "in"); write(THU + clock("12:58"), "no-lunch"); write(THU + clock("15:35"), "out", null, devon());
  write(FRI + clock("06:52"), "in");
  if (until >= HOME_TIME) { write(FRI + clock("12:46"), "no-lunch"); write(HOME_TIME, "out"); }
  c.advance(until - c.clock);
};
/** Friday, ten to seven: the story up to her last shift, for the chat's sample. */
export const MORNING = FRI + clock("06:50");
export const morning = story(MORNING);
const lunchtime = story(FRI + clock("12:46"));
const payday = story(FRI + clock("15:40"));

export const sample: Scenario<LogState, Signal, Stage> = {
  rules,
  start: FIRST,
  seed: 7,
  stages: {
    start: { as: MARISOL, play: lunchtime },
    /** The next send is turned down in the app. */
    refused: { as: MARISOL, play: (c, random) => { lunchtime(c, random); c.failNext = new ChainError({ code: "declined" }); } },
    /** Her first morning, before any shift. */
    empty: { as: MARISOL, play: (c) => { c.advance(clock("06:51")); } },
    /** Wednesday, ten past four: she never logged lunch. */
    late: { as: MARISOL, play: story(WED + clock("16:09")) },
    /** Friday after work, with the stub in her hand. */
    payday: { as: MARISOL, play: payday },
    /** Anita opens the record. */
    record: { as: MARISOL, play: payday },
    /** The same link in January, after the file is gone. */
    expired: { as: MARISOL, play: (c, random) => { payday(c, random); c.advance(20 * DAY); } },
    /** Monday on Devon's phone, ten minutes after she asks. */
    ask: { as: MARISOL, play: story(MON + clock("12:50")) },
    /** Friday lunch in the basement, with no signal. */
    offline: { as: MARISOL, play: lunchtime },
    /** Friday lunch, and nobody has backed her up before. */
    alone: { as: MARISOL, play: lunchtime },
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
