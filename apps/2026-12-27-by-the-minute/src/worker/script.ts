// What the chat says and offers. One room does a whole call for both sides: ask, ready, start, still
// talking, stop, and what it came to. script.look() is a pure reading of the contract, because it runs
// every 15 seconds and before every answer.
//
// Starting, keeping on and stopping ask no second question: the caller agreed to the limit when they
// asked, and every extra tap would cost them time.

import { askCall, asksBy, asksOf, keepOnCall, pagesOf, readAsks, readPage, readyCall, setOpenCall, startCall, stopCall, stopForCall, type AskSeen, type PageSeen } from "../chain/minute.ts";
import type { Contract } from "../chain/ports.ts";
import { parseCash } from "../domain/cash.ts";
import { counted, leftBehind, runsTo, still, usedUp, WAIT } from "../domain/meter.ts";
import { keysFrom, packNote, seal, unpackNote, unseal, type Note } from "../domain/seal.ts";
import { clock, minutes, money, price, trouble } from "../domain/words.ts";
import { idFromHash, LABEL, pageLink } from "../site.ts";
import type { Happening, Reply, RoomView, Script, Words } from "./bot.ts";
import type { Option } from "./text.ts";

export const HOME: { source: string; name: string; acts: boolean } = { source: `${LABEL}/home`, name: "By the Minute", acts: true };

export interface Status { signedIn: boolean; account: boolean; rooms: number; problem: string | null; build: string; app: string }
export const homeWords = {
  hello: "Hi. I’ll tell you when someone wants your time, and run the clock from here.",
  updated: (build: string) => `Updated (${build}).`,
  status: (x: Status) => `${x.signedIn ? "Signed in" : x.account ? "Reading only" : "No account yet"}. Build ${x.build}, ${x.app}.${x.problem ? ` Last problem: ${x.problem}.` : ""}`,
};

const words: Words = {
  ask: "Reply with a number:",
  yes: "Yes",
  no: "No",
  dropped: "OK, nothing sent.",
  sending: "Approve it in the app.",
  expired: "That’s over. Now you can:",
  busy: "Still waiting for the last one.",
  offline: "I can’t reach the clock. Try again in a minute.",
  noAccount: "Open the page and sign in first.",
  failure: trouble,
};

/** What the page and the chat both keep on this phone. */
export interface Kept {
  /** The secret that opens callers' notes. */
  secret(): Promise<Uint8Array>;
  /** What this person last left as a caller. */
  me(): Promise<{ name: string; reach: string } | null>;
  /** Names of callers whose note is gone, because the call is over. */
  names(): Promise<Record<string, string>>;
  random(n: number): Uint8Array;
}
interface Seen { a: AskSeen; p: PageSeen; mine: boolean; note: Note | null; other: string }

const whole = (s: string) => s.replace(/\u00a0/g, " ");
const recent = (a: AskSeen, now: number) => a.state !== "over" || now - a.endedAt < 3600;

