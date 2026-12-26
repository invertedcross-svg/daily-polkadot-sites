// Where the money of one pack is: what is still the student's above the line, what the teacher has
// earned below it, each as tall as its share.

import { ends, left, nextPart, paid, quietAt, quote, still, type Pack, type Teacher } from "../domain/pack.ts";
import { date, longDate, word } from "../domain/words.ts";
import type { Desk } from "./desk.ts";
import { el, put } from "./el.ts";
import { usd } from "./lines.ts";
import type { Ways } from "./student.ts";
import { takeBack } from "./student.ts";

const birds = (n: number, tone: string): HTMLElement => el("div", { class: `room ${tone}`, "aria-hidden": "true" }, Array.from({ length: n }, (_, i) => el("span", { class: "mat in" }, el("i", { class: `mark ${i % 2 ? "heron" : "crane"}` }))));

export class PackPage {
  readonly el = el("main", { class: "side split" });
  private desk: Desk;
  private ways: Ways;
  private back: () => void;
  private went: { at: number }[] | null = null;
  private others: { id: number; name: string; left: number }[] = [];
  private read = "";

  constructor(desk: Desk, ways: Ways, back: () => void) { this.desk = desk; this.ways = ways; this.back = back; }

  update(): void {
    const { teacher: t, pack: p } = this.desk.state.get();
    if (!t || !p) return;
    const key = `${p.id} ${p.taken}`;
    if (this.read !== key) { this.read = key; void this.desk.others().then((o) => { this.others = o; this.update(); }, () => undefined); void this.desk.visits(p).then((v) => { this.went = v; this.update(); }, () => undefined); }
    const now = this.desk.now(), open = p.state === "open", q = quote(p, t, now);
    const top = el("header", { class: "top" }, el("button", { type: "button", "data-key": "back", onclick: this.back }, "Back"), el("p", {}, `bought ${date(t.zone, p.boughtAt)}`));
    const take = () => this.ways.ask(takeBack(t, p, this.desk.now(), () => this.desk.moved()));
    const yours = open ? still(p) : p.back;
    this.el.style.setProperty("--yours", String(Math.max(1, Number(yours))));
    this.el.style.setProperty("--hers", String(Math.max(1, Number(p.price - yours))));
    put(this.el,
      el("div", { class: "mine" }, top,
        el("h1", { class: "count" }, usd(yours)),
        el("p", { class: "under" }, open ? `still yours, for ${left(p) === 1 ? "one class" : `${word(left(p)).toLowerCase()} classes`}` : p.state === "back" ? "came back to you" : "left: you took them all"),
        open ? birds(left(p), "ink") : null,
        open ? el("dl", {}, fact("Who holds it", `Polkadot, not ${t.name}`), fact("Good until", longDate(t.zone, ends(p, t))), q.full ? null : [fact(`If ${t.name} stops`, `All ${usd(yours)} back`), fact(`No class by ${date(t.zone, quietAt(p, t))}`, `All ${usd(yours)} back`), p.taken ? fact("If you leave", `${usd(q.back)} back. A class you took counts at ${usd(p.single)}`) : null]) : null,
        open && q.full ? el("button", { type: "button", class: "bar", "data-key": "act", onclick: take }, el("b", {}, `Take ${usd(q.back)} back`)) : null,
        el("nav", { class: "foot", "aria-label": "More" },
          open && !q.full ? el("button", { type: "button", "data-key": "act", onclick: take }, `Leave, and take ${usd(q.back)} back`) : null,
          this.others.map((o) => el("button", { type: "button", "data-key": `with-${o.id}`, onclick: () => this.ways.visit(o.id) }, `${word(o.left)} left with ${o.name}`)))),
      el("section", { class: "theirs" },
        el("h2", {}, `${usd(open ? paid(p) : p.price - p.back)} went to ${t.name}`),
        this.went?.length ? el("ul", { class: "list", "data-content": true }, this.went.map((v) => el("li", {}, el("span", {}, date(t.zone, v.at)), el("span", {}, usd(p.price / BigInt(p.count)))))) : el("p", {}, p.taken === 0 ? `The first ${usd(open ? nextPart(p) : 0n)} goes when you say you’re here.` : "")));
  }
}
const fact = (k: string, v: string): HTMLElement => el("div", {}, el("dt", {}, k), el("dd", {}, v));
