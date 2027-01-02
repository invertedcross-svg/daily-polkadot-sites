// The sample: one week of one lender's loans, the scenario in PRODUCT.md. This is the only place it
// lives. Times are local, so "Sunday, 6 pm" reads the same everywhere.

import { answerCall, acceptCall, backCall, claimCall, fineCall, lockCall, rules, type Signal, type World } from "../chain/deposits.ts";
import { ChainError } from "../chain/errors.ts";
import { FakeContract, FakeFiles } from "../chain/fake.ts";
import { localStore } from "../chain/host.ts";
import type { Files, Hex } from "../chain/ports.ts";
import { UNIT } from "../domain/cash.ts";
import { NOBODY } from "../domain/deposit.ts";
import { inviteHash, keyFor, lendHash, termsOf, type Offer } from "../domain/link.ts";
import { packTold, seal } from "../domain/seal.ts";
import { at } from "../domain/when.ts";
import { BOOK, type Book } from "../state/book.ts";
import { World as Phone } from "../state/world.ts";
import type { Scenario } from "./scenario.ts";

export const PEOPLE = {
  dan: "0x3f1c9a52d04be7a86c15f2b9e07d4a8831da0001",
  priya: "0x8b27e6d1905a4c3fb2e8167d95c0a4f2be100002",
  sam: "0x5a9e03c7f41b28d6e05c9a7314bf6d2087540003",
  leo: "0x1e60b8f3a92c57d40e7b1fc683a5d92e4c110004",
  mei: "0xe2f74a09c6b35d18a4e92c70f8d61b53a7e10005",
  noor: "0x90ab5c2e7f1d3468b0c5e9271fa84d63b7050006",
  ida: "0x1da4c7e95b30f28d6a1e84b7c02f93d5e6a80007",
} as const;
export type Name = keyof typeof PEOPLE;
/** The three whose phones the sample shows. */
export const PLAYERS = ["dan", "priya", "sam"] as const;
export type Player = (typeof PLAYERS)[number];

const SECRET = `0x${"5a3d".repeat(16)}` as Hex;
const ALONE = `0x${"a10e".repeat(16)}` as Hex;
const deal = (thing: string, to: string, dollars: number, backAt: number, judge: string, salt: string): Offer => ({
  thing, from: "Dan", to, judge, amount: BigInt(dollars) * UNIT, backAt, lender: PEOPLE.dan, decider: judge ? PEOPLE.sam : NOBODY, photo: null, salt,
});
export const DEALS = {
  trailer: deal("the trailer", "Priya", 150, at(2027, 1, 3, 18), "Sam", "t"),
  hall: deal("the hall", "Leo", 100, at(2026, 12, 30, 10), "Sam", "h"),
  camera: deal("the camera", "Mei", 400, at(2027, 1, 2, 9), "", "c"),
  flat: deal("the flat", "Noor", 300, at(2027, 1, 9, 11), "Sam", "f"),
  washer: { ...deal("the pressure washer", "Dan", 60, at(2027, 1, 4, 17), "", "w"), from: "Ida", lender: PEOPLE.ida },
} satisfies Record<string, Offer>;
export type Deal = keyof typeof DEALS;
/** The four sentences the first screen can open with. */
export const EXAMPLES = ["trailer", "flat", "hall", "camera"] as const;

export const keyTo = (d: Deal): Hex => keyFor(DEALS[d].judge ? SECRET : ALONE, termsOf(DEALS[d]));
export const linkTo = (d: Deal): string => lendHash(DEALS[d], keyTo(d));
export const INVITE = inviteHash({ from: "Dan", name: "Sam", lender: PEOPLE.dan, secret: SECRET });
/** What Dan says about the trailer, short enough to sit in the claim itself. */
export const WORDS = "A corner of the ramp broke off";
/** Stands for the sealed photo and words behind Dan’s claim. SampleFiles knows it. */
export const SHOWN = `0x${"70".repeat(32)}` as Hex;

/** What one of the phones remembers. `made`: the trailer's link is out. */
export const sampleBook = (who: Name, made = true): Book => ({
  me: who[0]!.toUpperCase() + who.slice(1),
  links: Object.fromEntries((Object.keys(DEALS) as Deal[]).filter((d) => made || d !== "trailer").map((d) => [termsOf(DEALS[d]), { hash: linkTo(d), at: 0 }])),
  judges: who === "dan" ? [{ name: "Sam", secret: SECRET, address: PEOPLE.sam }] : [],
  askers: who === "sam" ? { [PEOPLE.dan]: { from: "Dan", name: "Sam", secret: SECRET } } : {},
});

/** One person's phone for the chat, on a contract of its own making: for the tests and the transcript. */
export async function phoneOf(c: FakeContract<World>, who: Name, book: Book = sampleBook(who)): Promise<Phone> {
  const kv = localStore(null);
  let n = 0;
  await kv.set(BOOK, book);
  return new Phone({
    sample: true, kv, files: new FakeFiles(), reader: async () => c.as(PEOPLE[who]), signer: async () => c.as(PEOPLE[who]), username: async () => null,
    live: { live: () => false, publish: async () => false, subscribe: () => () => undefined }, random: (k) => `0x${(++n).toString(16).padStart(k * 2, "0")}` as Hex,
  });
}

