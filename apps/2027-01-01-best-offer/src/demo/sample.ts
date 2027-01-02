// The sample: one week at Alder Street Finds and two other sellers, the scenario in PRODUCT.md. This
// is the only place it lives. Times are local, so "Sunday, 6 pm" reads the same everywhere.

import { keccak256, stringToHex } from "viem";
import { askNextCall, comingCall, dropCall, listCall, noShowCall, offerCall, openCall, rules, settleCall, callOffCall, type World } from "../chain/bestoffer.ts";
import { ChainError } from "../chain/errors.ts";
import { FakeFiles, type FakeContract } from "../chain/fake.ts";
import type { Files, Hex } from "../chain/ports.ts";
import { UNIT } from "../domain/cash.ts";
import { packPoster, type Color, type Poster } from "../domain/poster.ts";
import { SHUT_BYTES, commitOf, roundFor, secondOf } from "../domain/seal.ts";
import { at } from "../domain/when.ts";
import type { Scenario } from "./scenario.ts";
import sealed from "./sealed.gen.json" with { type: "json" };
import things from "./things.gen.json" with { type: "json" };

const person = (n: number) => `0x${(0x3f1c9a52d04be7a8n * BigInt(n * 7 + 3)).toString(16).padStart(40, "5").slice(-40)}`;
export const PEOPLE = {
  noor: person(1), jun: person(2), school: person(3), tomas: person(4), ines: person(5), ida: person(6), leo: person(7), mei: person(8), kit: person(9), ana: person(10), sam: person(11),
  /** Whoever is trying the sample. */
  you: person(12), nobody: person(13),
} as const;
export type Name = keyof typeof PEOPLE;

/** The guitar's eight offers, in the order they came. */
export const GUITAR_OFFERS: readonly { who: Name; name: string; dollars: number; at: number }[] = [
  { who: "ida", name: "Ida", dollars: 180, at: at(2026, 12, 28, 9, 12) },
  { who: "leo", name: "Leo", dollars: 240, at: at(2026, 12, 28, 13, 40) },
  { who: "ines", name: "Ines", dollars: 285, at: at(2026, 12, 29, 8, 5) },
  { who: "tomas", name: "Tomas", dollars: 310, at: at(2026, 12, 30, 19, 31) },
  { who: "mei", name: "Mei", dollars: 205, at: at(2026, 12, 31, 12, 20) },
  { who: "kit", name: "Kit", dollars: 160, at: at(2027, 1, 1, 18, 48) },
  { who: "ana", name: "Ana", dollars: 265, at: at(2027, 1, 2, 10, 2) },
  { who: "sam", name: "Sam", dollars: 225, at: at(2027, 1, 2, 16, 15) },
];
export const GUITAR = 1, TRUMPET = 2, ARMCHAIR = 3, CHAIR = 4, BIKE = 5;
/** The armchair's offers, sealed like the guitar's, so their names come out too. */
export const ARMCHAIR_OFFERS = (): readonly { amount: bigint; salt: Hex; name: string }[] => UPS[2]!.offers.map(([who, dollars]) => ({ amount: cash(dollars), salt: saltOf(who), name: who[0]!.toUpperCase() + who.slice(1) }));
export const saltOf = (who: Name): Hex => keccak256(stringToHex(`salt ${who}`)).slice(0, 50) as Hex;

