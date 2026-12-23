// The product's sample: PRODUCT.md's story, played on the fakes. This is the only place it lives.

import { ADDRESS } from "../chain/contract.ts";
import { ChainError } from "../chain/errors.ts";
import type { FakeContract } from "../chain/fake.ts";
import { buyCall, publishCall, readListing, rules, signCall, type FiftyState } from "../chain/fifty.ts";
import type { Hex } from "../chain/ports.ts";
import { gridKey, seal, signWith, toSign } from "../domain/lock.ts";
import { frontOf, usualCut, type Puzzle } from "../domain/puzzle.ts";
import { keepOwn, marksKey, saveSeen } from "../state/library.ts";
import { COLD_CASE, ICE_CREAM_VAN, SHORT_DAYS } from "./puzzles.ts";
import type { Scenario, Set as Stand } from "./scenario.ts";

const who = (tail: string) => `0x${tail.padStart(40, "0")}` as Hex;
export const PEOPLE = { ruth: who("52757468"), dev: who("446576"), june: who("4a756e65") } as const;
/** Names the page and the chat offer when somebody signs. */
export const NAMES: Record<string, string> = { [PEOPLE.ruth]: "Ruth Okafor", [PEOPLE.dev]: "Dev Malhotra", [PEOPLE.june]: "June Abara" };

export const STAGES = ["start", "top", "refused", "short", "opened", "last", "wrong", "finished", "signed", "shelf", "desk", "file-gone", "put-up", "offline", "gone", "empty", "broken"] as const;
export type Stage = (typeof STAGES)[number];

const CENT = 10_000n, MIN = 60, HOUR = 3600, DAY = 86_400;
/** Sunday, December 20, 2026, 8:12 am in New York. */
export const SUNDAY = 1_797_772_320;

/** The 23 people who finished "Short Days" before Ruth, with their minutes and the letters they had shown. */
const BEFORE: [string, number, number][] = [
  ["Paola Greco", 11, 0], ["T. Lindqvist", 14, 0], ["Marguerite", 31, 2], ["Sam from Leith", 19, 0], ["Ines Duarte", 22, 0], ["Hollis", 48, 5],
  ["Grandpa Joe", 65, 1], ["Kwame B.", 17, 0], ["Noor", 26, 0], ["Two at the kitchen table", 38, 0], ["Eamon Reilly", 12, 0], ["Yuki", 29, 3],
  ["Bea & Lou", 41, 0], ["Oskar", 16, 0], ["Delphine", 33, 0], ["Ray Castellano", 55, 6], ["Mina K.", 13, 0], ["Aunt Pru", 72, 0],
  ["Leif", 21, 1], ["Rosalind", 18, 0], ["Obi", 27, 0], ["Carys Vaughan", 15, 0], ["Ward 6 night shift", 90, 0],
];
const buyer = (n: number) => who((0xb0000 + n).toString(16));

interface Made { p: Puzzle; maker: Hex; cut: number; bytes: Uint8Array; key: Hex; grid: Hex; helper: string }
let made: Promise<Made[]> | null = null;
/** Seals the three puzzles once. The bytes that would be random are fixed here. */
const sealAll = (): Promise<Made[]> => (made ??= Promise.all(([[COLD_CASE, PEOPLE.dev, ""], [SHORT_DAYS, PEOPLE.dev, "June, who tested it"], [ICE_CREAM_VAN, PEOPLE.june, ""]] as const).map(async ([p, maker, helper], k) => {
  const cut = usualCut(p.rows);
  let n = 0;
  const s = await seal(p, cut, maker, helper, (len) => Uint8Array.from({ length: len }, () => (31 * ++n + 17 * k + 5) & 255));
  return { p, maker, cut, helper, ...s };
})));

type C = FakeContract<FiftyState>;
const publish = (s: Stand<FiftyState>, m: Made, helper: Hex | null) => {
  s.contract.as(m.maker).run(publishCall({ title: m.p.title, by: m.p.by, file: s.files.seed(m.bytes), lockKey: m.key, grid: m.grid, price: 50n * CENT, helper, share: helper ? 5n * CENT : 0n }));
};
const buy = (c: C, id: number, whose: Hex) => c.as(whose).run(buyCall(async () => c, { id, price: 50n * CENT }));
const sign = (c: C, id: number, m: Made, key: Uint8Array, whose: Hex, name: string, shown: number) => c.as(whose).run(signCall(id, name, shown, signWith(key, toSign(ADDRESS, BigInt(id), whose))));
/** Moves the story's clock to a moment. */
const at = (c: C, t: number) => c.advance(t - c.clock);

