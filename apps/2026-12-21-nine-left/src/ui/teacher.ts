// The teacher's side: who is in the room, tonight's money, and what is set aside for later.

import { addCall, awayCall, callOffCall, startCall, stopCall, termsCall } from "../chain/nineleft.ts";
import { parseCash } from "../domain/cash.ts";
import { AWAY_GAP, badTerms, DAY, door, DOOR, MOST, weekly, type Class, type Teacher } from "../domain/pack.ts";
import { capital, clockTime, date, day, time, wall, when, word } from "../domain/words.ts";
import { itemLink } from "../site.ts";
import type { Desk } from "./desk.ts";
import { el, put, said } from "./el.ts";
import { Flock } from "./flock.ts";
import { each, many, trouble, usd } from "./lines.ts";
import type { Ways } from "./student.ts";

export const linkOf = (t: Teacher): string => itemLink("with", t.id);

export class TeacherSide {
  readonly el = el("main", { class: "side teacher" });
  private desk: Desk;
  private ways: Ways;
  private copied = false;
  private top = el("header", { class: "top" });
  private count = el("h1", { class: "count" });
  private under = el("div", { class: "under" });
  private people = el("ol", { class: "people" });
  private aside = el("section", { class: "mine", "aria-label": "Set aside" });

  constructor(desk: Desk, ways: Ways) {
    this.desk = desk;
    this.ways = ways;
    this.el.append(el("div", { class: "theirs" }, this.top, this.count, this.under, this.people), this.aside);
  }

  update(): void {
    const { teacher: t, next: c, guests, trouble: bad } = this.desk.state.get();
    if (!t) return;
    const now = this.desk.now(), coming = this.desk.coming(), on = c !== null && door(c, t, now) !== "soon";
    put(this.top, el("time", {}, said(c ? `${capital(when(t.zone, c.start, now))}, ${time(t.zone, c.start)}` : "No date yet")), el("p", {}, said(t.place)));
    this.count.textContent = t.stoppedAt ? "Stopped" : !c ? "No date" : on ? `${c.came} here` : `${coming.length} coming`;
    put(this.under, el("p", {}, t.stoppedAt ? "Your students can take back what’s left." : !c ? "Add your next classes, so people can come." : on ? `${usd(c.paid)} ${when(t.zone, c.start, now) === "tonight" ? "tonight" : "for this class"}` : `The door opens at ${time(t.zone, c.start - DOOR)}`),
      c ? el("p", {}, `${`room for ${Math.max(0, c.mats - c.came - coming.length)}`}`) : null);
    const free = c ? Math.max(0, c.mats - guests.length - coming.length) : 0;
    this.people.classList.toggle("many", (c?.mats ?? 0) > 20);
    put(this.people,
      guests.map((g, i) => mat("in", i, g.name)),
      coming.map((g, i) => mat("coming", guests.length + i, g.name, g.late ? `${g.late} min late` : "coming")),
      Array.from({ length: Math.min(free, 24) }, (_, i) => mat("free", guests.length + coming.length + i)));
    const link = (key: string, text: string, tap: () => void) => el("button", { type: "button", "data-key": key, onclick: tap }, text);
    put(this.aside,
      bad ? el("button", { type: "button", class: "bar", "data-key": "act", onclick: () => this.desk.again() }, el("b", {}, "Try again"), el("span", {}, trouble(bad)))
      : t.stoppedAt ? el("button", { type: "button", class: "bar", "data-key": "act", onclick: () => this.ways.to("home") }, el("b", {}, "Start again"))
      : !c ? el("button", { type: "button", class: "bar", "data-key": "act", onclick: () => this.ways.to("dates") }, el("b", {}, "Add dates"))
      : el("button", { type: "button", class: "bar", "data-key": "act", onclick: () => void this.share(t) }, el("b", {}, this.copied ? "Copied" : "Copy my link"), this.copied ? el("span", {}, "now send it") : null),
      el("h2", {}, `${usd(t.aside)} set aside`),
      el("p", {}, t.open === 0 ? "Money paid ahead waits here." : `Paid ahead by ${many(t.open, "student")}. It’s yours class by class.`),
      el("nav", { class: "foot", "aria-label": "More" },
        t.stoppedAt ? null : [link("dates", "Dates", () => this.ways.to("dates")), link("prices", "Prices", () => this.ways.to("prices"))],
        this.desk.sample ? el("small", {}, "Sample, no real money", link("swap", "A student’s side", () => void this.desk.swap())) : null));
  }
  private async share(t: Teacher): Promise<void> {
    try { await navigator.clipboard.writeText(linkOf(t)); this.copied = true; }
    catch { put(this.under, el("p", {}, said(linkOf(t)))); return; }
    this.update();
    setTimeout(() => { this.copied = false; this.update(); }, 2500);
  }
}
const KINDS = ["crane", "heron", "crane"] as const;
const mat = (state: "in" | "coming" | "free", i: number, name = "", note = ""): HTMLElement =>
  el("li", { class: `mat ${state}` }, el("i", { class: `mark ${KINDS[i % 3]}${i % 4 === 1 ? " flip" : ""}` }), name ? el("span", { "data-content": true }, name) : null, note ? el("em", {}, note) : null);