type Thing = keyof typeof things;
interface Up { id: number; name: string; thing: Thing; by: string; seller: Name; color: Color; note: string; place: string; floor: number; hold: number; listed: number; opensAt: number; collectBy: number; offers: readonly (readonly [Name, number, number])[] }
const UPS: readonly Up[] = [
  { id: GUITAR, name: "Red guitar", thing: "guitar", by: "Alder Street Finds", seller: "noor", color: "lime", note: "Plays well. One scratch on the back.", place: "12 Alder Street", floor: 150, hold: 400, listed: at(2026, 12, 28, 9), opensAt: at(2027, 1, 3, 18), collectBy: at(2027, 1, 7, 18), offers: [] },
  { id: TRUMPET, name: "Round trumpet", thing: "trumpet", by: "Alder Street Finds", seller: "noor", color: "sky", note: "French. Needs a polish.", place: "12 Alder Street", floor: 40, hold: 120, listed: at(2026, 12, 28, 9, 5), opensAt: at(2027, 1, 4, 9), collectBy: at(2027, 1, 7, 18), offers: [["leo", 60, at(2026, 12, 29, 17, 20)], ["mei", 75, at(2026, 12, 30, 8, 15)], ["ida", 52, at(2026, 12, 30, 21, 47)], ["sam", 90, at(2026, 12, 31, 7, 2)], ["kit", 48, at(2027, 1, 1, 13, 5)]] },
  { id: ARMCHAIR, name: "Violet armchair", thing: "armchair", by: "Jun", seller: "jun", color: "pink", note: "Very comfortable. Bring two people.", place: "3 Mill Lane, 2nd floor", floor: 60, hold: 200, listed: at(2026, 12, 29, 7), opensAt: at(2027, 1, 2, 21), collectBy: at(2027, 1, 4, 12), offers: [["ana", 130, at(2026, 12, 29, 7, 4)], ["ines", 95, at(2026, 12, 29, 7, 52)], ["tomas", 140, at(2026, 12, 30, 12, 31)], ["mei", 110, at(2026, 12, 31, 17, 18)], ["leo", 70, at(2026, 12, 31, 21, 40)], ["kit", 125, at(2027, 1, 1, 6, 55)]] },
  { id: CHAIR, name: "Paris chair", thing: "chair", by: "Mill Lane School", seller: "school", color: "yellow", note: "Given by the Okafor family.", place: "The school gym", floor: 50, hold: 150, listed: at(2026, 12, 29, 8), opensAt: at(2027, 1, 4, 21), collectBy: at(2027, 1, 8, 18), offers: [["sam", 80, at(2026, 12, 30, 8, 2)], ["ida", 65, at(2026, 12, 30, 20, 45)], ["tomas", 90, at(2026, 12, 31, 14, 20)], ["ana", 75, at(2027, 1, 1, 9, 33)]] },
  // An ordinary snapshot on a busy street: it keeps its background.
  { id: BIKE, name: "Folding bike", thing: "bike", by: "Alder Street Finds", seller: "noor", color: "yellow", note: "New tires. The bell is missing.", place: "12 Alder Street", floor: 60, hold: 200, listed: at(2026, 12, 29, 9, 30), opensAt: at(2027, 1, 5, 9), collectBy: at(2027, 1, 8, 18), offers: [["kit", 85, at(2026, 12, 29, 18, 12)], ["ana", 70, at(2026, 12, 31, 9, 44)], ["ida", 105, at(2027, 1, 1, 15, 3)]] },
];
const digest = (u: Up): Hex => keccak256(stringToHex(`poster ${u.name}`));
const poster = (u: Up, image: Uint8Array | null): Poster => {
  const t: { w: number; h: number; left: number[]; right: number[]; cut?: boolean } = things[u.thing];
  return { by: u.by, note: u.note, place: u.place, color: u.color, picture: { cut: t.cut !== false, outline: { ratio: t.w / t.h, left: t.left, right: t.right } }, image };
};

/** The sample's posters, with their pictures from this site, and whatever people add while they try it. */
export class SampleFiles implements Files {
  private own = new FakeFiles();
  put(bytes: Uint8Array): Promise<Hex> { return this.own.put(bytes); }
  async get(d: Hex): Promise<Uint8Array | null> {
    const u = UPS.find((x) => digest(x) === d);
    // The chat's sample puts up one more thing, without a photo.
    if (d === keccak256(stringToHex("poster Tall lamp"))) return packPoster({ by: "Jun", note: "With a bulb.", place: "3 Mill Lane, 2nd floor", color: "lime", picture: null, image: null });
    if (!u) return this.own.get(d);
    const r = typeof document === "undefined" ? null : await fetch(`./things/${u.thing}.webp`).catch(() => null);
    return packPoster(poster(u, r?.ok ? new Uint8Array(await r.arrayBuffer()) : new Uint8Array([0])));
  }
}


type C = FakeContract<World>;
const to = (c: C, t: number): C => c.advance(t - c.now());
const cash = (n: number) => BigInt(n) * UNIT;
/** Offers on posters that the sample never opens: only their fingerprints are real. */
const dull = (who: Name, id: number): Hex => `0x${keccak256(stringToHex(`${who} ${id}`)).slice(2).repeat(5).slice(0, SHUT_BYTES * 2)}`;

