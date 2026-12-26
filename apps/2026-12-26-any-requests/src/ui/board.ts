// The board every screen with a line is painted on: a sign at the top, the line with its stops, and
// under it the one thing to do. The words are HTML. The line is drawn behind them, from where they are.

import { FLOWER, SCROLL, SCROLL_SHADE } from "./ornament.ts";
import { around, dollars, downhill, hop, Rail, sideways, type Mark } from "./rail.ts";
import { fill, h, paint, s, still, wide } from "./h.ts";

export interface Row {
  key: string; title: string; right: string; mark: Mark["kind"];
  /** Dollars, for the distance to the row above it. */
  weight: number;
  going?: boolean; mine?: boolean; gone?: boolean; tap?: () => void;
  /** A few words after the title, or in its place. */
  note?: string;
}
export interface Key { key: string; text: string; tone: "go" | "plain" | "step"; off?: boolean; label?: string; tap?: () => void }
export interface Panel { title: string; own?: boolean; sub: string; /** Opens the list of songs, in place of the words under the title. */ change?: () => void; big: string; back?: boolean; /** The name over the whole width, and the figure under the words. */ tall?: boolean; keys: Key[] }

export const scrolls = (): SVGElement => s("svg", { class: "scrolls", viewBox: "-146 -50 292 108", "aria-hidden": "true" },
  `${[1, -1].map((k) => `<g transform="translate(${k * 10} 2) scale(${k * 0.98} .98)"><path class="sh" transform="translate(${1.8 * k} 2.4)" d="${SCROLL_SHADE}"/>${SCROLL}</g>`).join("")}<g transform="translate(0 6)">${FLOWER}</g>`);
export const ribbon = (small: string, large: string): HTMLElement => {
  const tail = (side: string) => s("svg", { class: `tail ${side}`, viewBox: "0 0 48 68", preserveAspectRatio: "none", "aria-hidden": "true" }, '<path d="M0 0H48V68H0L12 34Z"/><path class="fold" d="M22 58H48V68Z"/>');
  return h("p", { class: "ribbon" }, tail("left"), tail("right"), h("span", { class: "face" }, h("span", { data: true }, small), " ", h("b", { data: true }, large)));
};

export const link = (key: string, text: string, onclick: () => void) => h("button", { class: "link", type: "button", "data-key": key, onclick }, text);

const n1 = (x: number) => Math.round(x * 10) / 10;

export class Board {
  readonly el = h("main", { class: "board" });
  protected head = h("div", { class: "head" });
  protected note = h("p", { class: "note" });
  protected line = h("ol", { class: "line" });
  protected panel = h("section", { class: "yours" });
  protected branch = h("p", { class: "branch" });
  protected nav = h("nav", null);
  private rail = new Rail();
  /** Something is on its way up the line: nothing is redrawn until it is there. */
  protected flying = false;

  constructor() {
    this.el.append(this.rail.el, this.head, this.note, this.line, this.panel, this.branch, this.nav);
    new ResizeObserver(() => this.draw()).observe(this.el);
    void document.fonts?.ready.then(() => this.draw());
  }

  protected sign(small: string, large: string): void { fill(this.head, paint("h1", "Any requests?"), scrolls(), ribbon(small, large)); }

  protected drawRows(rows: readonly Row[]): void {
    const spots = new Map([...this.line.children].map((li) => [(li as HTMLElement).dataset.row ?? "", li.getBoundingClientRect()]));
    const gaps = rows.map((r, i) => Math.max(0, (rows[i - 1]?.weight ?? r.weight) - r.weight));
    const all = gaps.reduce((a, b) => a + b, 0) || 1;
    // Never more than half a rem to the dollar, so two songs a dollar apart look a dollar apart.
    const each = Math.min(0.55, 2.4 / all);
    fill(this.line, rows.map((r, i) => {
      const words = [r.title ? h("span", { class: "title", data: r.mark !== "dots" }, r.title) : null, r.note ? h("span", { class: "with" }, r.note) : null, h("span", { class: "sum", data: true }, r.right)];
      const cls = ["stop", r.going && "going", r.mine && "mine", r.key === "now" && "now", (r.gone || r.mark === "back") && "gone"].filter(Boolean).join(" ");
      return h("li", { class: cls, "data-row": r.key, "data-mark": r.mark, "data-weight": r.weight, style: `--g:${(0.35 / rows.length + gaps[i]! / all).toFixed(3)};--far:${(gaps[i]! * each).toFixed(2)}rem;--wide:${rows.length > 4 ? 1.2 : 4}` },
        r.tap && !r.going ? h("button", { type: "button", "data-key": r.key, onclick: r.tap }, words) : h("div", { class: "row" }, words));
    }));
    if (still()) return;
    let until = 0;
    for (const li of this.line.children) {
      const was = spots.get((li as HTMLElement).dataset.row ?? ""), is = li.getBoundingClientRect();
      if (!was || (Math.abs(was.top - is.top) < 1 && Math.abs(was.left - is.left) < 1)) continue;
      li.animate([{ transform: `translate(${was.left - is.left}px, ${was.top - is.top}px)` }, { transform: "none" }], { duration: 240, easing: "cubic-bezier(.45,0,.2,1)" });
      until = performance.now() + 280;
    }
    // The stops slide with their songs.
    const follow = () => { this.draw(); if (performance.now() < until) requestAnimationFrame(follow); };
    if (until > 0) requestAnimationFrame(follow);
  }

