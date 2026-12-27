// The sample from PRODUCT.md, and the only place it lives: a tutor, an accountants' office and a
// rehearsal room, in New York in the week of December 15, 2026. It opens on Wednesday at 6:10 pm.

import { ChainError } from "../chain/errors.ts";
import type { FakeContract } from "../chain/fake.ts";
import { addPersonCall, askCall, keepOnCall, openPageCall, readyCall, roomOfAsk, roomOfPage, rules, setOpenCall, startCall, stopCall, type Desk, type Signal } from "../chain/minute.ts";
import { UNIT } from "../domain/cash.ts";
import { leftBehind, WAIT, type Terms } from "../domain/meter.ts";
import { keysFrom, packNote, seal, type Note } from "../domain/seal.ts";
import type { Place } from "../ui/place.ts";
import type { Scenario } from "./scenario.ts";

export const PEOPLE = {
  lina: "0x00000000000000000000000000000000000a0a01",
  theo: "0x000000000000000000000000000000000070e002",
  mona: "0x0000000000000000000000000000000000a0a403",
  raj: "0x00000000000000000000000000000000000ba104",
  ivy: "0x00000000000000000000000000000000001b7905",
  dev: "0x0000000000000000000000000000000000d0be06",
  june: "0x000000000000000000000000000000000010ae07",
  kit: "0x00000000000000000000000000000000000c1708",
  ada: "0x00000000000000000000000000000000000ada09",
  sam: "0x000000000000000000000000000000000005a30a",
} as const;
export type Name = keyof typeof PEOPLE;
const shown = (n: Name) => `${n[0]!.toUpperCase()}${n.slice(1)}`;
export const nameOf = (who: string | null): string => { const n = (Object.keys(PEOPLE) as Name[]).find((x) => PEOPLE[x] === who); return n ? shown(n) : ""; };
/** Secret bytes of the sample's people. Real ones never leave the phone. */
export const secretOf = (who: string): Uint8Array => new Uint8Array(32).fill(parseInt(who.slice(-2), 16));

export const HARBOR = 1, ROOM = 2, LINA = 3;
/** What each trade on the first screen would write, in the order of its prices. */
export const TRADES = [
  { name: "Room Two", about: "Rehearsal room, drums and two amps" },
  { name: "Lina Duarte", about: "Portuguese, any level" },
  { name: "Harbor Books", about: "Questions about your accounts" },
] as const;
const TERMS: Record<number, Terms> = {
  [HARBOR]: { ...TRADES[2], rate: 3n * UNIT, free: 0, every: 10, walkIn: false },
  [ROOM]: { ...TRADES[0], rate: (UNIT * 2n) / 5n, free: 0, every: 30, walkIn: true },
  [LINA]: { ...TRADES[1], rate: UNIT, free: 2, every: 10, walkIn: false },
};
export const NOTES: Partial<Record<Name, Note>> = {
  theo: { name: "Theo", reach: "+1 212 555 0142", about: "Two quick questions before my exam" },
  june: { name: "June", reach: "+1 212 555 0177", about: "Can I claim my van?" },
  ada: { name: "Ada", reach: "ada@post.example", about: "" },
  sam: { name: "Sam", reach: "+1 212 555 0119", about: "" },
};

const WED_610 = 1_797_462_600;
const MINUTE = 60;
type C = FakeContract<Desk>;
const as = (c: C, n: Name) => c.as(PEOPLE[n]);
/** The same 88 bytes for the same ask, so the sample is the same every time. */
const bytes = (n: number) => Uint8Array.from({ length: 88 }, (_, i) => (i * 37 + n * 101 + 11) & 255);
export function sealFor(c: C, page: number, note: Note): string {
  const d = c.peek();
  return seal(packNote(note), d.pages[page - 1]!.people.map((p) => p.key), bytes(d.asks.length + 1)) ?? "0x";
}
export const asking = (c: C, n: Name, page: number, dollars: number): C => askFor(c, n, page, BigInt(dollars) * UNIT);
const askFor = (c: C, n: Name, page: number, sum: bigint): C => {
  const p = c.peek().pages[page - 1]!, note = NOTES[n];
  return as(c, n).run(askCall(c, page, p.version, sum, note && !p.terms.walkIn ? sealFor(c, page, note) : "0x"));
};
const last = (c: C) => c.peek().asks.length;
const until = (c: C, id = last(c)) => c.peek().asks[id - 1]!.until;
const key = (n: Name) => keysFrom(secretOf(PEOPLE[n])).public;