/** Everything that happened up to `until`, in order. */
function week(c: C, until: number): C {
  for (const who of Object.values(PEOPLE)) c.fund(who, cash(2000));
  const acts: { at: number; run(): void }[] = [];
  for (const u of UPS) {
    acts.push({ at: u.listed, run: () => c.as(PEOPLE[u.seller]).run(listCall({ name: u.name, poster: digest(u), floor: cash(u.floor), hold: cash(u.hold), opensAt: u.opensAt, collectBy: u.collectBy })) });
    u.offers.forEach(([who, dollars, t], i) => acts.push({ at: t, run: () => c.as(PEOPLE[who]).run(offerCall(u.id, commitOf(u.id, PEOPLE[who], { amount: cash(dollars), salt: saltOf(who) }), u.id === ARMCHAIR ? (sealed[9 + i] as Hex) : dull(who, u.id), cash(u.hold), true)) }));
  }
  GUITAR_OFFERS.forEach((o, i) => acts.push({ at: o.at, run: () => c.as(PEOPLE[o.who]).run(offerCall(GUITAR, commitOf(GUITAR, PEOPLE[o.who], { amount: cash(o.dollars), salt: saltOf(o.who) }), sealed[i] as Hex, cash(400), true)) }));
  for (const a of acts.sort((x, y) => x.at - y.at)) { if (a.at > until) break; to(c, a.at); a.run(); }
  return to(c, until);
}
const OPEN = secondOf(roundFor(UPS[0]!.opensAt));
const saturday = (c: C) => week(c, at(2027, 1, 2, 17));
const sunday = (c: C) => { yours(saturday(c)); return to(c, OPEN + 2); };
const openGuitar = (c: C) => c.as(PEOPLE.noor).run(openCall(GUITAR, [...GUITAR_OFFERS.map((o, i) => ({ place: i + 1, amount: cash(o.dollars), salt: saltOf(o.who) })), { place: 9, amount: YOURS.amount, salt: YOURS.salt }]));
const sold = (c: C) => openGuitar(to(sunday(c), OPEN + 60));
/** Jun's armchair: opened on Saturday night, then nobody comes. */
const armchair = (c: C) => {
  const u = UPS[2]!;
  week(c, u.opensAt + 60).as(PEOPLE.jun).run(openCall(ARMCHAIR, u.offers.map(([who, dollars], i) => ({ place: i + 1, amount: cash(dollars), salt: saltOf(who) }))));
  return to(c, at(2027, 1, 4, 13));
};

/** The same armchair, but Tomas says on Sunday that he doesn’t want it after all. */
const dropped = (c: C) => {
  const u = UPS[2]!;
  week(c, u.opensAt + 60).as(PEOPLE.jun).run(openCall(ARMCHAIR, u.offers.map(([who, dollars], i) => ({ place: i + 1, amount: cash(dollars), salt: saltOf(who) }))));
  return to(c, at(2027, 1, 3, 10)).as(PEOPLE.tomas).run(dropCall(ARMCHAIR));
};

export const STAGES = ["start", "sealed", "soon", "open", "lost", "won", "seller", "sold", "stall", "photo", "noone", "missed", "over", "fell", "asked", "home", "new", "empty", "gone", "off", "quiet", "refused", "short", "noclock", "done"] as const;
export type Stage = (typeof STAGES)[number];
export type Opens = { at: "lot"; id: number } | { at: "stall"; who: string } | { at: "home" } | { at: "new" };
const guitar: Opens = { at: "lot", id: GUITAR }, chairs: Opens = { at: "lot", id: ARMCHAIR };
export const OPENS: Record<Stage, Opens> = {
  start: guitar, sealed: guitar, soon: guitar, open: guitar, lost: guitar, won: guitar, seller: guitar, sold: guitar, stall: { at: "stall", who: PEOPLE.noor }, photo: { at: "lot", id: BIKE }, noone: chairs, missed: chairs, over: chairs, fell: chairs, asked: chairs,
  home: { at: "home" }, new: { at: "new" }, empty: { at: "home" }, gone: { at: "lot", id: 99 }, off: { at: "lot", id: CHAIR }, quiet: { at: "lot", id: 6 }, refused: guitar, short: guitar, noclock: guitar, done: guitar,
};
/** What the visitor offers in the stages after their tap. */
export const YOURS = { amount: cash(255), salt: saltOf("you"), name: "Kim" } as const;
const yours = (c: C) => c.as(PEOPLE.you).run(offerCall(GUITAR, commitOf(GUITAR, PEOPLE.you, YOURS), sealed[8] as Hex, cash(400), true));

