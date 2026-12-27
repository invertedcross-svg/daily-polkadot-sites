// One call, for whichever side is looking. The question changes with where the call stands: can you
// take it, start it, still talking, and what it came to.

import { keepOnCall, readyCall, startCall, stopCall, stopForCall, type AskSeen, type PageSeen } from "../chain/minute.ts";
import { parseCash } from "../domain/cash.ts";
import { counted, lasts, leftBehind, runsTo, seconds, still, usedUp, WAIT } from "../domain/meter.ts";
import { clock, minutes, money } from "../domain/words.ts";
import { h, type Child } from "./h.ts";
import { Instrument } from "./instrument.ts";
import { go, plain, Screen, type Frame, type Shell } from "./parts.ts";
import type { Ask } from "./sheet.ts";
import { World } from "./world.ts";

export interface CallWays { ask(a: Ask): void; /** Back to the seller's own page. */ desk(page: number): void; /** The page again, to ask once more. */ page(page: number): void }

/** Minutes before the clock stands still at which the caller is asked. */
const EARLY = 60;
const FRESH = 50;

export class CallScreen {
  readonly screen: Screen;
  private lines = new Instrument();
  private w: World;
  private id: number;
  private ways: CallWays;
  constructor(w: World, id: number, shell: Shell, ways: CallWays) { this.w = w; this.id = id; this.ways = ways; this.screen = new Screen(shell); }
  update(): void {
    const { page, asks } = this.w.state.get(), a = asks.find((x) => x.id === this.id);
    if (page && a) this.screen.draw(callFrame(this.w, page, a, this.lines, this.ways));
  }
}

