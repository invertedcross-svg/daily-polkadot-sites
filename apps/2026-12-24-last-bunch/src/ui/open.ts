// Opening a stall: four answers and one tap. The falling is worked out from them.

import { openCall } from "../chain/market.ts";
import { UNIT } from "../domain/cash.ts";
import { bytes, fallFor, MOST_BUNCHES, PLACE_BYTES, priceAt, STALL_BYTES, WHAT_BYTES, type Sale, type Terms } from "../domain/sale.ts";
import { bunches, clock, usd } from "../domain/words.ts";
import { Bunches } from "./bunches.ts";
import { Clay } from "./clay.ts";
import { fill, h } from "./h.ts";
import type { Ways } from "./stall.ts";
import type { World } from "./world.ts";

const HALF = UNIT / 2n;
const CLOSES = [30, 45, 60, 90] as const;
const TO_COLLECT = 30 * 60;
/** A stall closes on a five-minute mark, as a person would write it on a sign. */
const mark = (now: number) => Math.floor(now / 300) * 300;

export class Opening {
  readonly el = h("main", { class: "stall opening" });
  private w: World;
  private go: Ways;
  private onOpened: () => void;
  private clay = new Clay();
  private flowers = new Bunches();
  private a = { stall: "", place: "", what: "", count: 10, from: 10n * UNIT, floor: 4n * UNIT, minutes: 60 };
  private again: Sale | null = null;
  /** The five-minute mark the closing times count from, set when they are drawn, so what is read is what is signed. */
  private base = 0;

  constructor(w: World, go: Ways, onOpened: () => void) { this.w = w; this.go = go; this.onOpened = onOpened; }

  /** Starts from the last stall this person opened, so the same again is one tap. */
  async start(like: Sale | null): Promise<void> {
    this.again = like;
    if (like) this.a = { stall: like.stall, place: like.place, what: like.what, count: like.count, from: like.from, floor: like.floor, minutes: CLOSES.reduce((b, m) => (Math.abs(m * 60 - (like.closesAt - like.openedAt)) < Math.abs(b * 60 - (like.closesAt - like.openedAt)) ? m : b), 60) };
    this.draw();
    await this.clay.show(this.figure());
  }

  private figure() { return { text: usd(this.a.from).slice(1).replace(/,/g, ""), height: Math.min(1, Math.max(0.25, Number(this.a.from / UNIT) / 12)), tint: "coral" as const }; }
  terms(): Terms {
    const { stall, place, what, count, from, floor, minutes } = this.a;
    return { stall: stall.trim(), place: place.trim(), what: what.trim(), count, from, floor, ...fallFor(from, floor, minutes), closesAt: this.base + minutes * 60, collectBy: this.base + minutes * 60 + TO_COLLECT };
  }

  private change(next: Partial<typeof this.a>, drop = false): void {
    this.a = { ...this.a, ...next };
    if (this.a.floor > this.a.from) this.a.floor = this.a.from;
    this.draw();
    if (next.from !== undefined) void this.clay.show(this.figure(), drop);
  }

  private field(id: "stall" | "place" | "what", label: string, example: string, max: number): HTMLElement {
    const input = h("input", { id, type: "text", placeholder: example, value: this.a[id], "data-key": id, "data-content": true, autocomplete: "off" });
    input.addEventListener("input", () => {
      while (bytes(input.value) > max) input.value = [...input.value].slice(0, -1).join("");
      this.a[id] = input.value;
      this.act();
    });
    return h("label", { class: "field", for: id }, label, input);
  }
  private slab = h("button", { class: "slab coral", type: "button", "data-key": "act", onclick: () => this.review() });
  private missing() { return (["stall", "place", "what"] as const).find((k) => this.a[k].trim() === ""); }
  private act(): void {
    const ok = this.missing() === undefined;
    this.slab.className = `slab ${ok ? "coral" : "off"}`;
    this.slab.textContent = ok ? `Open at ${usd(this.a.from)}` : { stall: "Name your stall first", place: "Say where you are", what: "Say what’s in a bunch" }[this.missing()!];
  }