/** Everything up to Sunday 8:12. `COLD_CASE` is number 1 and `SHORT_DAYS` number 2. */
async function upToSunday(s: Stand<FiftyState>): Promise<Made[]> {
  const all = await sealAll(), [cold, short] = all as [Made, Made, Made], c = s.contract;
  for (const p of Object.values(PEOPLE)) c.fund(p, 1240n * CENT);
  for (let n = 0; n < 40; n++) c.fund(buyer(n), 500n * CENT);
  publish(s, cold, null);
  const coldKey = gridKey(cold.p.rows.join(""), cold.maker);
  at(c, SUNDAY - 7 * DAY);
  buy(c, 1, PEOPLE.ruth);
  for (let n = 0; n < 18; n++) buy(c, 1, buyer(n));
  c.advance(9 * MIN);
  sign(c, 1, cold, coldKey, PEOPLE.ruth, NAMES[PEOPLE.ruth]!, 0);
  at(c, SUNDAY - 2 * DAY + 48 * MIN);
  publish(s, short, PEOPLE.june);
  const key = gridKey(short.p.rows.join(""), short.maker);
  BEFORE.forEach(([name, minutes, shown], n) => {
    at(c, SUNDAY - 2 * DAY + HOUR * (1 + n * 1.9));
    buy(c, 2, buyer(n));
    c.advance(minutes * MIN);
    sign(c, 2, short, key, buyer(n), name, shown);
  });
  for (let n = BEFORE.length; n < 30; n++) buy(c, 2, buyer(n));
  at(c, SUNDAY);
  await s.kv.set(marksKey({ file: s.files.seed(cold.bytes) }), { letters: [...cold.p.rows.join("")].map((ch) => (ch === "#" ? "" : ch)), shown: [] });
  return all;
}

/** Ruth's grid: the squares of "Short Days" for which `has` says yes. */
const letters = (s: Stand<FiftyState>, m: Made, has: (i: number) => boolean, wrong: Record<number, string> = {}) =>
  s.kv.set(marksKey({ file: s.files.seed(m.bytes) }), { letters: [...m.p.rows.join("")].map((ch, i) => (ch === "#" || !has(i) ? "" : wrong[i] ?? ch)), shown: [] });
const TOP = 36, FIRST = new Set([0, 1, 2, 3, 9, 10, 11, 12, 18, 19, 20, 21, 22, 23, 24, 25, 26]);
const half = async (s: Stand<FiftyState>) => { const all = await upToSunday(s); at(s.contract, SUNDAY + 19 * MIN); await letters(s, all[1]!, (i) => i < TOP); return all; };
const opened = async (s: Stand<FiftyState>) => { const all = await half(s); buy(s.contract, 2, PEOPLE.ruth); return all; };
const full = async (s: Stand<FiftyState>, wrong = {}) => { const all = await opened(s); at(s.contract, SUNDAY + 43 * MIN); await letters(s, all[1]!, () => true, wrong); return all; };
const evening = async (s: Stand<FiftyState>) => {
  const all = await full(s), c = s.contract, m = all[1]!, key = gridKey(m.p.rows.join(""), m.maker);
  sign(c, 2, m, key, PEOPLE.ruth, NAMES[PEOPLE.ruth]!, 0);
  for (let n = 30; n < 40; n++) { at(c, SUNDAY + HOUR * (1.2 + (n - 30))); buy(c, 2, buyer(n)); }
  at(c, SUNDAY + 12 * HOUR + 48 * MIN);
  return all;
};
const wednesday = async (s: Stand<FiftyState>, up = true) => {
  const all = await evening(s);
  at(s.contract, SUNDAY + 3 * DAY - 12 * MIN);
  if (up) publish(s, all[2]!, null);
  return all;
};
/** Dev and June hold their own puzzles whole. */
const keep = async (s: Stand<FiftyState>, m: Made) => keepOwn(s.kv, s.files.seed(m.bytes), frontOf(m.p, m.cut), m.p, m.bytes);