/** Tuesday: the accountants and the room have their pages. */
function town(c: C): C {
  for (const who of Object.values(PEOPLE)) c.fund(who, 60n * UNIT);
  as(c, "mona").run(openPageCall(TERMS[HARBOR]!, "Mona", key("mona")));
  for (const n of ["raj", "ivy"] as const) c.run(addPersonCall(HARBOR, { who: PEOPLE[n], name: shown(n), key: key(n) }));
  return as(c, "dev").run(openPageCall(TERMS[ROOM]!, "", key("dev")));
}
/** Lina has hers too. */
const opened = (c: C): C => as(town(c), "lina").run(openPageCall(TERMS[LINA]!, "Lina", key("lina")));
function call(c: C, n: Name, dollars: number, mins: number): C {
  asking(c, n, LINA, dollars).advance(MINUTE);
  as(c, "lina").run(readyCall(last(c))).advance(MINUTE);
  as(c, n).run(startCall(last(c)));
  const over = c.clock + mins * MINUTE + 12;
  while (until(c) < over) { c.advance(until(c) - c.clock); c.run(keepOnCall(c, last(c))); }
  return c.advance(over - c.clock).run(stopCall(last(c)));
}
/** Wednesday, 6:10 pm, with two calls behind her. */
function evening(c: C): C {
  opened(c).advance(23 * 3600);
  call(c, "ada", 15, 9).advance(3600);
  call(c, "sam", 25, 22);
  return c.advance(WED_610 - c.clock);
}
export const asked = (c: C): C => asking(evening(c), "theo", LINA, 15);
export const readied = (c: C): C => as(asked(c).advance(2 * MINUTE), "lina").run(readyCall(last(c)));
/** The clock starts at 6:13. */
const started = (c: C): C => as(readied(c).advance(MINUTE), "theo").run(startCall(last(c)));
const stands = (c: C): C => started(c).advance(12 * MINUTE + 20);
const kept = (c: C): C => { started(c).advance(12 * MINUTE); return c.run(keepOnCall(c, last(c))); };
const finished = (c: C): C => kept(c).advance(4 * MINUTE + 9).run(stopCall(last(c)));

export const STAGES = [
  "start", "desk-new", "desk", "asked", "ready", "running", "still", "over",
  "page", "harbor", "room", "waiting", "nobody", "lina-ready", "talking", "still-talking", "used-up", "stopped",
  "room-running", "room-in-use", "closed", "refused", "people", "join", "add",
] as const;
export type Stage = (typeof STAGES)[number];

