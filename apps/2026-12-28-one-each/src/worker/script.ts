// What the chat says and offers. It works out the room afresh from the contract, every 15 seconds and
// before every answer, so it never holds a state of its own.

import type { Failure } from "../chain/errors.ts";
import { againCall, collectCall, drawCall, giveCall, joinCall, moreCall, passCall, readAll, sealCall, type Proof, type Seen } from "../chain/gives.ts";
import type { Contract, Hex } from "../chain/ports.ts";
import { WEEK, DAY, left, people, turnOf, winners, type Giveaway, type Mine, type Offer, type Round } from "../domain/give.ts";
import { many, nextTime, rhythm, shapeFor, tidy } from "../domain/say.ts";
import { clock, inline, setDay } from "../domain/when.ts";
import { APP_URL, LABEL, WEB_URL } from "../site.ts";
import { giveHash } from "../domain/link.ts";
import type { Happening, Reply, RoomView, Script, Words } from "./bot.ts";
import type { Option } from "./text.ts";

/** The product's one room. Registered first, because "Proceed in chat" opens the first room it finds. */
export const HOME: { source: string; name: string; acts: boolean } = { source: `${LABEL}/home`, name: "One Each", acts: true };

export interface Status { signedIn: boolean; account: boolean; rooms: number; problem: string | null; build: string; app: string }
const how = "To give, type it: “12 loaves, side door, Saturday 10 am, every week”.";
export const homeWords = {
  hello: `One each, for real people. ${how}`,
  updated: (build: string) => `Updated, build ${build}.`,
  status: (s: Status) => `${s.signedIn ? "Signed in" : s.account ? "Reading only" : "No account yet"}. Build ${s.build}, ${s.app}.${s.problem ? ` Last problem: ${s.problem}` : ""}`,
};

const failed: Partial<Record<Failure["code"], string>> = { "no-account": "Open the page and sign in first.", "not-allowed": "The app wasn’t allowed to send.", declined: "You turned it down.", timeout: "The network took too long.", "fees-short": "There isn’t enough for the network’s fee." };
const reverted: Record<string, string> = { NotAPerson: "The app hasn’t checked you’re a person yet.", NoProof: "The app didn’t answer.", NoneLeft: "Someone took the last one.", TooEarly: "Not yet. A moment more." };
const words: Words = {
  ask: "Reply with a number:",
  yes: "Yes",
  no: "No",
  dropped: "Nothing sent.",
  sending: "Say yes in the app.",
  expired: "That’s no longer open.",
  busy: "One moment.",
  offline: "I can’t reach the network.",
  noAccount: "Open the page and sign in first.",
  failure: (f, sent) => `${(f.code === "reverted" ? reverted[f.name] ?? "That has moved on." : failed[f.code]) ?? "The network turned it down."}${sent === "unknown" ? " It may still go through. Look first." : ""}`,
};

export interface Deps { box(): Promise<Hex>; proof(g: Giveaway): Promise<Proof> }

/** One round as this person hears of it. */
function tell(s: Seen, round: number, r: Round, m: Mine, me: string, now: number, newest: boolean): { events: Happening[]; options: Option[] } {
  const { id, g } = s, key = `${id} ${round}`, n = people(r), what = many(r.count, g.what), turn = turnOf(r, m, now);
  const events: Happening[] = [], options: Option[] = [];
  const say = (k: string, text: string, notify = true) => { events.push({ key: `${key} ${k}`, text, catchUp: true, ...(notify ? { notify: `One Each: ${text}` } : {}) }); };
  const offer = (does: string, title: string) => { options.push({ id: `${does} ${id} ${round}`, title }); };
  const when = inline(r.closesAt, now);
  if (g.giver === me) {
    if (r.phase === "open" && newest) {
      if (now >= r.closesAt) { say("due", `Time’s up: ${n} in line for ${what}.`); offer("seal", `Draw for ${g.what}`); }
      else if (n > 0) say(n > r.count ? "short" : "some", n > r.count ? `More want ${g.what} than there are. A draw ${when} settles it.` : `Someone’s in line for ${g.what}. Draw ${when}.`, n > r.count);
    }
    if (r.phase === "sealed") offer("draw", `See who got ${g.what}`);
    if (r.phase === "drawn") {
      say("drawn", `${winners(r)} got ${g.what}, ${Math.max(0, n - r.count - r.passed)} didn’t.${g.place ? "" : ` Send the codes: ${APP_URL}${giveHash(id)}`}`);
      if (r.collected > 0) say(`at ${r.collected}`, `${r.collected} of ${winners(r)} ${g.what} handed over.`, false);
      if (newest) offer("again", `Give ${what} again`);
    }
    return { events, options };
  }
  if (turn === "join" && m.first) say("first", `${what}, ${when}. You missed out last time, so you go first.`);
  if (turn === "join") offer("join", `${g.what}: one for me`);
  if (turn === "leftover" && newest) offer("join", `${left(r)} ${g.what} left: one for me`);
  if (turn === "in") say("in", `You’re in line for ${g.what}. Draw ${when}.`, false);
  if (turn === "draw" && m.state === "in") offer("seal", `Draw for ${g.what}`);
  if (turn === "drawing" && m.state === "in") offer("draw", `See if I got one`);
  if (turn === "got") {
    if (g.place) { say("got", `You got one of the ${g.what}: number ${m.rank}, ${g.place}.`); offer("collect", "I’m here, hand it over"); }
    else if (BigInt(r.codes) > 0n) say("code", `Your code for ${g.what} is here: ${APP_URL}${giveHash(id)}`);
    else say("got", `You got one of the ${g.what}. The code follows.`);
    if (g.place || BigInt(r.codes) === 0n) offer("pass", `Pass my ${g.what} on`);
  }
  if (turn === "missed") say("missed", `No luck with ${g.what} this time. You go first ${nextTime(g.every)}.`);
  return { events, options };
}

const DAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
/** "12 loaves, side door, Saturday 10 am, every week" as an offer, or null when it starts with no number. */
export function readOffer(text: string, now: number): Offer | null {
  const [head, ...rest] = text.split(",").map((s) => s.trim());
  const m = /^(?:give\s+)?(\d{1,6})\s+(.+)$/i.exec(head ?? "");
  if (!m || Number(m[1]) < 1) return null;
  const o: Offer = { from: "", what: tidy(m[2]!, 60), place: "", count: Number(m[1]), who: "person", closesAt: 0, every: 0, shape: shapeFor(m[2]!), color: 0 };
  let [day, hour] = [-1, 10];
  for (const part of rest) {
    const low = part.toLowerCase();
    const d = DAYS.findIndex((x) => new RegExp(`\\b${x.slice(0, 3)}(${x.slice(3)})?\\b`).test(low)), h = /\b(\d{1,2})\s*(am|pm)\b/.exec(low);
    if (/^every\b|^(weekly|daily)$/.test(low)) o.every = /day|daily/.test(low) && d < 0 ? DAY : WEEK;
    else if (/^anyone$/.test(low)) o.who = "account";
    else if (/^from\s/.test(low)) o.from = tidy(part.slice(5), 40);
    else if (d >= 0 || h || /^(today|tomorrow)\b/.test(low)) {
      if (h) hour = (Number(h[1]) % 12) + (h[2] === "pm" ? 12 : 0);
      day = low.startsWith("today") ? 0 : low.startsWith("tomorrow") ? 1 : d >= 0 ? (d - new Date(now * 1000).getDay() + 7) % 7 : day;
    } else o.place = tidy(o.place ? `${o.place}, ${part}` : part, 120);
  }
  const first = day < 0 ? 1 : day;
  o.closesAt = setDay(now, first, hour);
  if (o.closesAt <= now) o.closesAt = setDay(now, first + (day > 0 || first === 0 ? 7 : 1), hour);
  return o;
}

export function makeScript(d: Deps): Script {
  const act = async (s: Seen, round: number, r: Round, what: string, now: number): Promise<Reply> => {
    const { id, g } = s, tells = (k: string) => `${id} ${round} ${k}`;
    switch (what) {
      case "join": return { call: joinCall(id, round, await d.box(), await d.proof(g)), done: r.phase === "drawn" ? "It’s yours." : `You’re in. Draw ${inline(r.closesAt, now)}.`, tells: tells("in") };
      case "seal": return { call: sealCall(id, round), done: people(r) > r.count ? "Names are in. A block nobody has seen yet picks." : "Enough for everyone." };
      case "draw": return { call: drawCall(id, round), done: "Drawn." };
      case "collect": return { call: collectCall(id, round), review: "Are you there now? It works once.", done: `Handed over, ${clock(now)}.` };
      case "pass": return { call: passCall(id, round), review: "Give yours to the next in line? You can’t take it back.", done: "Passed on." };
      default: { const at = g.every ? r.closesAt + g.every : setDay(now, 1, 10); return { call: againCall(id, g.count, at), review: `${many(g.count, g.what)} again, draw ${inline(at, now)}?`, done: `Open. Same link: ${WEB_URL}${giveHash(id)}` }; }
    }
  };
  return {
    words,
    async look(c, me): Promise<RoomView[]> {
      const told = (await readAll(c)).flatMap((s) => [...(s.before ? [tell(s, s.before.round, s.before.r, s.before.m, me, c.now(), false)] : []), tell(s, s.round, s.r, s.m, me, c.now(), true)]);
      // Events the oldest first, as a chat reads. What can be done now comes before what is for next time.
      return [{ source: HOME.source, name: HOME.name, events: [...told].reverse().flatMap((t) => t.events), options: told.flatMap((t) => t.options).slice(0, 6) }];
    },
    async act(c, _me, _room, option) {
      const [what, id, round] = option.id.split(" "), s = (await readAll(c)).find((x) => x.id === Number(id));
      if (!s) return { say: words.expired };
      const r = Number(round) === s.round ? s.r : s.before!.r;
      return act(s, Number(round), r, what!, c.now());
    },
    async read(c, me, _room, text) {
      const now = c.now(), plus = /^\s*\+\s*(\d{1,5})\b/.exec(text);
      if (plus) {
        const s = (await readAll(c)).find((x) => x.g.giver === me), k = Number(plus[1]);
        if (!s || k < 1) return { say: how };
        const at = s.r.phase === "open" && s.before && s.before.r.phase === "drawn" && s.before.r.collected < winners(s.before.r) ? s.before : s;
        return { call: moreCall(s.id, at.round, k), review: `${k} more ${s.g.what}? You can’t take them back.`, done: `${many(at.r.count + k, s.g.what)} now.` };
      }
      const o = readOffer(text, now);
      if (!o) return { say: how };
      return { call: giveCall(o), review: `Give away ${many(o.count, o.what)}, ${o.place || "sent as a code"}? ${rhythm(o, now)}. ${o.who === "person" ? "One per real person." : "One per account."}`, done: `Open. Share it from here: ${APP_URL}` };
    },
  };
}
