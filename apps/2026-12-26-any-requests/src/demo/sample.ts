// The sample evening from PRODUCT.md, and the only place it lives: Nina at the Alder Room, Thursday,
// December 17, 2026. It opens at 9:41 pm in New York.

import { ChainError } from "../chain/errors.ts";
import type { FakeContract } from "../chain/fake.ts";
import { backCall, openCall, rules, roomOf, settleCall, startCall, type Bar, type Signal } from "../chain/requests.ts";
import { UNIT } from "../domain/cash.ts";
import { due, inLine, WINDOW, type Stop } from "../domain/night.ts";
import type { Scenario } from "./scenario.ts";

export const PEOPLE = {
  nina: "0x00000000000000000000000000000000000a1c01",
  grace: "0x0000000000000000000000000000000000c6ace2",
  walt: "0x0000000000000000000000000000000000a17003",
  june: "0x000000000000000000000000000000000010ae04",
  priya: "0x0000000000000000000000000000000000d71a05",
  lena: "0x00000000000000000000000000000000001e4a06",
  sam: "0x0000000000000000000000000000000000005a07",
  dee: "0x0000000000000000000000000000000000d0ee08",
  ted: "0x00000000000000000000000000000000007ed009",
  omar: "0x000000000000000000000000000000000000a10a",
  ida: "0x00000000000000000000000000000000001da00b",
} as const;
type Name = keyof typeof PEOPLE;
const shown = (n: Name) => `${n[0]!.toUpperCase()}${n.slice(1)}`;

/** Nina's usual 40. */
export const SONGS = [
  "Moon River", "At Last", "Dancing Queen", "Piano Man", "La Vie en Rose", "Autumn Leaves", "Misty", "Georgia on My Mind",
  "Fly Me to the Moon", "The Girl from Ipanema", "Summertime", "Your Song", "Let It Be", "Imagine", "Hallelujah", "Someone Like You",
  "Bridge over Troubled Water", "New York State of Mind", "Tiny Dancer", "Rocket Man", "Landslide", "Dreams", "Superstition", "Isn’t She Lovely",
  "Tennessee Waltz", "Crazy", "Stand by Me", "Unforgettable", "The Way You Look Tonight", "Night and Day", "My Funny Valentine", "Cheek to Cheek",
  "As Time Goes By", "Over the Rainbow", "What a Wonderful World", "Blackbird", "Yesterday", "Perfect", "All of Me", "Feeling Good",
];
export const song = (title: string): number => SONGS.indexOf(title);

const T_2141 = 1_797_561_660;
const T_2000 = T_2141 - 101 * 60;
export const T_2300 = T_2000 + 3 * 3600;
const WEEK = 7 * 86_400;
export const NIGHT = 1;

type C = FakeContract<Bar>;
const at = (c: C, when: number) => c.advance(Math.max(0, when - c.clock));
export const put = (c: C, who: Name, title: string, dollars: number) => c.as(PEOPLE[who]).run(backCall(c, NIGHT, song(title), BigInt(dollars) * UNIT, shown(who)));

/** 8:00 to 9:41. */
function evening(c: C): C {
  for (const who of Object.values(PEOPLE)) c.fund(who, 40n * UNIT);
  c.as(PEOPLE.nina).run(openCall("Nina", "The Alder Room", T_2300, SONGS));
  at(c, T_2141 - 1500);
  put(c, "walt", "At Last", 4);
  put(at(c, T_2141 - 1200), "priya", "Moon River", 8);
  put(at(c, T_2141 - 1000), "ted", "Piano Man", 7);
  put(at(c, T_2141 - 800), "dee", "Dancing Queen", 8);
  put(at(c, T_2141 - 500), "lena", "Moon River", 4);
  put(at(c, T_2141 - 300), "june", "At Last", 2);
  put(at(c, T_2141 - 120), "sam", "Moon River", 2);
  return at(c, T_2141);
}
/** More songs in the line than a phone shows at once. */
function crowded(c: C): C {
  put(evening(c), "omar", "Georgia on My Mind", 12);
  put(c, "ida", "Autumn Leaves", 11);
  put(c, "omar", "Misty", 5);
  return put(c, "ida", "Tennessee Waltz", 1);
}

const stops = (c: C): Stop[] => c.peek().nights[NIGHT - 1]!.piles.map((p, pile) => ({ ...p, pile, guests: p.pledges.length }));
const next = (c: C) => inLine(stops(c))[0] ?? null;
const begin = (c: C, s: Stop) => c.as(PEOPLE.nina).run(startCall(NIGHT, s.pile));
/** What is due goes where it belongs. */
function settle(c: C) {
  for (;;) {
    const d = due(stops(c), c.clock, c.peek().nights[NIGHT - 1]!.closesAt);
    if (d.played.length + d.unplayed.length === 0) return;
    c.as(PEOPLE.nina).run(settleCall(NIGHT, d.played, d.unplayed));
  }
}

/**
 * The next chapter of the evening, whatever the person did with it. First Nina plays down the line
 * until she starts a song of theirs. Then she plays on to 11, one song short of the end, and closes.
 * Returns the person's phone to them. False when the evening is over.
 */