/** The sample's files: what people add while they try it, and the photo behind Dan's claim. */
export class SampleFiles implements Files {
  private own = new FakeFiles();
  put(bytes: Uint8Array): Promise<Hex> { return this.own.put(bytes); }
  async get(digest: Hex): Promise<Uint8Array | null> {
    if (digest !== SHOWN) return this.own.get(digest);
    const r = await fetch("./photos/ramp-close.webp").catch(() => null);
    const after = r?.ok ? new Uint8Array(await r.arrayBuffer()) : null;
    return seal(packTold({ thing: DEALS.trailer.thing, from: "Dan", to: "Priya", words: WORDS, before: null, after }), keyTo("trailer"));
  }
}

type C = FakeContract<World>;
const to = (c: C, t: number) => c.advance(t - c.now());
const lock = (c: C, d: Deal, who: Name) => c.as(PEOPLE[who]).run(lockCall({ ...DEALS[d], terms: termsOf(DEALS[d]) }));
/** Up to Friday, January 1, 10 am: four loans, two of them over. */
const before = (c: C): C => {
  for (const who of Object.values(PEOPLE)) c.fund(who, 900n * UNIT);
  lock(c, "hall", "leo");
  lock(to(c, at(2026, 12, 29, 9)), "camera", "mei");
  lock(to(c, at(2026, 12, 30, 9)), "flat", "noor");
  to(c, at(2026, 12, 30, 10, 5)).as(PEOPLE.leo).run(backCall(1));
  to(c, at(2026, 12, 31, 19)).as(PEOPLE.dan).run(fineCall(2));
  lock(c, "washer", "dan");
  return to(c, at(2027, 1, 1, 10));
};
/** The trailer is loan 5. Its number is the same in every stage. */
export const TRAILER = 5;
const friday = (c: C) => lock(to(before(c), at(2027, 1, 1, 10, 20)), "trailer", "priya");
const sunday = (c: C) => to(friday(c), at(2027, 1, 3, 14));
const asked = (c: C) => to(to(friday(c), at(2027, 1, 3, 16)).as(PEOPLE.dan).run(claimCall(TRAILER, 40n * UNIT, SHOWN)), at(2027, 1, 3, 16, 10));
const offered = (c: C) => to(asked(c), at(2027, 1, 3, 17)).as(PEOPLE.priya).run(answerCall(TRAILER, 25n * UNIT));

/** A contract where the trailer is out with Priya, for the tests. */
export const openTrailer = (): C => sunday(new FakeContract(rules, at(2026, 12, 28, 9)));

export const STAGES = ["start", "loans", "join", "held", "out", "due", "asked", "offered", "settle", "settled", "home", "invite", "short", "used", "late", "declined", "empty"] as const;
export type Stage = (typeof STAGES)[number];
/** Where each stage opens: a screen, or a hash the way a link would. */
export const OPENS: Record<Stage, string> = {
  start: "write", loans: "loans", join: linkTo("trailer"), held: "loan", out: "loan", due: "loan", asked: "loan", offered: "loan", settle: "loan", settled: "loan",
  home: "loan", invite: INVITE, short: linkTo("trailer"), used: linkTo("trailer"), late: linkTo("trailer"), declined: "loan", empty: "write",
};
/** Nobody yet: a phone that has never lent or borrowed. */
const NEW = "0x00c1a7e95b30f28d6a1e84b7c02f93d5e6a80009";

export const sample: Scenario<World, Signal, Stage> = {
  rules,
  start: at(2026, 12, 28, 9),
  seed: 7,
  stages: {
    start: { as: PEOPLE.dan, play: before },
    loans: { as: PEOPLE.dan, play: (c) => { asked(c); } },
    join: { as: PEOPLE.priya, play: before },
    held: { as: PEOPLE.dan, play: sunday },
    out: { as: PEOPLE.priya, play: sunday },
    due: { as: PEOPLE.priya, play: (c) => { to(sunday(c), at(2027, 1, 3, 18, 5)); } },
    asked: { as: PEOPLE.priya, play: asked },
    offered: { as: PEOPLE.dan, play: offered },
    settle: { as: PEOPLE.sam, play: offered },
    settled: { as: PEOPLE.priya, play: (c) => { to(offered(c), at(2027, 1, 3, 17, 5)).as(PEOPLE.dan).run(acceptCall(TRAILER, 25n * UNIT)); } },
    home: { as: PEOPLE.priya, play: (c) => { sunday(c).as(PEOPLE.dan).run(fineCall(TRAILER)); } },
    invite: { as: PEOPLE.sam, play: before },
    /** Priya has less in the app than the deposit. */
    short: { as: PEOPLE.priya, play: (c) => { before(c).fund(PEOPLE.priya, -880n * UNIT); } },
    /** Someone else already put the money down on this link. */
    used: { as: PEOPLE.priya, play: (c) => { lock(before(c), "trailer", "leo"); } },
    late: { as: PEOPLE.priya, play: (c) => { to(before(c), at(2027, 1, 4, 9)); } },
    /** The next yes is turned down in the app. */
    declined: { as: PEOPLE.dan, play: (c) => { sunday(c).failNext = new ChainError({ code: "declined" }); } },
    empty: { as: NEW, play: before },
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
 * the first screen is the working product and never a cover with a "Try the demo" button. Inside the
 * Polkadot app the bare address shows the person's own data. Any other hash is a link to real data.
 */
export function stageFor(hash: string, place: "app" | "browser"): Stage | null {
  return stageFromHash(hash) ?? (place === "browser" && (hash === "" || hash === "#") ? STAGES[0] : null);
}
