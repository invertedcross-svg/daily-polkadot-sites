// The demo: a Tuesday-night volleyball game at a sports hall in Marsa, run on the in-memory
// FakeChain (the same rules as the contract). Two weeks have already been played, so some
// people missed out and go first this week. Nothing here touches Paseo.

import { FakeChain } from "./chain/fake.ts";
import type { Call, SessionView } from "./chain/types.ts";
import { PLANCK_PER_PAS } from "./domain/money.ts";
import type { Mark, Signal } from "./domain/rollcall.ts";

export type DemoStart = "open" | "closing" | "drawn" | "gameday";

const DAY = 86400, HOUR = 3600;
const addr = (i: number) => "0x" + (i + 1).toString(16).padStart(40, "0");

export const DEMO_ME = addr(99);
export const DEMO_NICK = "Sam";

/** The regulars: name, how they play (1 new to it … 5 strong), and the weeks they skip. */
const PEOPLE: { name: string; level: number; skips: number[] }[] = [
  { name: "Maria", level: 4, skips: [] },     // the organiser, plays too
  { name: "Luca", level: 5, skips: [] },
  { name: "Daniela", level: 3, skips: [] },
  { name: "Kurt", level: 2, skips: [] },
  { name: "Jean", level: 4, skips: [] },
  { name: "Ritienne", level: 3, skips: [] },
  { name: "Andrew", level: 2, skips: [] },
  { name: "Nadia", level: 5, skips: [] },
  { name: "Mark", level: 3, skips: [] },
  { name: "Elena", level: 4, skips: [] },
  { name: "Owen", level: 1, skips: [3] },
  { name: "Shaz", level: 3, skips: [] },
  { name: "Pierre", level: 2, skips: [2] },
  { name: "Tamsin", level: 4, skips: [] },
  { name: "Joe", level: 3, skips: [2, 3] },
];
const ORGANISER = addr(0);

export interface Demo {
  chain: FakeChain;
  gameId: number;
  me: string;
  names: Map<string, string>;
  /** Game-day messages heard so far (account -> mark). */
  marks: Map<string, Mark>;
  onMarks: ((m: Map<string, Mark>) => void) | null;
  /** The next thing to skip to, for the demo bar. */
  nextSkip(s: SessionView | null): { label: string; to: number } | null;
  skipTo(t: number): void;
  say(signal: Signal, eta?: number): void;
  stop(): void;
}

/** Next Tuesday at 19:00 local time that is at least three days away. */
export function nextKickoff(now = Date.now()): number {
  const d = new Date(now + 3 * DAY * 1000);
  d.setHours(19, 0, 0, 0);
  while (d.getDay() !== 2) d.setDate(d.getDate() + 1);
  return Math.floor(d.getTime() / 1000);
}