export function skipAhead(c: C, who: string): boolean {
  if (c.clock >= T_2300) return false;
  const waits = () => c.peek().nights[NIGHT - 1]!.piles.some((p) => p.state === "waiting" && p.pledges.some((g) => g.who === who && g.amount > 0n));
  if (waits()) {
    c.advance(5 * 60);
    while (waits() && c.clock < T_2300 - 900) {
      const s = next(c)!;
      begin(c, s);
      if (waits()) c.advance(6 * 60);
    }
    c.advance(30);
  } else {
    while (inLine(stops(c)).length > 1 && c.clock < T_2300 - 900) { c.advance(6 * 60); begin(c, next(c)!); }
    at(c, T_2300);
    settle(c);
  }
  c.as(who);
  return true;
}

export const STAGES = ["start", "crowded", "backed", "playing", "over", "wrong", "refused", "nina", "nina-hands", "nina-end", "nina-paid", "nina-quiet", "again", "ted-closed", "ted-back", "home", "empty"] as const;
export type Stage = (typeof STAGES)[number];

const toEleven = (c: C) => { put(evening(c), "grace", "At Last", 3); skipAhead(c, PEOPLE.grace); while (inLine(stops(c)).length > 1) { c.advance(6 * 60); begin(c, next(c)!); } return at(c, T_2300); };

export const sample: Scenario<Bar, Signal, Stage> = {
  rules,
  start: T_2000,
  seed: 17,
  stages: {
    start: { as: PEOPLE.grace, play: evening },
    crowded: { as: PEOPLE.grace, play: crowded },
    backed: { as: PEOPLE.grace, play: (c) => { put(evening(c), "grace", "At Last", 3); } },
    /** 9:52: Nina has started "At Last". */
    playing: { as: PEOPLE.grace, play: (c) => { put(evening(c), "grace", "At Last", 3); skipAhead(c, PEOPLE.grace); } },
    /** Ten minutes on, the $3 is Nina's. */
    over: { as: PEOPLE.grace, play: (c) => { put(evening(c), "grace", "At Last", 3); skipAhead(c, PEOPLE.grace); c.advance(WINDOW); } },
    /** Walt and Grace say it wasn't that song: $7 of the $9. */
    wrong: { as: PEOPLE.grace, play: (c) => { put(evening(c), "grace", "At Last", 3); skipAhead(c, PEOPLE.grace); c.as(PEOPLE.walt).run({ fn: "notPlayed", args: [1n, 0n] }); } },
    /** The next send is turned down in the app. */
    refused: { as: PEOPLE.grace, play: (c) => { evening(c).failNext = new ChainError({ code: "declined" }); } },
    nina: { as: PEOPLE.nina, play: (c) => { put(evening(c), "grace", "At Last", 3); } },
    /** She has started a song, and money says it wasn't that one. */
    "nina-hands": { as: PEOPLE.nina, play: (c) => { put(evening(c), "grace", "At Last", 3); skipAhead(c, PEOPLE.grace); c.as(PEOPLE.june).run({ fn: "notPlayed", args: [1n, 0n] }); } },
    /** 11:00, and nothing is settled yet. */
    "nina-end": { as: PEOPLE.nina, play: (c) => { toEleven(c); } },
    "nina-paid": { as: PEOPLE.nina, play: (c) => { settle(toEleven(c)); } },
    /** The room is quiet: a night nobody has asked anything of. */
    "nina-quiet": { as: PEOPLE.nina, play: (c) => { c.as(PEOPLE.nina).run(openCall("Nina", "The Alder Room", T_2300, SONGS)).advance(300); } },
    /** The next Thursday, before she opens: her name and her list are still there. */
    again: { as: PEOPLE.nina, play: (c) => { settle(toEleven(c)); at(c, T_2000 + WEEK); } },
    "ted-closed": { as: PEOPLE.ted, play: (c) => { toEleven(c); } },
    "ted-back": { as: PEOPLE.ted, play: (c) => { settle(toEleven(c)); } },
    home: { as: PEOPLE.grace, play: evening },
    empty: { as: PEOPLE.grace, play: () => undefined },
  },
  live: {
    start: [{ after: 0, room: roomOf(NIGHT), who: PEOPLE.nina, signal: { kind: "now", title: "La Vie en Rose" } }],
    crowded: [{ after: 0, room: roomOf(NIGHT), who: PEOPLE.nina, signal: { kind: "now", title: "La Vie en Rose" } }],
    backed: [{ after: 0, room: roomOf(NIGHT), who: PEOPLE.nina, signal: { kind: "now", title: "La Vie en Rose" } }],
    refused: [{ after: 0, room: roomOf(NIGHT), who: PEOPLE.nina, signal: { kind: "now", title: "La Vie en Rose" } }],
    nina: [
      { after: 0, room: roomOf(NIGHT), who: PEOPLE.nina, signal: { kind: "now", title: "La Vie en Rose" } },
      { after: 0, room: roomOf(NIGHT), who: PEOPLE.omar, signal: { kind: "ask", title: "Clair de Lune", name: "Omar" } },
    ],
  },
};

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