  protected drawPanel(p: Panel): void {
    this.panel.classList.toggle("back", p.back === true);
    this.panel.classList.toggle("tall", p.tall === true);
    const button = (k: Key) => h("button", { class: k.tone, type: "button", "data-key": k.key, disabled: k.off, "aria-label": k.label, onclick: k.tap }, k.tone === "step" ? s("svg", { viewBox: "0 0 22 22", width: 22, height: 22, "aria-hidden": "true" }, `<path d="M1 11H21${k.key === "up" ? "M11 1V21" : ""}"/>`) : k.text);
    const steps = p.keys.filter((k) => k.tone === "step"), keys = p.keys.filter((k) => k.tone !== "step");
    // An amount you can change stands between its minus and its plus.
    this.panel.classList.toggle("turn", steps.length > 0);
    const figure = p.big ? paint("output", p.big, { class: `big w${Math.min(4, p.big.length)}`, data: true }) : null;
    fill(this.panel,
      h("h2", { data: p.own, class: p.title.length > 13 ? "long" : null }, p.title),
      p.change ? h("p", { class: "sub" }, link("songs", "Another song", p.change)) : h("p", { class: "sub" }, p.sub),
      steps.length === 2 ? h("div", { class: "dial" }, button(steps[0]!), figure, button(steps[1]!)) : figure,
      h("div", { class: `keys n${keys.length}` }, keys.map(button)));
  }

  /** The line, from where the words are now. */
  protected draw(): void {
    if (!this.el.isConnected || this.flying) return;
    const box = this.el.getBoundingClientRect();
    const at = (el: Element) => { const r = el.getBoundingClientRect(); return { x: r.left - box.left, y: r.top - box.top, w: r.width, mx: r.left - box.left + r.width / 2, my: r.top - box.top + r.height / 2, r: r.right - box.left, b: r.bottom - box.top }; };
    const face = this.head.querySelector(".face"), heading = this.panel.querySelector("h2");
    if (!face || box.width === 0) return;
    const rib = at(face), across = wide(), ends = this.branch.hidden;
    const left = 48;
    const lis = [...this.line.children] as HTMLElement[];
    const marks: Mark[] = lis.flatMap((li) => {
      const row = at(li.firstElementChild!), kind = li.dataset.mark as Mark["kind"];
      return row.w === 0 ? [] : [across ? { x: row.mx, y: rib.my, kind } : { x: left, y: row.my, kind }];
    });
    const real = lis.filter((li) => li.dataset.row !== "now" && li.offsetWidth > 0);
    const ticks = real.slice(1).map((li, i) => (li.dataset.mark === "dots" || real[i]!.dataset.mark === "dots" ? "" : dollars(marks[i]!, marks[i + 1]!, Number(real[i]!.dataset.weight) - Number(li.dataset.weight), !across))).join("");
    const place = marks.find((m) => m.kind === "place"), offers = lis.at(-1)?.dataset.row === "now";
    let line: string, branch = "", arrow = "", tip = "";
    if (across) {
      const here = marks.at(-1);
      line = `M${n1(rib.r - 10)} ${n1(rib.my)}H${n1(box.width)}`;
      if (!ends) branch = around(Math.min(here?.x ?? 0, box.width - 110), rib.my, box.width - 40, at(this.branch).b + 14);
      if (place && here && offers) ({ arrow, tip } = hop(here, place, false));
    } else {
      line = downhill(rib.mx, rib.b, left, box.height);
      if (!ends) branch = sideways(left, at(this.branch).b + 23, box.width);
      if (heading) {
        const mine: Mark = { x: left, y: at(heading).y + 18, kind: "yours" };
        marks.push(mine);
        if (place && offers) ({ arrow, tip } = hop(mine, place, true));
      }
    }
    this.rail.draw({ w: box.width, h: box.height, line, branch, marks, arrow, tip, ticks });
  }
}