export async function startDemo(start: DemoStart): Promise<Demo> {
  const K = nextKickoff();
  const chain = new FakeChain(null, K - 21 * DAY);
  chain.delay = 320;
  const to = (t: number) => chain.skip(t - chain.now());
  const fee = 6n * PLANCK_PER_PAS; // 1 PAS stands in for €1 in the demo
  PEOPLE.forEach((_, i) => chain.fund(addr(i), 200n * PLANCK_PER_PAS));
  chain.fund(DEMO_ME, 40n * PLANCK_PER_PAS);

  chain.as(ORGANISER, { fn: "createGame", title: "Tuesday volleyball", place: "Marsa Sports Complex, court 2", capacity: 12, teams: 2, fee, personOnly: false });
  const gameId = 1;
  const enter = (i: number, sid: number) => chain.as(addr(i), { fn: "enter", sid, nick: PEOPLE[i].name, level: PEOPLE[i].level, fee });
  const anyone = (who: number, call: Call) => chain.as(addr(who), call);

  // Two weeks already played.
  for (let week = 1; week <= 3; week++) {
    const kick = K - 7 * DAY * (3 - week);
    to(kick - 6 * DAY);
    anyone(0, { fn: "openSession", gameId, closesAt: kick - DAY, cutoff: kick - 4 * HOUR, startsAt: kick });
    const sid = week;
    PEOPLE.forEach((p, i) => { if (!p.skips.includes(week)) enter(i, sid); });
    if (week === 3) break;
    to(kick - DAY + 10);
    anyone(5, { fn: "close", sid });
    chain.skip(30);
    anyone(1, { fn: "draw", sid });
    to(kick + 2 * HOUR);
    anyone(2, { fn: "settle", sid });
  }

  const sid = 3;
  const kick = K;
  to(kick - 2 * DAY);
  if (start !== "open") {
    chain.as(DEMO_ME, { fn: "enter", sid, nick: DEMO_NICK, level: 3, fee });
    to(kick - DAY + 30);
  }
  if (start === "drawn" || start === "gameday") {
    anyone(5, { fn: "close", sid });
    chain.skip(30);
    anyone(1, { fn: "draw", sid });
  }
  if (start === "gameday") {
    // Somebody always drops out on the day: here, until a place has come to you.
    to(kick - 6 * HOUR);
    for (const i of [3, 12, 6, 8]) {
      const me = (await chain.getEntries(sid)).find((e) => e.account === DEMO_ME);
      if (!me || me.status === "in") break;
      const them = (await chain.getEntries(sid)).find((e) => e.account === addr(i));
      if (them?.status === "in") anyone(i, { fn: "leave", sid });
    }
    to(kick - 50 * 60);
  }
  chain.setMe(DEMO_ME);

  const names = new Map<string, string>(PEOPLE.map((p, i) => [addr(i), p.name]));
  names.set(DEMO_ME, DEMO_NICK);
  const marks = new Map<string, Mark>();
  const timers: number[] = [];

  const demo: Demo = {
    chain, gameId, me: DEMO_ME, names, marks, onMarks: null,
    nextSkip(s) {
      if (!s) return null;
      const now = chain.now();
      // Once entries are past closing, the next step is the organiser's Close button, not a skip.
      if (s.phase === "open") return now < s.closesAt ? { label: "Skip to entries closing", to: s.closesAt + 5 } : null;
      if (s.phase === "sealed") return chain.blockAt() > s.drawBlock ? null : { label: "Skip to the draw block", to: now + 20 };
      if (s.phase === "drawn" && now < s.startsAt - 3 * HOUR) return { label: "Skip to game day", to: s.startsAt - 50 * 60 };
      if (s.phase === "drawn" && now < s.startsAt) return { label: "Skip to after the game", to: s.startsAt + 2 * HOUR };
      return null;
    },
    skipTo: (t) => { to(t); if (start !== "gameday") startRollCall(); },
    say(signal, eta) {
      marks.set(DEMO_ME, { signal, eta, at: chain.now(), verified: true, by: DEMO_ME });
      demo.onMarks?.(new Map(marks));
    },
    stop() { for (const t of timers) clearTimeout(t); demo.onMarks = null; },
  };

  // Game day: people say they're on their way, one by one, the way they would over an hour.
  let rolling = false;
  async function startRollCall() {
    const s = await chain.getSession(sid);
    if (rolling || !s || s.phase !== "drawn" || chain.now() < s.startsAt - 3 * HOUR || chain.now() >= s.startsAt) return;
    rolling = true;
    const playing = (await chain.getEntries(sid)).filter((e) => e.status === "in" && e.account !== DEMO_ME);
    const script: [number, Signal, number?][] = [[0, "here"], [1, "omw"], [2, "late", 15], [3, "omw"], [4, "here"], [5, "late", 10], [7, "here"]];
    const at = chain.now();
    for (const [k, signal, eta] of script.slice(0, 3)) {
      const p = playing[k];
      if (p) marks.set(p.account, { signal, eta, at, verified: true, by: p.account });
    }
    script.slice(3).forEach(([k, signal, eta], n) => {
      timers.push(window.setTimeout(() => {
        const p = playing[k];
        if (!p) return;
        const now = chain.now();
        marks.set(p.account, { signal, eta, at: now, verified: true, by: p.account });
        demo.onMarks?.(new Map(marks));
      }, 4000 + n * 3500));
    });
  }
  if (start === "gameday") await startRollCall();
  return demo;
}