const ruth = (play: (s: Stand<FiftyState>) => Promise<unknown>) => ({ as: PEOPLE.ruth, play: async (s: Stand<FiftyState>) => { await play(s); } });

export const sample: Scenario<FiftyState, Stage> = {
  rules,
  start: SUNDAY - 10 * DAY,
  stages: {
    /** Two answers in, and the next one runs on into the locked half. */
    start: ruth(async (s) => { const all = await upToSunday(s); await letters(s, all[1]!, (i) => FIRST.has(i)); }),
    top: ruth(half),
    /** The next send is turned down in the app. */
    refused: ruth(async (s) => { await half(s); s.contract.failNext = new ChainError({ code: "declined" }); }),
    /** 20 cents in the account. */
    short: ruth(async (s) => { await half(s); s.contract.as(PEOPLE.ruth).fund(PEOPLE.ruth, 20n * CENT - (await s.contract.cash())!); }),
    opened: ruth(opened),
    /** 8:55, one square empty. */
    last: ruth(async (s) => { const all = await full(s); await letters(s, all[1]!, (i) => i !== 80); }),
    wrong: ruth((s) => full(s, { 57: "O", 80: "Y" })),
    finished: ruth((s) => full(s)),
    signed: ruth(async (s) => { const all = await full(s), m = all[1]!; sign(s.contract, 2, m, gridKey(m.p.rows.join(""), m.maker), PEOPLE.ruth, NAMES[PEOPLE.ruth]!, 0); }),
    /** Wednesday: June has put one up. */
    shelf: ruth((s) => wednesday(s)),
    /** Sunday, 9 pm, on Dev's phone. */
    desk: { as: PEOPLE.dev, play: async (s) => { const all = await evening(s); await keep(s, all[0]!); await keep(s, all[1]!); } },
    /** January 4: the files of both have run out. */
    "file-gone": { as: PEOPLE.dev, play: async (s) => { const all = await evening(s); at(s.contract, SUNDAY + 15 * DAY); for (const m of all) { await keep(s, m); s.files.drop(s.files.seed(m.bytes)); } } },
    "put-up": { as: PEOPLE.june, play: async (s) => { await wednesday(s, false); } },
    /** No network. The opened puzzle is on the phone. */
    offline: ruth(async (s) => {
      const all = await opened(s), c = s.contract;
      const list = [2, 1].map((id) => readListing(c, id));
      await saveSeen(s.kv, await Promise.all(list));
      await keep(s, all[1]!);
      await letters(s, all[1]!, (i) => i < TOP + 14);
      c.works = false;
      s.files.works = false;
    }),
    /** The file ran out before she opened the rest. */
    gone: ruth(async (s) => { const all = await upToSunday(s); at(s.contract, SUNDAY + 15 * DAY); s.files.drop(s.files.seed(all[1]!.bytes)); }),
    empty: ruth(async () => undefined),
    broken: ruth(upToSunday),
  },
};

/** Where each stage opens: a puzzle's number, or another window. */
export const OPENS: Partial<Record<Stage, string>> = { shelf: "shelf", desk: "desk", "file-gone": "desk", "put-up": "put-up", empty: "shelf", broken: "p=99" };

/** The stage in "#demo=<stage>", the first one for "#demo", or null for any other hash. */
export function stageFromHash(hash: string): Stage | null {
  const m = /^#demo(?:=(.*))?$/.exec(hash);
  return m ? STAGES.find((s) => s === m[1]) ?? STAGES[0] : null;
}

/**
 * Which stage of the sample to open, or null for the person's own data. A "#demo" hash names one
 * anywhere. The bare address opens the first stage in a plain browser, where there is no chain, so
 * the first screen is the working product. Inside the Polkadot app the bare address shows the
 * person's own data. Any other hash is a link to real data.
 */
export function stageFor(hash: string, place: "app" | "browser"): Stage | null {
  return stageFromHash(hash) ?? (place === "browser" && (hash === "" || hash === "#") ? STAGES[0] : null);
}
