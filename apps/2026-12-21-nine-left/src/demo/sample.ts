// The sample: one evening at Trinity Hall. This is the only place its people live. The clock is New
// York's, wherever it is opened, because every time on the page is the teacher's.

import { ChainError } from "../chain/errors.ts";
import type { FakeContract } from "../chain/fake.ts";
import { addCall, awayCall, buyCall, hereCall, rules, startCall, walkInCall, type Hall, type Signal } from "../chain/nineleft.ts";
import { UNIT } from "../domain/cash.ts";
import { DAY, type Terms } from "../domain/pack.ts";
import type { Scenario } from "./scenario.ts";

const who = (n: number): string => `0x${n.toString(16).padStart(2, "0").repeat(20)}`;
export const PEOPLE = {
  Ines: who(1), Maren: who(2), Priya: who(3), Tom: who(4), Adaeze: who(5), Lou: who(6), Sofia: who(7), Ken: who(8), Bea: who(9),
  Jonah: who(10), Rafe: who(11), Nadia: who(12), Wes: who(13), Ivo: who(14), June: who(15), Dot: who(16), Hal: who(17),
} as const;
type Name = keyof typeof PEOPLE;
export const nameOf = (address: string | null): string => Object.entries(PEOPLE).find(([, a]) => a === address)?.[0] ?? "";

export const ZONE = "America/New_York";
/** Monday, October 5, 2026, noon in New York. The clock is still on summer time. */
const OPENS = 1_791_216_000;
/** Monday, December 21, 2026, 6:24 pm in New York. */
export const TONIGHT = 1_797_895_440;
const HALF_SIX = TONIGHT + 360;
/** Ines and Rafe, in the order they opened. */
export const [RAFE, INES] = [1, 2] as const;

const TEN: Terms = { count: 10, mats: 12, price: 150n * UNIT, single: 20n * UNIT };
type Tale = FakeContract<Hall>;

const to = (c: Tale, at: number): Tale => (at > c.clock ? c.advance(at - c.clock) : c);
const teacher = (c: Tale, id: number) => c.peek().teachers[id - 1]!;
const classAt = (c: Tale, id: number, at: number): number => c.peek().classes.find((x) => x.teacher === id && x.start === at)!.id;
const buys = (c: Tale, name: Name, id: number = INES): Tale => c.as(PEOPLE[name]).run(buyCall(teacher(c, id), name));
const comes = (c: Tale, names: readonly Name[], at: number, id: number = INES): Tale => { for (const n of names) c.as(PEOPLE[n]).run(hereCall(classAt(c, id, at))); return c; };

/** All that happened before 6:24 on Monday, December 21. */
function story(c: Tale): Tale {
  for (const a of Object.values(PEOPLE)) c.fund(a, a === PEOPLE.Dot ? 90n * UNIT : 700n * UNIT);
  // Another place, in the autumn: Rafe taught Wednesdays, and then no more.
  const wednesdays = Array.from({ length: 7 }, (_, i) => OPENS + 9 * DAY + 7 * 3600 + i * 7 * DAY);
  c.as(PEOPLE.Rafe).run(startCall({ name: "Rafe", what: "Yoga", place: "Dock Road", zone: ZONE }, { ...TEN, mats: 20 })).run(addCall(wednesdays, 60));
  buys(c, "Maren", RAFE);
  for (const w of wednesdays.slice(0, 6)) comes(to(c, w - 600), ["Maren"], w, RAFE);
  // Ines, from December 10: Mondays and Thursdays at Trinity Hall.
  to(c, HALF_SIX - 11 * DAY - 7 * 3600);
  const days = [-7, -4, 0, 14, 17, 21, 24, 28, 31, 35, 38].map((d) => HALF_SIX + d * DAY);
  c.as(PEOPLE.Ines).run(startCall({ name: "Ines", what: "Yoga", place: "Trinity Hall", zone: ZONE }, TEN)).run(addCall(days, 60)).run(awayCall(HALF_SIX + 3 * DAY - 66_600, HALF_SIX + 14 * DAY - 66_600));
  for (const n of ["Priya", "Tom", "Lou", "Ken", "Bea"] as const) buys(c, n);
  comes(to(c, days[0]! - 900), ["Priya", "Tom", "Lou", "Ken", "Bea"], days[0]!);
  for (const n of ["Adaeze", "Sofia", "Jonah"] as const) buys(c, n);
  comes(to(c, days[1]! - 900), ["Priya", "Adaeze", "Sofia", "Ken", "Lou"], days[1]!);
  buys(to(c, HALF_SIX - 6.5 * 3600), "Maren");
  return comes(to(c, HALF_SIX - 720), ["Priya", "Tom", "Adaeze", "Lou", "Sofia", "Ken", "Bea"], HALF_SIX);
}
const tonight = (c: Tale): Tale => to(story(c), TONIGHT);
const after = (c: Tale): Tale => comes(tonight(c), ["Maren", "Jonah"], HALF_SIX);