// ---------------------------------------------------------------- small controls

/** Minus, a value, plus. */
function step(key: string, label: string, text: () => string, move: (by: -1 | 1) => void, changed: () => void): HTMLElement {
  const out = el("output", {}, text());
  const go = (by: -1 | 1) => () => { move(by); out.textContent = text(); changed(); };
  return el("div", { class: "step", role: "group", "aria-label": label }, el("span", {}, label),
    el("button", { type: "button", "data-key": `${key}-less`, "aria-label": `${label}, less`, onclick: go(-1) }, "\u2212"), out,
    el("button", { type: "button", "data-key": `${key}-more`, "aria-label": `${label}, more`, onclick: go(1) }, "+"));
}
const clamp = (n: number, a: number, b: number): number => Math.min(b, Math.max(a, n));

// ---------------------------------------------------------------- dates

const DAYS = [["Mo", "Monday", 1], ["Tu", "Tuesday", 2], ["We", "Wednesday", 3], ["Th", "Thursday", 4], ["Fr", "Friday", 5], ["Sa", "Saturday", 6], ["Su", "Sunday", 0]] as const;

export class DatesPage {
  readonly el = el("main", { class: "side dates" });
  private desk: Desk;
  private ways: Ways;
  private list = el("div", { class: "theirs" });
  private form = el("div", { class: "mine" });
  private days = new Set<number>();
  private at = 18 * 60 + 30;
  private long = 60;
  private weeks = 6;
  private from = 14;
  private nights = 7;
  private away = false;
  private drawn = false;
  private back: () => void;

  constructor(desk: Desk, ways: Ways, back: () => void) {
    this.desk = desk;
    this.ways = ways;
    this.back = back;
    this.el.append(this.list, this.form);
  }
  private starts(t: Teacher): number[] {
    return weekly([...this.days], (d) => wall(t.zone, this.desk.now(), d, this.at), this.weeks, this.desk.now(), t).filter((s) => !this.desk.state.get().classes.some((c) => !c.off && c.start === s));
  }
  private span(t: Teacher): [number, number] { const now = this.desk.now(); return [wall(t.zone, now, this.from, 0).start, wall(t.zone, now, this.from + this.nights, 0).start]; }

