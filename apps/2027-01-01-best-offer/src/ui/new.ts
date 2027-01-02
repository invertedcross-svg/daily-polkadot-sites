// Putting something up. The form is the poster: the name is typed where it will stand, the photo goes
// where the thing will be, and each bar holds one thing the seller decides.

import { parseCash, formatCash } from "../domain/cash.ts";
import { BY_MAX, COLORS, NOTE_MAX, PLACE_MAX, THING_MAX, tidy, type Color } from "../domain/poster.ts";
import { money } from "../domain/say.ts";
import { clock, setDay, signTime, startOf, weekday } from "../domain/when.ts";
import { el, put } from "./el.ts";
import { make, type Made } from "./cut.ts";
import { go, quiet, type Ctx } from "./parts.ts";
import { frame } from "./stage.ts";
import { measure } from "./text.ts";
import { cash } from "./words.ts";

interface Fields { name: string; floor: string; hold: string; day: number; hour: number; by: string; place: string; note: string; until: number; color: Color }
const show = (v: string): string => { const n = parseCash(v); return n === null ? v : money(n); };
const HINT = "What is it?";
const HOURS = [9, 12, 15, 18, 20, 21];

export class NewPage {
  readonly el = el("section", { class: "new" });
  private ctx: Ctx;
  private f: Fields = { name: "", floor: "", hold: "", day: 3, hour: 18, by: "", place: "", note: "", until: 2, color: "lime" };
  private made: Made | null = null;
  private file: Blob | null = null;
  private url = "";
  private busy = false;
  private bad = "";
  private name: HTMLTextAreaElement;
  private window = el("div", { class: "window" });
  private foot = el("div", { class: "foot" });
  private bars = el("ol", { class: "bars" });
  private swatches = el("div", { class: "swatches", role: "group", "aria-label": "Color" });
  private intro = el("p", { class: "intro" });
  private now = 0;

  constructor(ctx: Ctx) {
    this.ctx = ctx;
    this.name = el("textarea", { class: "name", rows: 2, maxlength: THING_MAX, placeholder: HINT, "aria-label": "What is it", "data-key": "name", "data-content": true, spellcheck: "false", oninput: () => { this.f.name = this.name.value.replace(/\n/g, " "); this.fit(); this.foots(); }, onkeydown: (e) => { if ((e as KeyboardEvent).key === "Enter") { e.preventDefault(); this.name.blur(); } } });
    this.el.append(el("div", { class: "stage" }, this.name, this.window), this.intro, this.bars, el("section", { class: "deal" }, this.swatches, this.foot));
  }
  show(now: number, first: boolean): void {
    this.now = now;
    this.intro.textContent = first ? "Everyone makes one hidden offer, with the money already in. The best one gets it." : "";
    this.fields();
    this.draw();
  }
  /** The sample's second screen: a photo that isn't a museum's. */
  async fill(f: Partial<Fields>, photo: Blob | Made | null): Promise<void> {
    Object.assign(this.f, f);
    this.name.value = this.f.name;
    this.fields();
    if (photo instanceof Blob) await this.take(photo);
    else this.use(photo);
    this.draw();
  }

