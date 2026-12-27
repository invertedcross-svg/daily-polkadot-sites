// A caller on somebody's page: the most they'll spend, then how to be reached. The money goes in once,
// on the sheet, and the clock starts later, on their own tap.

import { askCall, type PageSeen } from "../chain/minute.ts";
import { parseCash } from "../domain/cash.ts";
import { lasts, leftBehind, WAIT } from "../domain/meter.ts";
import { packNote, seal, type Note } from "../domain/seal.ts";
import { clock, minutes, money, price } from "../domain/words.ts";
import { fill, h } from "./h.ts";
import { Instrument } from "./instrument.ts";
import { field, go, Screen, type Shell } from "./parts.ts";
import type { Ask } from "./sheet.ts";
import { World } from "./world.ts";

/** What this caller has decided so far, kept between the two questions. */
export interface Choice { limit: bigint; typed: string | null; note: Note }
export interface CallerWays { ask(a: Ask): void; reach(): void; asked(): void; own(): void }

const steps = (p: PageSeen): readonly number[] => (p.terms.walkIn ? [30, 60, 120] : p.terms.rate * 5n < 1_000_000n ? [10, 20, 30] : [5, 10, 15]);
/** The usual choice: a quarter of an hour, or an hour in a room. */
export const startWith = (p: PageSeen): bigint => p.terms.rate * BigInt(p.terms.walkIn ? 60 : p.terms.rate >= 2_000_000n ? 10 : 15);

/** The sheet where the money goes in. */
function putIn(w: World, p: PageSeen, ch: Choice, done: () => void): Ask {
  const { terms: t } = p, sum = money(ch.limit), who = World.seller(p);
  return {
    title: `Put in ${sum}?`, promise: "What you don’t use comes back.",
    rows: [
      [`${t.walkIn ? t.name : who} gets`, `${money(t.rate)} for each whole minute${t.free ? ` after the first ${t.free}` : ""}`],
      ["Stopping", t.walkIn ? "Any time. It takes a few seconds" : "Either of you. It takes a few seconds"],
      t.walkIn ? ["The clock", "Starts now"] : ["No answer", "Take it all back"],
      ["Where it waits", `In a contract, not with ${t.walkIn ? t.name : who}. It’s test money`],
      ["Everyone can see", t.walkIn ? "The sums and the times" : "The sums and the times, not your note"],
      ["Fee", "The app pays it"],
    ],
    button: t.walkIn ? `Start with ${sum}` : `Put in ${sum}`,
    call: (c) => askCall(c, p.id, p.version, ch.limit, t.walkIn ? "0x" : seal(packNote(ch.note), p.people.map((x) => x.key), w.sample ? new Uint8Array(88).fill(7) : crypto.getRandomValues(new Uint8Array(88))) ?? "0x"),
    done,
  };
}

export class PageScreen {
  readonly screen: Screen;
  private lines = new Instrument((n) => { this.minute = n; this.update(); });
  private minute = -1;
  private keys = h("div", { class: "keys tiles", role: "group", "aria-label": "The most you’ll spend" });
  private other: HTMLInputElement;
  private typed: HTMLElement;
  private most = h("h2", null, "What’s the most you’ll spend?");
  private w: World;
  private ch: Choice;
  private ways: CallerWays;

  constructor(w: World, ch: Choice, shell: Shell, ways: CallerWays) {
    this.w = w; this.ch = ch; this.ways = ways;
    this.screen = new Screen(shell);
    this.other = h("input", { id: "limit", inputmode: "decimal", autocomplete: "off", maxlength: 7, "data-key": "limit", "aria-label": "The most you’ll spend, in dollars", value: ch.typed ?? "", oninput: () => { ch.typed = this.other.value; const v = parseCash(this.other.value), p = w.state.get().page; if (v !== null && p && v >= p.terms.rate && lasts({ ...p.terms, limit: v }) <= 1440) { ch.limit = v; this.minute = -1; } this.update(); } });
    this.typed = h("label", { class: "typed", for: "limit" }, h("span", null, "$"), this.other);
  }