/** Maren goes to `n` more classes after tonight. */
function through(c: Tale, n: number): Tale {
  after(c);
  for (let i = 0; i < n; i++) {
    const at = HALF_SIX + [14, 17, 21, 24, 28, 31, 35, 38][i]! * DAY;
    comes(to(c, at - 300), ["Tom", "Adaeze", "Maren"], at);
  }
  return c;
}

export const STAGES = ["start", "refused", "offline", "new", "short", "soon", "away", "full", "one", "none", "quiet", "ines", "empty"] as const;
export type Stage = (typeof STAGES)[number];

export const sample: Scenario<Hall, Signal, Stage> = {
  rules,
  start: OPENS,
  seed: 21,
  stages: {
    start: { as: PEOPLE.Maren, play: tonight },
    /** The next send is turned down in the app. */
    refused: { as: PEOPLE.Maren, play: (c) => { tonight(c).failNext = new ChainError({ code: "declined" }); } },
    /** Nothing answers until someone tries again. */
    offline: { as: PEOPLE.Maren, play: tonight },
    /** Nadia has Ines's link and no classes. */
    new: { as: PEOPLE.Nadia, play: tonight },
    /** Dot has $90. */
    short: { as: PEOPLE.Dot, play: tonight },
    /** The afternoon of the next class. */
    soon: { as: PEOPLE.Maren, play: (c) => { to(after(c), HALF_SIX + 14 * DAY - 4 * 3600); } },
    away: { as: PEOPLE.Maren, play: (c) => { to(after(c), HALF_SIX + 5 * DAY); } },
    full: {
      as: PEOPLE.Maren,
      play: (c) => {
        comes(tonight(c), ["Jonah"], HALF_SIX);
        for (const n of ["Wes", "Ivo", "June", "Hal"] as const) c.as(PEOPLE[n]).run(walkInCall(classAt(c, INES, HALF_SIX), n, TEN.single));
      },
    },
    one: { as: PEOPLE.Maren, play: (c) => { to(through(c, 8), HALF_SIX + 38 * DAY + 3 * 3600); } },
    none: {
      as: PEOPLE.Maren,
      play: (c) => {
        const last = HALF_SIX + 42 * DAY;
        through(c, 8).as(PEOPLE.Ines).run(addCall([last, last + 3 * DAY], 60));
        comes(to(c, last - 300), ["Bea", "Maren"], last);
        to(c, last + 2 * 3600);
      },
    },
    /** Rafe has taught nobody since November 18. */
    quiet: { as: PEOPLE.Maren, play: tonight },
    ines: { as: PEOPLE.Ines, play: tonight },
    /** Someone with no teacher and no classes, inside the app. */
    empty: { as: PEOPLE.Wes, play: tonight },
  },
  live: Object.fromEntries((["start", "refused", "new", "ines"] as const).map((s) => [s, [{ after: 50, room: `with-${INES}`, who: PEOPLE.Jonah, signal: { kind: "coming", lesson: 10, name: "Jonah", late: 0 } }]])),
};

/** Which teacher a stage is about, or null for the screens before there is one. */
export const teacherIn = (s: Stage): number | null => (s === "quiet" ? RAFE : s === "empty" ? null : INES);

/** On to the next class, six minutes before it starts, with some of the others already in. */
export function skipAhead(c: Tale, id: number): void {
  const me = c.me(), next = c.peek().classes.find((x) => x.teacher === id && !x.off && x.start > c.clock + 360);
  if (!next) return;
  to(c, next.start - 360);
  for (const n of ["Priya", "Tom", "Ken", "Adaeze", "Bea"] as const) { try { c.as(PEOPLE[n]).run(hereCall(next.id)); } catch { /* used up, or already in */ } }
  c.as(me);
}

/** The stage in "#demo=<stage>", the first one for "#demo", or null for any other hash. */
export function stageFromHash(hash: string): Stage | null {
  const m = /^#demo(?:=(.*))?$/.exec(hash);
  return m ? STAGES.find((s) => s === m[1]) ?? STAGES[0] : null;
}

/**
 * Which stage of the sample to open, or null for the person's own data. The bare address opens the
 * first stage in a plain browser, where there is no chain. Inside the Polkadot app it shows the
 * person's own data. Any other hash is a link to real data.
 */
export function stageFor(hash: string, place: "app" | "browser"): Stage | null {
  return stageFromHash(hash) ?? (place === "browser" && (hash === "" || hash === "#") ? STAGES[0] : null);
}