  private fields(): void {
    const f = this.f;
    const text = (k: "floor" | "hold" | "by" | "place" | "note", label: string, hint: string, max: number, sum = false) => el("li", {}, el("label", {}, el("span", {}, label), el("input", { value: sum && f[k] ? show(f[k]) : f[k], onchange: sum ? (e) => { const t = e.target as HTMLInputElement; if (t.value) t.value = show(t.value); } : null, placeholder: hint, maxlength: max, inputmode: sum ? "decimal" : null, autocomplete: "off", "data-key": k, "data-content": true, oninput: (e) => { f[k] = (e.target as HTMLInputElement).value; this.foots(); } })));
    const days = (from: number, n: number, base: number) => Array.from({ length: n }, (_, i) => ({ v: from + i, t: weekday(startOf(base, from + i)) }));
    const pick = (label: string, kids: Node[]) => el("li", {}, el("div", { class: "pick", role: "group", "aria-label": label }, el("span", {}, label), kids));
    const select = (key: string, label: string, value: number, all: { v: number; t: string }[], on: (v: number) => void) => el("select", { "aria-label": label, "data-key": key, "data-content": true, onchange: (e) => { on(Number((e.target as HTMLSelectElement).value)); this.fields(); this.foots(); } }, all.map((o) => el("option", { value: o.v, selected: o.v === value }, o.t)));
    put(this.bars);
    this.bars.append(
      text("floor", "Lowest offer", "$", 12, true),
      text("hold", "Everyone puts in", "$", 12, true),
      pick("Opens", [select("day", "Day it opens", f.day, days(1, 6, this.now), (v) => { f.day = v; }), select("hour", "Hour it opens", f.hour, HOURS.map((h) => ({ v: h, t: clock(setDay(this.now, 1, h)) })), (v) => { f.hour = v; })]),
      pick("Collect by", [select("until", "Last day to collect", f.until, days(1, 5, startOf(this.now, f.day)).map((d) => ({ ...d })), (v) => { f.until = v; })]),
      text("place", "Collect at", "Address, seen by all", PLACE_MAX),
      text("by", "Seller", "You or your shop", BY_MAX),
      text("note", "Details", "Anything to know", NOTE_MAX),
    );
  }
  private draw(): void {
    const { f } = this;
    this.el.style.setProperty("--bar", COLORS[f.color]);
    put(this.swatches, (Object.keys(COLORS) as Color[]).map((c) => el("button", { type: "button", "aria-label": `Color: ${c}`, "aria-pressed": c === f.color ? "true" : "false", "data-key": `color-${c}`, style: `background:${COLORS[c]}`, onclick: () => { f.color = c; this.draw(); } }, c === f.color ? "Color" : null)));
    const input = () => el("input", { type: "file", accept: "image/*", class: "hide", "data-key": "photo", onchange: (e) => { const p = (e.target as HTMLInputElement).files?.[0]; if (p) void this.take(p); } });
    put(this.window, this.made
      ? [el("img", { src: this.url, alt: f.name || "Your photo", class: this.made.picture.cut ? "cut" : "whole" }), el("label", { class: "swap" }, "Another photo", input()), this.made.picture.cut && this.file ? quiet("Keep the background", "whole", () => void this.take(this.file!, true)) : null]
      : el("label", { class: "add" }, el("b", { "aria-hidden": "true" }, "+"), this.busy ? "One moment" : "Add a photo", el("small", {}, "A plain wall behind it works best"), input()));
    this.fit();
    this.foots();
  }
  private async take(file: Blob, whole = false): Promise<void> {
    this.file = file;
    this.busy = true;
    this.draw();
    const made = await make(file, whole);
    this.busy = false;
    this.bad = made ? "" : "That photo can’t be read. Try another.";
    if (made) this.use(made);
    this.draw();
  }
  private use(made: Made | null): void {
    this.made = made;
    if (this.url) URL.revokeObjectURL(this.url);
    this.url = made ? URL.createObjectURL(new Blob([made.image as Uint8Array<ArrayBuffer>])) : "";
  }
  fit(): void {
    const { wide, u, w } = frame(), text = this.f.name || HINT;
    const words = text.split(/\s+/), room = wide ? w * 0.5 : 360;
    const longest = Math.max(...words.map(measure), 0.1);
    this.name.style.fontSize = `${Math.min(wide ? 210 : 112, room / longest) * u}px`;
  }

  private terms() {
    const f = this.f, floor = parseCash(f.floor), hold = parseCash(f.hold), opensAt = setDay(this.now, f.day, f.hour), collectBy = setDay(startOf(this.now, f.day), f.until, 18);
    return { name: tidy(f.name, THING_MAX), by: tidy(f.by, BY_MAX), place: tidy(f.place, PLACE_MAX), note: tidy(f.note, NOTE_MAX), floor, hold, opensAt, collectBy: Math.max(collectBy, opensAt + 86_400) };
  }
  /** What is still missing, in the order of the page. */
  private missing(): string {
    const t = this.terms();
    if (!t.name) return "Name it first";
    if (!t.floor) return "Set the lowest offer";
    if (!t.hold || t.hold < t.floor) return "Set what everyone puts in";
    if (!t.place) return "Say where to collect it";
    if (!t.by) return "Say who sells it";
    return "";
  }
  private foots(): void {
    const t = this.terms(), no = this.missing();
    put(this.foot, this.bad ? el("p", { role: "alert", class: "terms" }, this.bad) : null,
      go(no || "Put it up", "putup", no || this.busy ? null : () => this.up()),
      t.floor && t.hold && t.hold >= t.floor ? el("p", { class: "terms" }, `Everyone puts in ${money(t.hold)}, so offers stay hidden. Nobody can offer more, so set it high.`) : null);
  }
  private up(): void {
    const t = this.terms(), { w, sheet } = this.ctx;
    sheet.open({
      title: `Put up ${t.name}?`,
      rows: [["Offers", `${cash(t.floor!)} to ${formatCash(t.hold!)}`], ["Opens", signTime(t.opensAt, this.now)], ["Collect by", signTime(t.collectBy, this.now)], ["After that", "Only the whole sale can be called off"]],
      yes: "Put it up", photo: true,
      call: () => w.list({ name: t.name, by: t.by, note: t.note, place: t.place, floor: t.floor!, hold: t.hold!, opensAt: t.opensAt, collectBy: t.collectBy }, { by: t.by, note: t.note, place: t.place, color: this.f.color, picture: this.made?.picture ?? null, image: this.made?.image ?? null }),
      done: async () => { await this.fill({ name: "", floor: "", hold: "", note: "" }, null); await w.look(); const id = await w.newest(); if (id) { void this.ctx.remind(`${t.name} is open.`, t.opensAt + 20, id); this.ctx.go({ at: "lot", id }); } },
    });
  }
}