  update(): void {
    const { w, ch, ways } = this, { page: p, asks, free } = w.state.get();
    if (!p) return;
    const { terms: t } = p, now = w.now(), who = World.seller(p);
    if (ch.limit < t.rate) ch.limit = startWith(p);
    const total = lasts({ ...t, limit: ch.limit });
    if (this.minute < 0) this.minute = Math.round(total * 0.6);
    this.minute = Math.min(this.minute, total);
    this.lines.set({ rate: t.rate, free: t.free, limit: ch.limit, minute: this.minute, from: `You put in ${money(ch.limit)}`, to: `${t.walkIn ? t.name : who} earns`, dark: "theirs", white: "yours", note: "Stop any time" });
    const head = { title: t.name, named: true, lines: this.lines };
    const facts = [t.about !== "" && h("p", { data: true }, t.about), h("p", { data: true }, price(t))];

    if (!p.open) { this.screen.draw({ ...head, known: [facts, h("p", { class: "loud" }, "Closed for now")], act: go(w, "look", "Look again", () => void w.read()), rest: h("div", { class: "links" }, h("button", { class: "plain", type: "button", "data-key": "own", onclick: ways.own }, "Sell your own time")) }); return; }
    const inside = t.walkIn && p.running > 0 ? asks.find((a) => a.state === "running") : undefined;
    if (inside && !leftBehind(inside, now)) { this.screen.draw({ ...head, known: [facts, h("p", { class: "loud" }, `In use, until ${clock(inside.until + WAIT)} at the latest`)], act: go(w, "look", "Look again", () => void w.read()) }); return; }

    const picks = steps(p).map((n) => BigInt(n) * t.rate), v = ch.typed === null ? ch.limit : parseCash(ch.typed);
    fill(this.keys, picks.map((sum, i) => h("button", { class: "key", type: "button", "data-key": `m${i}`, "aria-pressed": String(ch.typed === null && ch.limit === sum), onclick: () => { ch.typed = null; ch.limit = sum; this.minute = -1; this.update(); } },
      h("b", null, money(sum)), h("span", null, `${lasts({ ...t, limit: sum })} min`))),
      h("button", { class: "key", type: "button", "data-key": "other", "aria-pressed": String(ch.typed !== null), onclick: () => { ch.typed ??= ""; this.update(); this.other.focus(); } }, h("b", null, "Other")));
    this.typed.hidden = ch.typed === null;
    const off = v === null || v < t.rate || lasts({ ...t, limit: v }) > 1440;
    this.screen.draw({
      ...head, known: [free > now && h("p", { class: "loud" }, "Free now"), facts], answers: [this.most, this.keys, this.typed],
      act: t.walkIn ? go(w, "go", "Start the clock", () => ways.ask(putIn(w, p, ch, ways.asked)), { off }) : go(w, "go", `Ask ${who}`, ways.reach, { off }),
    });
  }
}

export class ReachScreen {
  readonly screen: Screen;
  private lines = new Instrument();
  private fields: HTMLElement[];
  private w: World;
  private ch: Choice;
  private ways: CallerWays;
  constructor(w: World, ch: Choice, shell: Shell, ways: CallerWays) {
    this.w = w; this.ch = ch; this.ways = ways;
    this.screen = new Screen(shell);
    // On a phone the questions are the whole screen: the sums were on the one before.
    this.lines.el.classList.add("beside");
    const { note } = ch, put = (k: keyof Note) => (v: string) => { note[k] = v; this.update(); };
    this.fields = [
      field({ id: "who", label: "Your name", value: note.name, max: 40, auto: "given-name", on: put("name") }),
      field({ id: "to", label: "Phone number, email or call link", value: note.reach, max: 80, on: put("reach") }),
      field({ id: "why", label: "What it’s about", value: note.about, max: 160, long: true, on: put("about") })];
  }
  update(): void {
    const { w, ch, ways } = this, { page: p } = w.state.get();
    if (!p) return;
    const who = World.seller(p), n = p.people.length;
    this.lines.set({ rate: p.terms.rate, free: p.terms.free, limit: ch.limit, minute: 0, from: `You put in ${money(ch.limit)}`, to: `${who} earns`, dark: "theirs", white: "yours" });
    this.screen.draw({
      title: `How can ${who} reach you?`, known: h("p", null, n > 1 ? `Only the ${n} people who answer here see it.` : "Nobody else can see it."),
      answers: this.fields, lines: this.lines,
      act: go(w, "go", `Ask for ${minutes(lasts({ ...p.terms, limit: ch.limit }))}`, () => { void w.save(ch.note); ways.ask(putIn(w, p, ch, ways.asked)); }, { off: ch.note.name === "" || ch.note.reach === "" }),
    });
  }
}