  update(): void {
    const { teacher: t, classes } = this.desk.state.get();
    if (!t) return;
    const soon = classes.filter((c) => !c.off).slice(0, 8);
    put(this.list, el("header", { class: "top" }, el("button", { type: "button", "data-key": "back", onclick: this.back }, "Back"), el("p", {}, said(t.place))),
      el("h1", {}, soon.length ? "Your next classes" : "No classes yet"),
      soon.length ? el("ul", { class: "list" }, soon.map((c) => el("li", {}, el("span", { "data-content": true }, `${day(t.zone, c.start)}, ${time(t.zone, c.start)}`),
        c.came === 0 ? el("button", { type: "button", onclick: () => this.off(t, c) }, "Call off") : el("span", {}, `${c.came} here`)))) : null,
      t.awayTo > this.desk.now() ? el("p", {}, `Away ${date(t.zone, t.awayFrom)} to ${date(t.zone, t.awayTo - DAY)}. Every pack lasts ${many(Math.round((t.awayTo - t.awayFrom) / DAY), "day")} longer.`) : null);
    if (!this.drawn) { this.drawn = true; this.draw(t); }
  }
  private draw(t: Teacher): void {
    const tabs = el("div", { class: "tabs" }, ([["Add classes", false], ["Time away", true]] as const).map(([text, away]) => el("button", { type: "button", "data-key": away ? "away" : "add", "aria-pressed": String(this.away === away), onclick: () => { this.away = away; this.draw(t); } }, text)));
    const bar = el("div", { class: "bar-box" }), note = el("p", { class: "hint" });
    const hit = (a: number, b: number) => { const n = this.desk.state.get().classes.filter((c) => !c.off && c.start >= a && c.start < b).length; return n ? ` Then call off your ${n === 1 ? "class" : `${n} classes`} in it.` : ""; };
    const refresh = () => {
      if (this.away) {
        const [a, b] = this.span(t), gap = t.awayTo > 0 && t.awayFrom <= this.desk.now() && a < t.awayTo + AWAY_GAP;
        note.textContent = gap ? `Next time away can start ${date(t.zone, t.awayTo + AWAY_GAP)}.` : `${capital(date(t.zone, a))} to ${date(t.zone, b - DAY)}, and every pack lasts ${many(this.nights, "day")} longer.${hit(a, b)}`;
        put(bar, el("button", { type: "button", class: "bar", "data-key": "act", disabled: gap, onclick: () => this.goAway(t) }, el("b", {}, "Set time away")));
      } else {
        const list = this.starts(t);
        const away = t.awayTo > this.desk.now() && list.length > 0 && t.awayFrom < list.at(-1)! ? weekly([...this.days], (d) => wall(t.zone, this.desk.now(), d, this.at), this.weeks, this.desk.now(), { awayFrom: 0, awayTo: 0 }).filter((s) => s >= t.awayFrom && s < t.awayTo) : [];
        note.textContent = list.length ? `${capital(date(t.zone, list[0]!))} to ${date(t.zone, list.at(-1)!)}${away.length ? `, not ${away.length < 3 ? away.map((s) => date(t.zone, s)).join(" or ") : `${away.length} days`} while you’re away` : ""}` : this.days.size ? "Those are on your list already." : "Pick your days";
        put(bar, el("button", { type: "button", class: "bar", "data-key": "act", disabled: list.length === 0, onclick: () => this.add(t) }, el("b", {}, list.length ? `Add ${many(list.length, "class", "classes")}` : "Add")));
      }
    };
    this.form.replaceChildren(tabs, ...(this.away ? [
      step("from", "From", () => date(t.zone, this.span(t)[0]), (by) => { this.from = clamp(this.from + by, 1, 120); }, refresh),
      step("nights", "Lasts", () => many(this.nights, "day"), (by) => { this.nights = clamp(this.nights + by, 1, 35); }, refresh),
    ] : [
      el("div", { class: "week", role: "group", "aria-label": "Days" }, DAYS.map(([letter, full, n]) => el("button", {
        type: "button", "data-key": `day${n}`, "aria-pressed": String(this.days.has(n)),
        onclick: (e) => { const b = e.currentTarget as HTMLElement; if (this.days.has(n)) this.days.delete(n); else this.days.add(n); b.setAttribute("aria-pressed", String(this.days.has(n))); refresh(); },
      }, letter, el("span", { class: "rest" }, full.slice(2))))),
      step("at", "Starts at", () => clockTime(this.at), (by) => { this.at = clamp(this.at + by * 15, 5 * 60, 23 * 60); }, refresh),
      step("long", "Lasts", () => `${this.long} min`, (by) => { this.long = clamp(this.long + by * 15, 15, 180); }, refresh),
      step("weeks", "For", () => many(this.weeks, "week"), (by) => { this.weeks = clamp(this.weeks + by, 1, 20); }, refresh),
    ]), note, bar);
    refresh();
  }
  private add(t: Teacher): void {
    const list = this.starts(t);
    this.ways.ask({ title: `Add ${many(list.length, "class", "classes")}`, rows: [["First", `${day(t.zone, list[0]!)}, ${time(t.zone, list[0]!)}`], ["Last", day(t.zone, list.at(-1)!)]], yes: "Add them", quick: true, call: () => addCall(list, this.long), done: async () => { this.days.clear(); await this.desk.moved(); this.draw(t); } });
  }
  private goAway(t: Teacher): void {
    const [a, b] = this.span(t);
    const hit = this.desk.state.get().classes.filter((c) => !c.off && c.start >= a && c.start < b).length;
    this.ways.ask({
      title: `Away ${many(this.nights, "day")}`,
      rows: [["From", day(t.zone, a)], ["Back on", day(t.zone, b)], ["Every pack", `Lasts ${many(this.nights, "day")} longer`], ...(hit ? [["Still on your list", `${many(hit, "class", "classes")} to call off`] as const] : []), ["After it starts", "You can’t change it"]],
      yes: "Set it", call: () => awayCall(a, b), done: async () => { await this.desk.moved(); this.draw(this.desk.state.get().teacher ?? t); },
    });
  }
  private off(t: Teacher, c: Class): void {
    this.ways.ask({ title: `Call off ${day(t.zone, c.start)}?`, rows: [["Students", "Keep their classes. Tell them yourself too"], ["Undo", "No, but you can add it again"]], yes: "Call it off", call: () => callOffCall(c.id), done: () => this.desk.moved() });
  }
}

// ---------------------------------------------------------------- the page itself: opening it, new prices, stopping

