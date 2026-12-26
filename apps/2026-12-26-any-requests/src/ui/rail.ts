// The painted line: one path from the piano past every song, with a branch that carries money back.
// The words are ordinary HTML. This draws behind them, from where they really are on the page.

import { s } from "./h.ts";

export interface Mark { x: number; y: number; kind: "song" | "yours" | "place" | "played" | "back" | "dots" }
export interface Drawing { w: number; h: number; line: string; branch: string; marks: Mark[]; arrow: string; tip: string; /** One for every dollar between two songs. */ ticks: string }

const WIDTH = 14;
const SIZE = { song: 9, yours: 16, place: 12, played: 9, back: 9, dots: 3 } as const;

export class Rail {
  readonly el = s("svg", { class: "rail", "aria-hidden": "true", focusable: "false" });
  private shade = s("path", { class: "l-shade", "stroke-width": WIDTH + 4 });
  private edge = s("path", { class: "l-edge", "stroke-width": WIDTH });
  private red = s("path", { class: "l-red", "stroke-width": WIDTH - 5 });
  private dash = s("path", { class: "l-dash" });
  private away = s("path", { class: "l-dash away" });
  private ticks = s("path", { class: "l-tick" });
  private marks = s("g", {});
  private arrow = s("path", { class: "l-arrow" });
  private was = "";

  constructor() { this.el.append(this.shade, this.edge, this.red, this.dash, this.away, this.ticks, this.arrow, this.marks); }

  draw(d: Drawing): void {
    const key = JSON.stringify(d);
    if (key === this.was) return; // the dashes keep drifting while nothing moves
    this.was = key;
    this.el.setAttribute("width", String(d.w));
    this.el.setAttribute("height", String(d.h));
    this.el.setAttribute("viewBox", `0 0 ${d.w} ${d.h}`);
    const both = `${d.line}${d.branch}`;
    for (const p of [this.edge, this.red]) p.setAttribute("d", both);
    // The shade is drawn 3 px over, so it stops 3 px short of the page.
    this.shade.setAttribute("d", both.replaceAll(`H${n(d.w)}`, `H${n(d.w - 3)}`));
    this.dash.setAttribute("d", d.line);
    this.away.setAttribute("d", d.branch);
    this.ticks.setAttribute("d", d.ticks);
    this.arrow.setAttribute("d", d.arrow + d.tip);
    this.marks.innerHTML = d.marks.map(({ x, y, kind }) => {
      const r = SIZE[kind];
      if (kind === "dots") return [-9, 0, 9].map((o) => `<circle class="m-dots" cx="${x}" cy="${y + o}" r="${r}"/>`).join("");
      return `<g class="m-${kind}"><circle class="m-shade" cx="${x + 2}" cy="${y + 3}" r="${r + 1}"/><circle class="m-disc" cx="${x}" cy="${y}" r="${r}"/><circle class="m-eye" cx="${x}" cy="${y}" r="${(r * 0.43).toFixed(1)}"/></g>`;
    }).join("");
  }
}

const n = (x: number) => Math.round(x * 10) / 10;
/** Down from the piano, 45 degrees to the left margin, then down past every song. */
export const downhill = (cx: number, from: number, left: number, to: number): string => {
  const turn = from + 28;
  return `M${n(cx)} ${n(from - 6)}V${n(turn)}H${n(left + 36)}L${n(left)} ${n(turn + 36)}V${n(to)}`;
};
/** Leaves the line at 45 degrees and runs off the right edge at `y`. */
export const sideways = (left: number, y: number, w: number): string => `M${n(left)} ${n(y - 44)}L${n(left + 44)} ${n(y)}H${n(w)}`;
/** On a wide screen: out to the right margin from the last song, down, and back under the controls. */
export const around = (x: number, y: number, right: number, low: number): string => {
  const cut = Math.min(56, right - x, (low - y) / 3);
  return `M${n(right - cut)} ${n(y)}L${n(right)} ${n(y + cut)}V${n(low - 44)}L${n(right - 44)} ${n(low)}H0`;
};
/** The dollars between two stops as small marks beside the line, so the distance between them can be read. */
export function dollars(a: { x: number; y: number }, b: { x: number; y: number }, gap: number, upright: boolean): string {
  if (gap < 2 || gap > 14) return "";
  return Array.from({ length: gap - 1 }, (_, i) => {
    const t = (i + 1) / gap;
    return upright ? `M${n(a.x + 11)} ${n(a.y + (b.y - a.y) * t)}h7` : `M${n(a.x + (b.x - a.x) * t)} ${n(a.y - 11)}v-7`;
  }).join("");
}
/** The way your song would go: from your stop, around the outside, to its new place. */
export function hop(a: { x: number; y: number }, b: { x: number; y: number }, upright: boolean): { arrow: string; tip: string } {
  if (upright) {
    const out = a.x - 34, end = { x: b.x - 15, y: b.y + 13 };
    return { arrow: `M${n(a.x - 8)} ${n(a.y - 14)}C${n(out)} ${n(a.y - 50)} ${n(out)} ${n(end.y + 33)} ${n(end.x)} ${n(end.y)}`, tip: `M${n(b.x - 26)} ${n(b.y + 22)}L${n(b.x - 14)} ${n(b.y + 11)}L${n(b.x - 9)} ${n(b.y + 27)}` };
  }
  const dir = a.x > b.x ? 1 : -1, reach = Math.min(90, Math.abs(a.x - b.x) / 3), end = { x: b.x + 18 * dir, y: b.y + 20 };
  return { arrow: `M${n(a.x - 14 * dir)} ${n(a.y + 18)}C${n(a.x - reach * dir)} ${n(a.y + 66)} ${n(b.x + reach * dir)} ${n(b.y + 66)} ${n(end.x)} ${n(end.y)}`, tip: `M${n(b.x + 20 * dir)} ${n(b.y + 38)}L${n(b.x + 16 * dir)} ${n(b.y + 18)}L${n(b.x + 36 * dir)} ${n(b.y + 18)}` };
}
