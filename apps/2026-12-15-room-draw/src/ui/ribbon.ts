// The bid editor. A ribbon that is the whole rent, cut into one band per room: drag a
// divider to move money between neighbouring rooms, or use each room's row to type an
// exact amount or step it up and down. The amounts always add up to the rent.

import { h, replace } from "./dom.ts";
import { setRoom, moveDivider, dividerAt } from "../domain/split.ts";
import { evenSplit } from "../domain/fair.ts";
import * as money from "../domain/money.ts";
import type { Room } from "../domain/codec.ts";

export interface RibbonOptions {
  rooms: Room[];
  rent: number;
  currency: money.Currency;
  values: number[];
  cap: number | null;
  onChange: (values: number[], cap: number | null) => void;
  onFocusRoom?: (room: number | null) => void;
}

export class Ribbon {
  readonly el: HTMLElement;
  private values: number[];
  private cap: number | null;
  private bar!: HTMLElement;
  private bands: HTMLElement[] = [];
  private handles: HTMLElement[] = [];
  private rows: { input: HTMLInputElement; delta: HTMLElement; row: HTMLElement }[] = [];
  private capInput!: HTMLInputElement;
  private capNote!: HTMLElement;
  private readonly unit: number; // one major unit in minor units
  private readonly step: number; // what + and - move

  constructor(private o: RibbonOptions) {
    this.values = o.values.slice();
    this.cap = o.cap;
    this.unit = 10 ** money.minorDigits(o.currency);
    const evenMajor = o.rent / o.rooms.length / this.unit;
    this.step = this.unit * (evenMajor >= 2000 ? 50 : evenMajor >= 400 ? 10 : evenMajor >= 60 ? 5 : 1);
    this.el = h("div.ribbon-wrap");
    this.build();
  }

  get(): { values: number[]; cap: number | null } { return { values: this.values.slice(), cap: this.cap }; }

  private fmt(v: number) { return money.fmt(v, this.o.currency, { whole: true }); }
  private even() { return evenSplit(this.o.rent, this.o.rooms.length); }

  private build() {
    const n = this.o.rooms.length;
    this.bar = h("div.ribbon", { "aria-hidden": "false" });
    this.bands = this.o.rooms.map((r, i) => h("div.band", { class: `t${i % 8}` }, h("span", `R${i + 1}`)));
    this.handles = Array.from({ length: n - 1 }, (_, k) => {
      const el = h("div.handle", {
        role: "slider", tabindex: "0",
        "aria-label": `Between ${this.o.rooms[k]!.name} and ${this.o.rooms[k + 1]!.name}`,
        "aria-valuemin": "0", "aria-valuemax": String(this.o.rent),
      }, h("span.grip"));
      el.addEventListener("pointerdown", (e) => this.drag(e, k));
      el.addEventListener("keydown", (e) => this.key(e, k));
      return el;
    });
    this.bar.append(...this.bands, ...this.handles);

    const list = h("ol.bid-rows");
    this.rows = this.o.rooms.map((r, i) => {
      const input = h("input.amount", {
        type: "text", inputMode: "decimal", autocomplete: "off", spellcheck: false,
        "aria-label": `${r.name}, your amount`, id: `bid-${i}`,
      });
      input.addEventListener("change", () => this.typed(i, input));
      input.addEventListener("keydown", (e) => {
        if (e.key === "Enter") { e.preventDefault(); this.typed(i, input); input.select(); }
        if (e.key === "ArrowUp" || e.key === "ArrowDown") { e.preventDefault(); this.nudge(i, e.key === "ArrowUp" ? 1 : -1); input.select(); }
      });
      input.addEventListener("focus", () => { this.o.onFocusRoom?.(i); input.select(); });
      input.addEventListener("blur", () => this.o.onFocusRoom?.(null));
      const delta = h("span.delta");
      const row = h("li.bid-row", { class: `t${i % 8}` },
        h("span.swatch", { "aria-hidden": "true" }, `R${i + 1}`),
        h("label.bid-name", { htmlFor: `bid-${i}` }, r.name),
        delta,
        h("div.amount-box",
          h("button.nudge", { type: "button", "aria-label": `Less for ${r.name}`, onclick: () => this.nudge(i, -1) }, "−"),
          h("span.prefix", { "aria-hidden": "true" }, money.symbol(this.o.currency)),
          input,
          h("button.nudge", { type: "button", "aria-label": `More for ${r.name}`, onclick: () => this.nudge(i, 1) }, "+"),
        ),
      );
      list.append(row);
      return { input, delta, row };
    });

    this.capInput = h("input.amount", { type: "text", inputMode: "decimal", id: "bid-cap", autocomplete: "off", placeholder: "No limit", "aria-describedby": "cap-note" });
    this.capNote = h("p.hint#cap-note", "Private, like your bid. If the fair prices can't keep everyone under their limit, limits are set aside for everyone and you can object to the result.");
    this.capInput.addEventListener("change", () => {
      const t = this.capInput.value.trim();
      const v = t ? money.parse(t, this.o.currency) : null;
      this.cap = v && v > 0 ? Math.min(v, this.o.rent) : null;
      this.paint();
      this.o.onChange(this.values.slice(), this.cap);
    });
    const capBox = h("details.cap", { open: this.cap != null },
      h("summary", "Add a budget limit"),
      h("div.cap-body",
        h("label", { htmlFor: "bid-cap" }, "The most I can pay"),
        h("div.amount-box.solo", h("span.prefix", { "aria-hidden": "true" }, money.symbol(this.o.currency)), this.capInput),
        this.capNote,
      ),
    );

    const reset = h("button.link", { type: "button", onclick: () => this.set(this.even()) }, "Start again from an even split");
    replace(this.el,
      h("div.ribbon-head", h("span.ribbon-total", "Whole rent ", h("strong", this.fmt(this.o.rent))), h("span.ribbon-check", { "aria-live": "polite" })),
      this.bar,
      h("p.hint.ribbon-hint", "Drag the dividers, or set each room below. The amounts always add up to the rent."),
      list,
      h("div.bid-foot", reset),
      capBox,
    );
    this.paint();
  }