export const sample: Scenario<World, Stage> = {
  rules,
  start: at(2026, 12, 28, 8),
  seed: 7,
  stages: {
    start: { as: PEOPLE.you, play: saturday },
    sealed: { as: PEOPLE.you, play: (c) => { yours(saturday(c)); } },
    /** Ten seconds before the clock's number. */
    soon: { as: PEOPLE.you, play: (c) => { yours(saturday(c)); to(c, OPEN - 4); } },
    open: { as: PEOPLE.you, play: sunday },
    lost: { as: PEOPLE.you, play: sold },
    won: { as: PEOPLE.tomas, play: sold },
    seller: { as: PEOPLE.noor, play: saturday },
    sold: { as: PEOPLE.noor, play: (c) => { to(sold(c), OPEN + 7200).as(PEOPLE.tomas).run(comingCall(GUITAR, at(2027, 1, 5, 11))); } },
    stall: { as: PEOPLE.you, play: saturday },
    photo: { as: PEOPLE.you, play: saturday },
    noone: { as: PEOPLE.jun, play: armchair },
    missed: { as: PEOPLE.tomas, play: (c) => { armchair(c).as(PEOPLE.jun).run(noShowCall(ARMCHAIR)); } },
    over: { as: PEOPLE.jun, play: (c) => { armchair(c).as(PEOPLE.jun).run(noShowCall(ARMCHAIR)); to(c, at(2027, 1, 6, 14)); } },
    /** Tomas gives it up, and Ana was next. */
    fell: { as: PEOPLE.jun, play: dropped },
    asked: { as: PEOPLE.ana, play: (c) => { dropped(c).as(PEOPLE.jun).run(askNextCall(ARMCHAIR)); } },
    home: { as: PEOPLE.noor, play: saturday },
    new: { as: PEOPLE.noor, play: saturday },
    empty: { as: PEOPLE.nobody, play: saturday },
    gone: { as: PEOPLE.you, play: saturday },
    off: { as: PEOPLE.you, play: (c) => { saturday(c).as(PEOPLE.school).run(callOffCall(CHAIR)); } },
    /** Nobody made an offer. */
    quiet: { as: PEOPLE.jun, play: (c) => { const n = saturday(c).now(); c.as(PEOPLE.jun).run(listCall({ name: "Tall lamp", poster: digest({ ...UPS[2]!, name: "lamp" }), floor: cash(20), hold: cash(60), opensAt: n + 3600, collectBy: n + 90_000 })); to(c, n + 3700).run(settleCall(6)); } },
    refused: { as: PEOPLE.you, play: (c) => { saturday(c).failNext = new ChainError({ code: "declined" }); } },
    short: { as: PEOPLE.you, play: (c) => { saturday(c).fund(PEOPLE.you, -cash(1940)); } },
    noclock: { as: PEOPLE.you, play: sunday },
    done: { as: PEOPLE.noor, play: (c) => { sold(c).as(PEOPLE.tomas).run({ fn: "gotIt", args: [BigInt(GUITAR)] }); } },
  },
};

/** The stage in "#demo=<stage>", the first one for "#demo", or null for any other hash. */
export function stageFromHash(hash: string): Stage | null {
  const m = /^#demo(?:=(.*))?$/.exec(hash);
  return m ? STAGES.find((s) => s === m[1]) ?? STAGES[0] : null;
}
/**
 * Which stage of the sample to open, or null for the person's own data. The bare address opens the
 * first stage in a plain browser, where there is no chain, so the first screen is the working product.
 */
export function stageFor(hash: string, place: "app" | "browser"): Stage | null {
  return stageFromHash(hash) ?? (place === "browser" && (hash === "" || hash === "#") ? STAGES[0] : null);
}