type Play = (c: C) => void;
const on = (n: Name, place: Place, play: Play) => ({ as: PEOPLE[n], place, play });
const CALL = 3;
export const sample: Scenario<Desk, Signal, Stage> & { stages: Record<Stage, { as: string; place: Place; play: Play }> } = {
  rules,
  start: WED_610 - 31 * 3600,
  seed: 27,
  stages: {
    start: on("lina", { at: "price" }, (c) => { town(c).advance(4 * 3600); }),
    "desk-new": on("lina", { at: "desk", id: LINA }, (c) => { opened(c).advance(600); }),
    desk: on("lina", { at: "desk", id: LINA }, evening),
    asked: on("lina", { at: "desk", id: LINA }, (c) => { asked(c).advance(40); }),
    ready: on("lina", { at: "call", id: CALL }, (c) => { readied(c).advance(20); }),
    running: on("lina", { at: "call", id: CALL }, (c) => { started(c).advance(8 * MINUTE + 30); }),
    still: on("lina", { at: "call", id: CALL }, stands),
    over: on("lina", { at: "call", id: CALL }, finished),
    page: on("theo", { at: "page", id: LINA }, evening),
    harbor: on("june", { at: "page", id: HARBOR }, evening),
    room: on("kit", { at: "page", id: ROOM }, evening),
    waiting: on("theo", { at: "call", id: CALL }, (c) => { asked(c).advance(40); }),
    /** The accountants: $30 in, and 15 minutes with no answer. */
    nobody: on("june", { at: "call", id: CALL }, (c) => { asking(evening(c), "june", HARBOR, 30).advance(WAIT + 60); }),
    "lina-ready": on("theo", { at: "call", id: CALL }, (c) => { readied(c).advance(20); }),
    talking: on("theo", { at: "call", id: CALL }, (c) => { started(c).advance(8 * MINUTE + 30); }),
    "still-talking": on("theo", { at: "call", id: CALL }, stands),
    "used-up": on("theo", { at: "call", id: CALL }, (c) => { kept(c).advance(5 * MINUTE + 5); }),
    stopped: on("theo", { at: "call", id: CALL }, finished),
    "room-running": on("kit", { at: "call", id: CALL }, (c) => { asking(evening(c), "kit", ROOM, 24).advance(23 * MINUTE); }),
    "room-in-use": on("june", { at: "page", id: ROOM }, (c) => { asking(evening(c), "kit", ROOM, 24).advance(23 * MINUTE); }),
    closed: on("theo", { at: "page", id: LINA }, (c) => { as(evening(c), "lina").run(setOpenCall(LINA, false)); }),
    /** The next send is turned down in the app. */
    refused: on("theo", { at: "page", id: LINA }, (c) => { evening(c).failNext = new ChainError({ code: "declined" }); }),
    people: on("mona", { at: "people", id: HARBOR }, evening),
    join: on("ada", { at: "join", id: HARBOR }, evening),
    add: on("mona", { at: "add", id: HARBOR, who: PEOPLE.ada, name: "Ada", key: key("ada") }, evening),
  },
  live: {
    page: [{ after: 0, room: roomOfPage(LINA), who: PEOPLE.lina, signal: { kind: "free", till: WED_610 + 50 * MINUTE } }],
    talking: [{ after: 0, room: roomOfAsk(CALL), who: PEOPLE.lina, signal: { kind: "here" } }],
    running: [{ after: 0, room: roomOfAsk(CALL), who: PEOPLE.theo, signal: { kind: "here" } }],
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

/** What the other side does next in the story, on the sample only. Null when it's this phone's turn. */
export function nextMove(c: C, me: string): { say: string; run(): void } | null {
  const d = c.peek(), mine = (id: number) => d.pages[id - 1]!.people.some((p) => p.who === me);
  const id = d.asks.reduce((at, x, i) => (x.state !== "over" && (x.caller === me || mine(x.page)) ? i + 1 : at), 0), a = d.asks[id - 1];
  const by = (who: string, f: () => void) => () => { c.as(who); f(); c.as(me); };
  if (!a) {
    const p = d.pages.reduce((at, x, i) => (x.owner === me ? i + 1 : at), 0);
    if (p === 0 || !d.pages[p - 1]!.open) return null;
    const t = d.pages[p - 1]!.terms, sum = t.rate * BigInt(t.walkIn ? 60 : t.rate >= 2n * UNIT ? 10 : 15);
    return { say: t.walkIn ? "Theo walks in" : "Theo asks", run: () => { c.fund(PEOPLE.theo, sum); askFor(c, "theo", p, sum); c.as(me); } };
  }
  if (leftBehind(a, c.clock)) return null;
  const seller = d.pages[a.page - 1]!, first = nameOf(seller.owner === me ? a.caller : a.who ?? seller.owner);
  if (a.caller === me) return a.state === "asked" ? { say: `${first} is ready`, run: by(seller.owner, () => c.run(readyCall(id))) } : null;
  if (a.state === "ready") return { say: `${first} starts it`, run: by(a.caller, () => c.run(startCall(id))) };
  if (a.state === "running" && c.clock >= a.until) return { say: `${first} keeps going`, run: by(a.caller, () => { try { c.run(keepOnCall(c, id)); } catch { c.run(stopCall(id)); } }) };
  return null;
}
