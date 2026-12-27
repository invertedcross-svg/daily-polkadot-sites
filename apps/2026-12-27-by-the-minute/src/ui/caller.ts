// A caller on somebody's page: the most they'll spend, then how to be reached. The money goes in once,
// on the sheet, and the clock starts later, on their own tap.

import { askCall, type PageSeen } from "../chain/minute.ts";
import { formatCash, parseCash } from "../domain/cash.ts";
import { counted, lasts, leftBehind, seconds, WAIT } from "../domain/meter.ts";
import { packNote, seal, type Note } from "../domain/seal.ts";
import { clock, money, price } from "../domain/words.ts";
import { fill, h, set } from "./h.ts";
import { Instrument } from "./instrument.ts";
import { field, go, plain, Screen, type Shell } from "./parts.ts";
import type { Ask } from "./sheet.ts";
import { World } from "./world.ts";

/** What this caller has decided so far, kept between the two questions. */
export interface Choice { limit: bigint; typed: string | null; note: Note }
export interface CallerWays { ask(a: Ask): void; reach(): void; asked(): void; own(): void }

export const steps = (p: Pick<PageSeen, "terms">): readonly number[] => (p.terms.walkIn ? [30, 60, 120] : p.terms.rate * 5n < 1_000_000n ? [10, 20, 30] : [5, 10, 15]);
/** The usual choice: a quarter of an hour, or an hour in a room. */
export const startWith = (p: Pick<PageSeen, "terms">): bigint => {
  const [, two, three] = steps(p) as [number, number, number], { rate, walkIn } = p.terms;
  return rate * BigInt(!walkIn && two === 10 && rate < 2_000_000n ? three : two);
};

/** The sheet where the money goes in. */
function putIn(w: World, p: PageSeen, ch: Choice, done: () => void): Ask {
  const { terms: t } = p, sum = money(ch.limit), who = World.seller(p);
  return {
    title: t.walkIn ? `Start with ${sum}?` : `Put in ${sum}?`, promise: "What you don’t use comes back.",
    rows: [
      [`${t.walkIn ? t.name : who} gets`, price(t)],
      ["Stopping", t.walkIn ? "Any time" : "Either of you, any time"],
      ...(t.walkIn ? [] : [["No answer", "Take it all back"] as const]),
      ["Until it ends", `Held on Polkadot, where ${t.walkIn ? t.name : who} can’t take it`],
      ["Everyone can see", t.walkIn ? "What you paid" : "What you paid, not your note"],
      ["Fee", "None"],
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
  private most = h("h2", null, set("What’s the most you’ll spend?"));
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
    const inside = t.walkIn && p.running > 0 ? asks.find((a) => a.state === "running") : undefined, busy = inside !== undefined && !leftBehind(inside, now);
    const total = lasts({ ...t, limit: ch.limit }), earns = `${t.walkIn ? t.name : who} earns`;
    if (this.minute < 0) this.minute = Math.round(total * 0.65);
    this.minute = Math.min(this.minute, total);
    this.lines.set({ rate: t.rate, free: t.free, limit: ch.limit, minute: this.minute, from: `You put in ${money(ch.limit)}`, to: earns, dark: "theirs", white: "yours", note: "Stop any time" });
    const head = { title: t.name, named: true };
    const facts = [t.about !== "" && h("p", { data: true }, t.about), h("p", { data: true }, price(t)), p.calls > 0 && h("p", null, `${p.calls} ${t.walkIn ? "visit" : "call"}${p.calls === 1 ? "" : "s"} so far`)];

    if (!p.open) { this.lines.set({ rate: t.rate, free: t.free, limit: ch.limit, minute: 0, from: `Say you put in ${money(ch.limit)}`, to: earns, dark: "", white: "", waiting: true, still: true }); this.screen.draw({ ...head, lines: this.lines, known: [h("p", { class: "loud" }, "Closed for now"), facts], act: go(w, "look", "Check again", () => void w.read(), { also: plain(w, "own", "Sell your own time", ways.own) }) }); return; }
    if (busy) { const a = inside!; this.lines.set({ rate: a.rate, free: a.free, limit: a.limit, minute: counted(a, now).mins, exact: seconds(a, now) / 60, until: Math.min(lasts(a), (a.done + a.until - a.since) / 60), from: `They put in ${money(a.limit)}`, to: earns, dark: "", white: "", waiting: true }); this.screen.draw({ ...head, lines: this.lines, known: [h("p", { class: "loud" }, `In use, until ${clock(inside!.until + WAIT)} at the latest`), facts], act: go(w, "look", "Check again", () => void w.read()) }); return; }

    const picks = steps(p).map((n) => BigInt(n) * t.rate), v = ch.typed === null ? ch.limit : parseCash(ch.typed);
    fill(this.keys, picks.map((sum, i) => h("button", { class: "key", type: "button", "data-key": `m${i}`, "aria-pressed": String(ch.typed === null && ch.limit === sum), onclick: () => { ch.typed = null; ch.limit = sum; this.minute = -1; this.update(); } },
      h("b", null, money(sum)), h("span", null, `${lasts({ ...t, limit: sum })} min`))),
      h("button", { class: "key", type: "button", "data-key": "other", "aria-pressed": String(ch.typed !== null), onclick: () => { ch.typed ??= this.other.value = formatCash(ch.limit); this.update(); this.other.focus(); this.other.select(); } }, h("b", null, "Other")));
    this.typed.hidden = ch.typed === null;
    const off = v === null || v < t.rate || lasts({ ...t, limit: v }) > 1440;
    this.screen.draw({
      ...head, lines: this.lines, known: [h("p", { class: "loud" }, t.walkIn || free > now ? "Free now" : "Might not be free now"), facts], answers: [this.most, this.keys, this.typed],
      act: t.walkIn ? go(w, "go", `Start with ${money(ch.limit)}`, () => ways.ask(putIn(w, p, ch, ways.asked)), { off }) : go(w, "go", `Ask ${who}`, ways.reach, { off }),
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
    this.lines.set({ rate: p.terms.rate, free: p.terms.free, limit: ch.limit, minute: 0, from: `You put in ${money(ch.limit)}`, to: `${who} earns`, dark: "theirs", white: "yours", waiting: true });
    this.screen.draw({
      title: `How can ${who} reach you?`, known: h("p", null, n > 1 ? `Only the ${n} people who answer here see it.` : "Nobody else can see it."),
      answers: this.fields, lines: this.lines,
      act: go(w, "go", `Put in ${money(ch.limit)}`, () => { void w.save(ch.note); ways.ask(putIn(w, p, ch, ways.asked)); }, { off: ch.note.name === "" || ch.note.reach === "" }),
    });
  }
}