  private set(v: number[]) {
    this.values = v;
    this.paint();
    this.o.onChange(this.values.slice(), this.cap);
  }

  private typed(i: number, input: HTMLInputElement) {
    const v = money.parse(input.value, this.o.currency);
    if (v == null) { input.setAttribute("aria-invalid", "true"); input.value = money.plain(this.values[i]!, this.o.currency); setTimeout(() => input.removeAttribute("aria-invalid"), 1200); return; }
    this.set(setRoom(this.values, i, v, this.o.rent));
  }

  private nudge(i: number, dir: 1 | -1) {
    const cur = this.values[i]!;
    const target = dir > 0 ? Math.floor(cur / this.step) * this.step + this.step : Math.ceil(cur / this.step) * this.step - this.step;
    this.set(setRoom(this.values, i, target, this.o.rent));
  }

  private key(e: KeyboardEvent, k: number) {
    const big = this.step * 5;
    const at = dividerAt(this.values, k);
    const map: Record<string, number> = { ArrowRight: this.step, ArrowUp: this.step, ArrowLeft: -this.step, ArrowDown: -this.step, PageUp: big, PageDown: -big };
    let pos: number | null = null;
    if (e.key in map) pos = at + map[e.key]!;
    if (e.key === "Home") pos = at - this.values[k]!;
    if (e.key === "End") pos = at + this.values[k + 1]!;
    if (pos == null) return;
    e.preventDefault();
    this.set(moveDivider(this.values, k, pos));
  }

  private drag(e: PointerEvent, k: number) {
    const handle = this.handles[k]!;
    handle.setPointerCapture(e.pointerId);
    handle.classList.add("dragging");
    this.o.onFocusRoom?.(k);
    const rect = this.bar.getBoundingClientRect();
    const snap = this.unit * (this.o.rent / this.unit > 4000 ? 5 : 1);
    const move = (ev: PointerEvent) => {
      const x = Math.min(Math.max(ev.clientX - rect.left, 0), rect.width);
      const pos = Math.round(((x / rect.width) * this.o.rent) / snap) * snap;
      const next = moveDivider(this.values, k, pos);
      if (next.some((v, i) => v !== this.values[i])) this.set(next);
    };
    const up = () => {
      handle.classList.remove("dragging");
      handle.removeEventListener("pointermove", move);
      handle.removeEventListener("pointerup", up);
      handle.removeEventListener("pointercancel", up);
      this.o.onFocusRoom?.(null);
    };
    handle.addEventListener("pointermove", move);
    handle.addEventListener("pointerup", up);
    handle.addEventListener("pointercancel", up);
    e.preventDefault();
  }

  private paint() {
    const even = this.even();
    const rent = this.o.rent;
    this.values.forEach((v, i) => {
      const pct = (v / rent) * 100;
      const band = this.bands[i]!;
      band.style.flexBasis = `${pct}%`;
      band.classList.toggle("thin", pct < 7);
      const row = this.rows[i]!;
      if (document.activeElement !== row.input) row.input.value = money.plain(v, this.o.currency);
      const d = v - even[i]!;
      row.delta.textContent = Math.abs(d) < this.unit ? "Even share" : `${money.fmt(d, this.o.currency, { whole: true, sign: true })} vs even`;
      row.delta.dataset.dir = Math.abs(d) < this.unit ? "even" : d > 0 ? "up" : "down";
    });
    this.handles.forEach((hd, k) => {
      const at = dividerAt(this.values, k);
      hd.style.left = `${(at / rent) * 100}%`;
      hd.setAttribute("aria-valuenow", String(at));
      hd.setAttribute("aria-valuetext", `${this.o.rooms[k]!.name} ${this.fmt(this.values[k]!)}, ${this.o.rooms[k + 1]!.name} ${this.fmt(this.values[k + 1]!)}`);
    });
    const check = this.el.querySelector(".ribbon-check");
    if (check) check.textContent = `All ${this.fmt(rent)} placed`;
    if (this.capInput && document.activeElement !== this.capInput) this.capInput.value = this.cap == null ? "" : money.plain(this.cap, this.o.currency);
    if (this.capNote) {
      const top = Math.max(...this.values);
      this.capNote.dataset.warn = this.cap != null && this.cap < Math.min(...this.values) ? "1" : "";
      void top;
    }
  }
}
