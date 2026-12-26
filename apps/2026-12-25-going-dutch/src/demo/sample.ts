// The sample: Christmas evening, on the phone of someone who needs twelve boats that match. This is
// the only place its people live. The five sets are real files: the models were built by the code in
// art/, and each download is the zip a person who joined would get.

import { ChainError } from "../chain/errors.ts";
import { collectCall, doubtCall, joinCall, postCall, rules, type Room, type Signal } from "../chain/dutch.ts";
import type { FakeContract } from "../chain/fake.ts";
import type { Files, Hex, Till } from "../chain/ports.ts";
import { isDue, keptTill } from "../domain/keep.ts";
import { UNIT } from "../domain/cash.ts";
import type { Front } from "../domain/parcel.ts";
import type { Post } from "../domain/split.ts";
import SETS from "./sets.gen.json" with { type: "json" };
import type { Scenario } from "./scenario.ts";

const who = (n: number): string => `0x${n.toString(16).padStart(2, "0").repeat(20)}`;
const NAMES = ["Noor", "Mika", "Ivo", "Sanna", "Teo", "Lena", "Tomas", "Ada", "Bo", "Kofi", "Mei", "Jules", "Pia", "Omar", "Rhea", "Sven", "Yuki", "Dara", "Zoe", "Hugo", "Ines", "Karl", "Lou", "Mara", "Nils", "Oona", "Petra", "Quinn", "Rosa"] as const;
export type Name = (typeof NAMES)[number];
export const PEOPLE = Object.fromEntries(NAMES.map((n, i) => [n, who(i + 1)])) as Record<Name, string>;
export const nameOf = (address: string | null): string => NAMES.find((n) => PEOPLE[n] === address) ?? "";

const DAY = 86_400;
/** Friday, December 25, 2026, 7:40 pm in London. */
export const TONIGHT = 1_798_227_600;
const OPENS = TONIGHT - 40 * DAY;
export const [WALLS, SIGNS, BOATS, MARKET, PINES] = [1, 2, 3, 4, 5] as const;

type Slug = keyof typeof SETS;
type Tale = FakeContract<Room>;
interface Made { slug: Slug; by: Name; title: string; what: string; bill: string; ask: bigint; first: number }
const MADE = {
  walls: { slug: "stone-walls", by: "Teo", title: "Stone walls", what: "16 pieces of 3D wall", bill: "3D credits $12", ask: UNIT, first: 12 },
  signs: { slug: "road-signs", by: "Sanna", title: "Road signs", what: "12 road signs in 3D", bill: "Coding agent $8", ask: 2n * UNIT, first: 4 },
  boats: { slug: "harbor-boats", by: "Mika", title: "Harbor boats", what: "24 boats for 3D games", bill: "3D credits $28, coding agent $14", ask: 3n * UNIT, first: 14 },
  market: { slug: "night-market", by: "Ivo", title: "Night market", what: "9 stalls and 9 props in 3D", bill: "3D credits $41, coding agent $19", ask: 3n * UNIT, first: 20 },
  pines: { slug: "pines", by: "Noor", title: "Pines", what: "30 pine trees in 3D", bill: "3D credits $22, coding agent $8", ask: 1_500_000n, first: 20 },
} satisfies Record<string, Made>;

const to = (c: Tale, at: number): Tale => (at > c.clock ? c.advance(at - c.clock) : c);
const puts = (c: Tale, m: Made): Tale => c.as(PEOPLE[m.by]).run(postCall({ title: m.title, by: m.by, what: m.what, bill: m.bill, ask: m.ask, first: m.first, file: SETS[m.slug].file as Hex, key: SETS[m.slug].key as Hex }));
const post = (c: Tale, id: number): Post => c.peek().posts[id - 1]!;
/** People join one after the other, `gap` seconds apart. */
const join = (c: Tale, id: number, names: readonly Name[], gap = 9 * 3600): Tale => { for (const n of names) c.advance(gap).as(PEOPLE[n]).run(joinCall(post(c, id), n)); return c; };

/** All that happened before 7:40 on Friday, December 25. */
function story(c: Tale): Tale {
  for (const n of NAMES) c.fund(PEOPLE[n], (n === "Noor" ? 24n : 40n) * UNIT);
  puts(c, MADE.walls);
  join(c, WALLS, NAMES.slice(5, 29), 14 * 3600);
  puts(to(c, TONIGHT - 17 * DAY), MADE.signs);
  puts(to(c, TONIGHT - 12 * DAY), MADE.boats);
  join(c, SIGNS, ["Kofi"], 3600);
  join(c, BOATS, ["Zoe", "Yuki", "Rhea", "Sven", "Omar", "Pia", "Kofi", "Dara", "Mei", "Bo", "Jules"], 19 * 3600);
  join(c, SIGNS, ["Mei"], 3600);
  join(c, BOATS, ["Ada", "Tomas", "Lena"], 7 * 3600);
  puts(to(c, TONIGHT - 2 * DAY), MADE.market);
  join(c, MARKET, ["Hugo", "Oona", "Lou", "Petra", "Ada", "Karl", "Rosa", "Quinn", "Bo"], 4 * 3600);
  return to(c, TONIGHT);
}
/** Noor is in, and by Monday so are three more. */
function later(c: Tale): Tale {
  join(story(c), BOATS, ["Noor"], 60);
  return to(join(c, BOATS, ["Ines", "Karl", "Mara"], 16 * 3600), TONIGHT + 3 * DAY - 9 * 3600);
}
/** Nobody else joined, so on January 7 the boats have two days left. */
const going = (c: Tale): Tale => to(later(c), TONIGHT + 13 * DAY);
/** Noor posts her own set on Tuesday, and three people join it. */
function pines(c: Tale): Tale {
  puts(to(later(c), TONIGHT + 4 * DAY), MADE.pines);
  return join(c, PINES, ["Ivo", "Lena", "Mika"], 5 * 3600);
}