  private draw(): void {
    const { a } = this;
    this.base = mark(this.w.now());
    const t = this.terms();
    const lowest = (() => { for (let at = 0; at <= a.minutes * 60; at += t.every) if (priceAt({ ...t, openedAt: 0 }, at) === a.floor) return at; return a.minutes * 60; })();
    const nudge = (key: string, label: string, sign: "+" | "−", off: boolean, f: () => void) => h("button", { class: "nudge", type: "button", "data-key": key, "aria-label": label, disabled: off, onclick: f }, sign);
    this.flowers.set(a.count, a.count, -1);
    this.act();
    fill(this.el,
      h("header", { class: "top" }, h("div", { class: "who" }, h("h1", null, this.again ? "Same again?" : "Open your stall"), this.w.stage ? h("span", { class: "tag" }, "Sample stall") : null), h("button", { class: "quiet", type: "button", "data-key": "home", onclick: () => this.go.home() }, "All stalls")),
      h("div", { class: "tally" }, h("p", { class: "count" }, `Sell ${a.count}`),
        h("div", { class: "nudges" }, nudge("less", "One bunch fewer", "−", a.count <= 1, () => this.change({ count: a.count - 1 })), nudge("more", "One bunch more", "+", a.count >= MOST_BUNCHES, () => this.change({ count: a.count + 1 }))),
        this.flowers.el),
      h("div", { class: "price" }, h("div", { class: "number", role: "group", "aria-label": `Starts at ${usd(a.from)}` }, this.clay.el,
        h("div", { class: "shoulder nudges" }, nudge("lower", "Start 50 cents lower", "−", a.from <= HALF, () => this.change({ from: a.from - HALF }, true)), nudge("higher", "Start 50 cents higher", "+", a.from >= 99n * UNIT, () => this.change({ from: a.from + HALF }, true))),
        this.slab)),
      h("div", { class: "under" },
        this.field("stall", "Stall name", "Such as Halloran Flowers", STALL_BYTES),
        this.field("place", "Where to find you", "Such as Alder Street market", PLACE_BYTES),
        this.field("what", "In a bunch", "Such as tulips and mint", WHAT_BYTES),
        h("div", { class: "field" }, h("span", null, `Never under ${usd(a.floor)}`),
          h("div", { class: "nudges" }, nudge("floor-down", "Lowest price 50 cents lower", "−", a.floor <= HALF, () => this.change({ floor: a.floor - HALF })), nudge("floor-up", "Lowest price 50 cents higher", "+", a.floor + HALF > a.from, () => this.change({ floor: a.floor + HALF })))),
        h("fieldset", { class: "walk" }, h("legend", null, "Sell until"), CLOSES.map((m) => h("button", { class: `chip${m === a.minutes ? " on" : ""}`, type: "button", "data-key": `m-${m}`, "aria-pressed": String(m === a.minutes), onclick: () => this.change({ minutes: m }) }, clock(this.base + m * 60)))),
        h("p", { class: "line" }, a.from === a.floor ? "The price won’t fall." : `Falls ${usd(t.step)} every 3 minutes. Down to ${usd(a.floor)} at ${clock(this.w.now() + lowest)}.`)));
    this.clay.onPlace = ({ x, y, w }) => { const p = this.el.querySelector<HTMLElement>(".price"); for (const [k, v] of [["--sx", x], ["--sy", y], ["--sw", w]] as const) p?.style.setProperty(k, `${v}px`); };
    this.clay.foot = 0.34;
    this.clay.side = 128; // the two buttons under the cents
    this.clay.edge = matchMedia("(min-width: 900px)").matches ? 40 : 16;
    this.clay.replace();
  }

  private review(): void {
    const missing = this.missing();
    if (missing) { this.el.querySelector<HTMLInputElement>(`#${missing}`)?.focus(); return; }
    this.go.ask({
      name: "open", title: `Open ${this.a.stall.trim()}`, tone: "coral",
      rows: () => { const t = this.terms(), n = BigInt(t.count); return [
        ["You sell", `${bunches(t.count)}, at the final price`],
        ["You get", t.from === t.floor ? `${usd(t.from * n)} if they all go` : `${usd(t.floor * n)} to ${usd(t.from * n)} if they all go`],
        ["You promise", `To stay until ${clock(t.collectBy)} for pick-ups`],
        ["You’re paid", "As each buyer collects"],
        ["If they don’t come", `Their money is yours after ${clock(t.collectBy)}`],
        ["Who sees it", "Anyone. The money is test money, held on Paseo"],
      ]; },
      button: () => `Open at ${usd(this.a.from)}`, call: () => openCall(this.terms()), done: () => this.onOpened(),
    });
  }
}