export class SetupPage {
  readonly el = el("main", { class: "side setup" });
  /** `t` is null for someone opening their first page. */
  constructor(desk: Desk, ways: Ways, t: Teacher | null, name: string, back: () => void, opened: () => void) {
    const x = { name: t?.name ?? name, what: t?.what ?? "", place: t?.place ?? "", count: t?.terms.count ?? 10, mats: t?.terms.mats ?? 12, price: t ? usd(t.terms.price) : "$150", single: t ? usd(t.terms.single) : "$20" };
    const terms = () => ({ count: x.count, mats: x.mats, price: parseCash(x.price) ?? 0n, single: parseCash(x.single) ?? 0n });
    const show = el("div"), birds = new Flock(), bar = el("div", { class: "bar-box" }), wrong = el("p", { class: "hint", role: "status" });
    const filled = () => !!(x.name.trim() && x.what.trim() && x.place.trim());
    const refresh = () => {
      const m = terms(), bad = badTerms(m);
      birds.show(0, clamp(m.count, 1, 12));
      put(show, el("p", {}, "Students see"), el("p", { class: "big" }, said(`${x.what.trim() || "Your class"} with ${x.name.trim() || "you"}`)), el("p", { class: "count price" }, bad ? "$" : each(m)), el("p", {}, bad ? "" : `${word(m.count)} classes for ${usd(m.price)}`));
      wrong.textContent = bad ? `One class costs ${m.price > 0n ? `${usd((m.price + BigInt(m.count) - 1n) / BigInt(m.count))} or more` : "at least its share of the pack"}.` : filled() ? "" : "Say what you teach, and where.";
      put(bar, el("button", { type: "button", class: "bar", "data-key": "act", disabled: bad || !filled(), onclick: go }, el("b", {}, t ? "Set prices" : "Open my page"), t ? el("span", {}, "for new packs") : null));
    };
    const go = () => ways.ask(t
      ? { title: "New prices", rows: [], yes: "Set them", quick: true, call: () => termsCall(terms()), done: async () => { await desk.moved(); back(); } }
      : {
        title: "Open your page",
        rows: [["Students pay", "Ahead, and the money waits on Polkadot"], ["You get", "Each class’s share when they say they’re here"], ["If you teach nobody for 3 weeks", "They can take the rest back"], ["Public", "Your name, place, dates and who came"]],
        yes: "Open it", call: () => startCall({ name: x.name.trim(), what: x.what.trim(), place: x.place.trim(), zone: Intl.DateTimeFormat().resolvedOptions().timeZone }, terms()), done: opened,
      });
    const field = (key: "name" | "what" | "place" | "price" | "single", label: string, hint: string, max: number, money = false) => el("div", { class: money ? "field money" : "field" },
      el("label", { for: `f-${key}` }, label), el("input", { id: `f-${key}`, placeholder: hint, maxlength: max, inputmode: money ? "decimal" : "text", autocomplete: "off", value: x[key], oninput: (e) => { x[key] = (e.target as HTMLInputElement).value; refresh(); } }));
    this.el.append(el("div", { class: "mine" },
      el("header", { class: "top" }, el("button", { type: "button", "data-key": "back", onclick: back }, "Back"), t ? el("button", { type: "button", "data-key": "stop", onclick: () => this.stop(desk, ways, t, back) }, "Stop teaching") : null),
      el("h1", {}, t ? "Your prices" : "Your classes"),
      t ? null : [field("name", "Your name", "like Ines", 40), field("what", "You teach", "like Yoga", 40), field("place", "Where", "like Trinity Hall", 60)],
      el("div", { class: "row" }, field("price", "A pack", "$150", 9, true), field("single", "One class", "$20", 9, true)),
      step("count", "Classes in a pack", () => String(x.count), (by) => { x.count = clamp(x.count + by, 2, MOST); }, refresh),
      step("mats", "Room for", () => String(x.mats), (by) => { x.mats = clamp(x.mats + by, 1, 60); }, refresh),
      wrong, bar), el("section", { class: "theirs", "aria-label": "What students see" }, show, el("div", { class: "scene" }, birds.el)));
    refresh();
  }
  private stop(desk: Desk, ways: Ways, t: Teacher, back: () => void): void {
    ways.ask({ title: "Stop teaching here?", rows: [["Back to students", t.aside === 0n ? "Nothing: no packs are open" : `${usd(t.aside)}, all that’s set aside`], ["You keep", `${usd(t.earned)}, already yours`], ["Undo", "No. You can open a new page later"]], yes: "Stop", call: () => stopCall(), done: async () => { await desk.moved(); back(); } });
  }
}