export const STAGES = ["start", "refused", "short", "offline", "gone", "going", "market", "walls", "later", "doubted", "mine", "maker", "quiet", "empty", "lost"] as const;
export type Stage = (typeof STAGES)[number];

export const sample: Scenario<Room, Signal, Stage> = {
  rules,
  start: OPENS,
  seed: 25,
  stages: {
    start: { as: PEOPLE.Noor, play: story },
    /** The next send is turned down in the app. */
    refused: { as: PEOPLE.Noor, play: (c) => { story(c).failNext = new ChainError({ code: "declined" }); } },
    /** Noor has $1.10 left. */
    short: { as: PEOPLE.Noor, play: (c) => { story(c).as(PEOPLE.Noor); c.fund(PEOPLE.Noor, -22_900_000n); } },
    /** Nothing answers until someone tries again. */
    offline: { as: PEOPLE.Noor, play: story },
    /** Nobody keeps the boats' file any more. */
    gone: { as: PEOPLE.Noor, play: story },
    going: { as: PEOPLE.Noor, play: going },
    /** A set that is not covered yet. */
    market: { as: PEOPLE.Noor, play: story },
    /** One that got to 50 cents. */
    walls: { as: PEOPLE.Noor, play: story },
    later: { as: PEOPLE.Noor, play: later },
    /** Three people say the files are not what the picture shows. */
    doubted: { as: PEOPLE.Noor, play: (c) => { story(c); for (const n of ["Bo", "Ada", "Hugo"] as const) c.as(PEOPLE[n]).run(doubtCall(MARKET, true)); } },
    mine: { as: PEOPLE.Noor, play: pines },
    maker: { as: PEOPLE.Mika, play: story },
    /** Everything taken back that there was. */
    quiet: { as: PEOPLE.Noor, play: (c) => { later(c).as(PEOPLE.Noor).run(collectCall([BOATS])); } },
    /** Nobody has posted anything. */
    empty: { as: PEOPLE.Noor, play: () => undefined },
    /** A link to a set there never was. */
    lost: { as: PEOPLE.Noor, play: story },
  },
};

/** Which set stands open when a stage begins. */
export const openIn = (s: Stage): number | null => (s === "empty" ? null : s === "lost" ? 99 : s === "market" || s === "doubted" ? MARKET : s === "walls" ? WALLS : s === "mine" ? PINES : BOATS);

/** The sample's sets, fetched from beside the page. A set posted in the sample stays in memory. */
export class SampleFiles implements Files {
  gone: string | null = null;
  works = true;
  private tale: Tale;
  constructor(tale: Tale) { this.tale = tale; }
  private put_ = new Map<string, Uint8Array>();
  private slug(digest: string): Slug | null { return (Object.keys(SETS) as Slug[]).find((s) => SETS[s].file === digest) ?? null; }
  /** The open part of a set, known before its parcel is here, so the picture shows at once. */
  front(digest: Hex): { front: Front; size: number; tile: string } | null {
    const s = this.slug(digest);
    if (!s || digest === this.gone || !this.works) return null;
    return { front: { picture: `./sets/${s}.webp`, files: SETS[s].files.map(([name, size]) => ({ name: String(name), size: Number(size) })) }, size: SETS[s].size, tile: `./sets/${s}-tile.webp` };
  }
  /** Stored again: two weeks from now. */
  store(digest: string): void { this.again.set(digest, this.tale.clock); }
  async put(bytes: Uint8Array): Promise<Hex> {
    const d: Hex = `0x${Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", Uint8Array.from(bytes))), (x) => x.toString(16).padStart(2, "0")).join("")}`;
    this.put_.set(d, bytes);
    this.store(d);
    return d;
  }
  /** Files stored again without anyone joining. Teo did it on December 16, for his free walls. */
  private again = new Map<string, number>([[SETS["stone-walls"].file, TONIGHT - 9 * DAY]]);
  /** As on the network: two weeks from the post, and from each person who joined when it was due. */
  async until(digest: Hex): Promise<Till | null> {
    const p = this.tale.peek().posts.find((x) => x.file === digest);
    if (!p || digest === this.gone) return null;
    let t = keptTill(p.at);
    for (const x of [...p.people].sort((a, b) => a.at - b.at)) if (isDue(t, x.at)) t = keptTill(x.at);
    t = Math.max(t, keptTill(this.again.get(digest) ?? 0));
    return { at: t, stored: t };
  }
  async get(digest: Hex): Promise<Uint8Array | null> {
    if (!this.works) throw new ChainError({ code: "timeout", during: "files" });
    if (digest === this.gone) return null;
    const s = this.slug(digest);
    if (!s) return this.put_.get(digest) ?? null;
    const r = await fetch(`./sets/${s}.parcel`);
    return r.ok ? new Uint8Array(await r.arrayBuffer()) : null;
  }
}
export const goneIn = (s: Stage): string | null => (s === "gone" ? SETS["harbor-boats"].file : null);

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