export function callFrame(w: World, p: PageSeen, a: AskSeen, lines: Instrument, ways: CallWays): Frame {
  const now = w.now(), mine = a.caller === w.me();
  const { mins, cost } = counted(a, now), limit = money(a.limit), room = p.terms.walkIn;
  const other = mine ? World.seller(p, a.who) : w.caller(a);
  const over = a.state === "over", stands = still(a, now), running = a.state === "running";
  lines.set({
    rate: a.rate, free: a.free, limit: a.limit, minute: mins, ...(running ? { exact: seconds(a, now) / 60, until: Math.min(lasts(a), (a.done + a.until - a.since) / 60) } : over && mins > 0 ? { until: mins } : {}),
    from: mine ? `You put in ${limit}` : `${other} put in ${limit}`, to: mine ? `${other} earns` : "You earn",
    dark: over ? "paid" : mine ? "theirs" : "yours", white: over ? "back" : mine ? "yours" : "goes back", ...(over ? { paid: a.paid, parted: true } : {}),
  });
  const stop = () => { void w.send("stop", () => stopCall(a.id)).then((ok) => { if (ok && mine) w.remind(null); }); };
  const keep = () => { void w.send("keep", (c) => keepOnCall(c, a.id)).then((ok) => { if (ok) w.remind(runsTo(a, now)); }); };
  const base = { lines };

  if (over) {
    const by = a.endedBy === a.caller ? (mine ? "You" : other) : a.endedBy === w.me() ? "You" : mine ? other : "Someone on your page";
    const act = mine ? go(w, "again", `Ask ${other} again`, () => ways.page(p.id)) : go(w, "desk", "Back to my page", () => ways.desk(p.id));
    if (mins > 0) return { ...base, title: `Stopped at ${minutes(mins)}`, known: h("p", null, `${by} stopped it at ${clock(a.endedAt)}.`), act };
    if (mine) return { ...base, title: a.endedBy === a.caller ? `All ${limit} is back` : `${other} can’t right now`, known: a.endedBy === a.caller ? null : h("p", null, `Your ${limit} is back.`), act };
    return { ...base, title: "Nothing was counted", known: h("p", null, `${other} has ${limit} back.`), act };
  }

  if (!running && leftBehind(a, now)) return mine
    ? { ...base, title: a.state === "asked" ? "Nobody answered" : "It never started", known: h("p", null, `15 minutes went by. Your ${limit} is yours.`), act: go(w, "stop", `Take ${limit} back`, stop) }
    : { ...base, title: `Too late for ${other}`, known: h("p", null, "15 minutes went by, so it’s off."), act: go(w, "stop", `Send ${limit} back`, stop) };

  if (a.state === "asked") return mine
    ? { ...base, title: `Waiting for ${other}`, known: h("p", null, `${other} can answer until ${clock(a.at + WAIT)}.`), act: plain(w, "stop", `Take ${limit} back`, stop) }
    : { ...base, title: `Can you take ${other}?`, known: [note(w, a), h("p", null, `Up to ${minutes(lasts(a))}. Answer by ${clock(a.at + WAIT)}.`)],
      act: go(w, "ready", "I’m ready", () => void w.send("ready", () => readyCall(a.id)), { also: plain(w, "stop", "Not now", stop) }) };

  if (a.state === "ready") {
    const n = w.notes.get(a.id);
    return mine
      ? { ...base, title: `${other} is ready`, known: h("p", null, `${other} calls you. Start when you’re talking.`),
        act: go(w, "start", "Start the clock", () => void w.send("start", () => startCall(a.id)).then((ok) => { const b = w.state.get().asks[0]; if (ok && b) w.remind(b.until); }), { also: plain(w, "stop", `Take ${limit} back`, stop) }) }
      : { ...base, title: `Reach ${other} now`, known: [note(w, a), h("p", null, `The clock starts when ${other} taps Start.`)], ...reach(n?.reach ?? "", plain(w, "stop", "I can’t after all", stop)) };
  }

  // Running, or standing still.
  const less = plain(w, "less", "End it for less", () => ways.ask({
    title: "End it for less?", promise: `The clock says ${money(counted(a, w.now()).cost)} so far. You can’t change this later.`, sum: { label: `${other} pays` },
    rows: [["The rest", `Goes back to ${other}`], ["Costs you", "Nothing else"]], button: (s) => { const v = parseCash(s); return v === null ? "End it for less" : `End it for ${money(v)}`; },
    call: (_c, s) => stopForCall(a.id, parseCash(s) ?? 0n), done: () => void w.moved(),
  }));
  if (!mine) return {
    ...base, title: room ? `${other} is in` : stands ? "The clock is paused" : `Talking to ${other}`,
    known: h("p", null, stands ? (usedUp(a) ? `${other}’s ${limit} is used up.` : `${other} hasn’t said to go on.`) : `${here(w, other, now)}${other} gets ${room ? "“Still there?”" : "“Still talking?”"} at ${clock(a.until)}.`),
    act: go(w, "stop", stands ? "End it" : "Stop the clock", stop, { also: less }),
  };
  const all = usedUp(a);
  if (now >= a.until - EARLY && all) {
    const add = a.rate * 5n;
    const more = (sum: bigint) => ways.ask({
      title: `Add ${money(sum)}?`, promise: "What you don’t use comes back.", rows: [["That buys", minutes(Number(sum / a.rate))], ["In all", money(a.limit + sum)], ["Fee", "None"]],
      button: `Add ${money(sum)}`, call: (c) => keepOnCall(c, a.id, sum), done: () => void w.moved(),
    });
    return { ...base, title: `That’s all ${limit}`, known: h("p", null, stands ? "The clock is paused." : `It pauses at ${clock(a.until)}.`), act: go(w, "add", `Add ${money(add)}`, () => more(add), { also: plain(w, "stop", stands ? "End it" : "Stop the clock", stop) }) };
  }
  if (now >= a.until - EARLY) return {
    ...base, title: room ? "Still there?" : "Still talking?", known: h("p", null, stands ? "The clock is paused." : `It pauses at ${clock(a.until)}.`),
    act: go(w, "keep", "Keep going", keep, { also: plain(w, "stop", stands ? "End it" : "Stop the clock", stop) }),
  };
  return {
    ...base, title: room ? `You’re at ${p.terms.name}` : `Talking to ${other}`,
    known: h("p", null, `${here(w, other, now)}${all ? `The ${limit} lasts until ${clock(a.until)}.` : `${room ? "“Still there?”" : "“Still talking?”"} comes up at ${clock(a.until)}.`}`),
    act: go(w, "stop", "Stop the clock", stop),
  };
}

/** Whether the other side has this open. Nothing until they were heard once. */
function here(w: World, other: string, now: number): string {
  const { here } = w.state.get();
  return here === 0 ? "" : w.sample || now - here < FRESH ? "" : `${other}’s phone is away. `;
}
function note(w: World, a: AskSeen): Child {
  const n = w.notes.get(a.id);
  if (!n) return a.sealed === "0x" ? null : h("p", null, "Their note can’t be read on this phone.");
  return n.about !== "" && h("p", { class: "quote", data: true }, `“${n.about}”`);
}
/** The number as it was left: a button that dials or writes where it is one. */
function reach(to: string, also: Child): Pick<Frame, "answers" | "act"> {
  const digits = to.replace(/[^\d+]/g, "");
  const href = /^\S+@\S+\.\S+$/.test(to) ? `mailto:${to}` : digits.length >= 7 && /^[\d+().\s-]+$/.test(to) ? `tel:${digits}` : null;
  return href ? { act: [h("a", { class: "go", href, "data-key": "reach" }, href.startsWith("tel:") ? "Call " : "Write to ", h("span", { data: true }, to)), also] }
    : { answers: to !== "" && h("p", { class: "reach", data: true }, to), act: also };
}