export function makeScript(kept: Kept): Script {
  const notes = new Map<number, Note | null>();
  const noteOf = async (a: AskSeen): Promise<Note | null> => {
    if (!notes.has(a.id) && a.sealed !== "0x") notes.set(a.id, unpackNote(unseal(a.sealed, keysFrom(await kept.secret()).secret)));
    return notes.get(a.id) ?? null;
  };
  const seen = async (c: Contract, a: AskSeen, me: string): Promise<Seen> => {
    const p = await readPage(c, a.page), mine = a.caller === me, note = mine ? null : await noteOf(a);
    const person = p.people.find((x) => x.who === a.who)?.name || p.terms.name;
    return { a, p, mine, note, other: mine ? person : note?.name || (await kept.names())[a.id] || "Someone" };
  };

  /** Calls that matter now, the newest last, so the newest message is about the newest call. */
  async function scene(c: Contract, me: string): Promise<{ calls: Seen[]; pages: PageSeen[] }> {
    const [asks, pages] = await Promise.all([asksBy(c, me, 3), pagesOf(c, me, 3)]);
    const onMine = (await Promise.all(pages.map((p) => asksOf(c, p.id, 6)))).flat().filter((a) => a.who === null || a.who === me || me === pages.find((p) => p.id === a.page)?.owner);
    const all = [...asks, ...onMine].filter((a) => recent(a, c.now())).sort((x, y) => x.id - y.id);
    return { calls: await Promise.all(all.map((a) => seen(c, a, me))), pages };
  }

  function forCaller({ a, p, other }: Seen, now: number, e: Happening[], o: Option[]): void {
    const { mins, cost } = counted(a, now), limit = money(a.limit), key = (what: string) => `${what}:${a.id}`;
    if (a.state === "over") {
      e.push(a.mins > 0
        ? { key: key("over"), text: `Stopped at ${whole(minutes(a.mins))}. ${money(a.paid)} paid, ${money(a.limit - a.paid)} back.`, catchUp: true }
        : { key: key("back"), text: a.endedBy === a.caller ? `Your ${limit} is back.` : `${other} can’t right now. Your ${limit} is back.`, catchUp: true });
      o.push({ id: `again:${a.page}:${a.limit}`, title: `Ask ${other} again` });
      return;
    }
    if (a.state !== "running") {
      if (leftBehind(a, now)) e.push({ key: key("nobody"), text: `Nobody answered. Take your ${limit} back.`, catchUp: true, notify: `Nobody answered. Your ${limit} is waiting for you` });
      else if (a.state === "asked") e.push({ key: key("asked"), text: `Waiting for ${p.terms.name}, until ${whole(clock(a.at + WAIT))}.`, catchUp: true });
      else {
        e.push({ key: key("ready"), text: `${other} is ready. Start when you’re talking.`, catchUp: true, notify: `${other} is ready for you` });
        o.push({ id: `start:${a.id}`, title: "Start the clock" });
      }
      o.push({ id: `stop:${a.id}`, title: `Take ${limit} back` });
      return;
    }
    e.push({ key: key("on"), text: `Running. ${money(a.rate)} a minute${a.free ? ` after ${whole(minutes(a.free))}` : ""}.`, catchUp: true });
    const asks = now >= a.until - 60;
    if (asks && usedUp(a)) e.push({ key: `used:${a.id}:${a.until}`, text: `That’s all ${limit}. Type a sum to go on, like “5”.`, catchUp: true, notify: `That’s all ${limit}` });
    else if (asks) {
      e.push({ key: `still:${a.id}:${a.until}`, text: `Still talking? ${whole(minutes(mins))}, ${money(cost)}.`, catchUp: true, notify: "Still talking? The clock is about to stand still" });
      o.push({ id: `keep:${a.id}`, title: "Keep going" });
    }
    o.push({ id: `stop:${a.id}`, title: "Stop the clock" });
  }

  function forSeller({ a, p, note, other }: Seen, now: number, e: Happening[], o: Option[]): void {
    const { mins, cost } = counted(a, now), limit = money(a.limit), key = (what: string) => `s-${what}:${a.id}`;
    if (a.state === "over") {
      if (a.mins > 0) e.push({ key: key("over"), text: `Stopped at ${whole(minutes(a.mins))}. ${money(a.paid)} is yours.`, catchUp: true });
      else if (a.who) e.push({ key: key("gone"), text: `${other} took it back before the clock started.`, catchUp: false });
      return;
    }
    if (a.state === "asked" && !leftBehind(a, now)) {
      e.push({ key: key("asked"), text: `${other} wants up to ${limit} of your time.${note?.about ? ` “${note.about}”` : ""} Answer by ${whole(clock(a.at + WAIT))}.`, catchUp: true, notify: `${other} wants up to ${limit} of your time` });
      o.push({ id: `ready:${a.id}`, title: `I’m ready for ${other}` }, { id: `stop:${a.id}`, title: "Not now" });
    } else if (a.state === "ready" && !leftBehind(a, now)) {
      o.push({ id: `reach:${a.id}`, title: `How to reach ${other}` }, { id: `stop:${a.id}`, title: "Not now" });
    } else if (a.state === "running") {
      e.push({ key: key("on"), text: p.terms.walkIn ? `Someone is in ${p.terms.name}, up to ${limit}.` : `Running with ${other}.`, catchUp: true, notify: p.terms.walkIn ? `Someone is in ${p.terms.name}` : `The clock is running with ${other}` });
      if (still(a, now)) e.push({ key: `s-still:${a.id}:${a.until}`, text: `The clock stands still at ${whole(minutes(mins))}, ${money(cost)}.`, catchUp: true });
      o.push({ id: `stop:${a.id}`, title: "Stop the clock" }, { id: `free:${a.id}`, title: "End it for nothing" });
    }
  }

  return {
    words,
    async look(c, me): Promise<RoomView[]> {
      const { calls, pages } = await scene(c, me), e: Happening[] = [], o: Option[] = [], now = c.now();
      for (const p of pages) if (p.owner === me) e.push({ key: `up:${p.id}`, text: `${p.terms.name} is up at ${price(p.terms)}.`, catchUp: true });
      for (const x of calls) (x.mine ? forCaller : forSeller)(x, now, e, o);
      const live = calls.some((x) => x.a.state !== "over"), again = o.filter((x) => x.id.startsWith("again:"));
      const own = pages.find((p) => p.owner === me);
      // During a call only the call is offered.
      const options = live ? o.filter((x) => !x.id.startsWith("again:")) : [...again.slice(-1), ...(own ? [{ id: `link:${own.id}`, title: "My link" }, { id: `open:${own.id}`, title: own.open ? "Close my page" : "Open my page" }] : [])];
      return [{ source: HOME.source, name: HOME.name, events: e, options }];
    },
    async act(c, me, _room, option): Promise<Reply> {
      const [what, idText, sum] = option.id.split(":"), id = Number(idText);
      if (what === "link") return { say: pageLink(id) };
      if (what === "open") { const p = await readPage(c, id); return { call: setOpenCall(id, !p.open), done: p.open ? "Closed. Nobody new can ask." : "Open again." }; }
      if (what === "again") return again(c, me, id, BigInt(sum ?? 0));
      const [a] = await readAsks(c, [id]);
      const x = await seen(c, a!, me), { cost, mins } = counted(a!, c.now());
      const reach = x.note ? `${x.note.name}: ${x.note.reach}. The clock starts when they tap Start.` : "I can’t open their note on this phone.";
      switch (what) {
        case "ready": return { call: readyCall(id), done: reach };
        case "start": return { call: startCall(id), done: "The clock is running.", tells: `on:${id}` };
        case "keep": return { call: keepOnCall(c, id), done: `Going on until ${whole(clock(runsTo(a!, c.now())))}.` };
        case "free": return { call: stopForCall(id, 0n), review: `End it for nothing? You give up ${money(cost)}.`, done: "Ended. They have it all back.", tells: `s-over:${id}` };
        case "stop":
          if (a!.state === "running") return { call: stopCall(id), done: x.mine ? `Stopped at ${whole(minutes(mins))}. ${money(cost)} paid, ${money(a!.limit - cost)} back.` : `Stopped at ${whole(minutes(mins))}. ${money(cost)} is yours.`, tells: `${x.mine ? "" : "s-"}over:${id}` };
          return { call: stopCall(id), done: x.mine ? `Your ${money(a!.limit)} is back.` : "I’ve told them.", tells: `${x.mine ? "back" : "s-gone"}:${id}` };
        default: return { say: reach };
      }
    },
    async read(c, me, _room, text): Promise<Reply> {
      if (/^\s*(thanks|thank you|thx|cheers|great|ok|okay|nice)\b/i.test(text)) return { say: "Any time." };
      const link = /#page=\d+/.exec(text), id = link ? idFromHash(link[0], "page") : null;
      if (typeof id === "number") { const p = await readPage(c, id); return { say: `${p.terms.name}: ${price(p.terms)}. Open the link to ask the first time.` }; }
      const sum = parseCash(text), { calls } = await scene(c, me), live = calls.find((x) => x.mine && x.a.state === "running");
      if (sum === null || sum === 0n) return { say: "Pick from the list, or type a sum." };
      if (live) return { call: keepOnCall(c, live.a.id, sum), review: `Add ${money(sum)}? What you don’t use comes back.`, done: `${money(live.a.limit + sum)} in all. Going on.` };
      const [last] = await asksBy(c, me, 1);
      return last ? again(c, me, last.page, sum) : { say: "Open someone’s link to ask them first." };
    },
  };

  async function again(c: Contract, _me: string, page: number, limit: bigint): Promise<Reply> {
    const [p, me, count] = await Promise.all([readPage(c, page), kept.me(), c.read<bigint>("askCount")]);
    if (!p.terms.walkIn && !me) return { say: `Open ${p.terms.name}’s page to leave your number.` };
    const sealed = p.terms.walkIn || !me ? "0x" : seal(packNote({ ...me, about: "" }), p.people.map((x) => x.key), kept.random(88)) ?? "0x";
    return {
      call: askCall(c, page, p.version, limit, sealed),
      review: `Put in ${money(limit)} for ${p.terms.name}, ${price(p.terms)}? What you don’t use comes back.`,
      done: p.terms.walkIn ? "The clock is running." : `Asked. ${p.terms.name} has 15 minutes to answer.`,
      tells: `${p.terms.walkIn ? "on" : "asked"}:${Number(count) + 1}`,
    };
  }
}
