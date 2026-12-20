// The pile (DESIGN.md, "The bold move"): one question's answers, every team's strip of paper,
// fallen into piles of matching answers. The host taps a pile to mark it right; every team in
// it gets the point. The entrance replays the moment after pens down: the strips start as a
// column, one per team in join order, and slide into their piles.

import { h, s, reduceMotion } from "./dom.ts";
import type { AnswerGroup } from "../domain/answers.ts";

export interface PileOpts {
  groups: AnswerGroup[];
  teamNames: string[];
  right: boolean[];
  /** Tap a pile to mark it; leave out for a pile you only read. */
  onToggle?: (group: number) => void;
  /** Play the entrance: strips fall from a column into their piles. */
  intro?: boolean;
  /** Labels for screen readers: which question this is. */
  question: number;
  /** Only the strips and counts: no "also written" or team names (the home page's first screen). */
  bare?: boolean;
}

/** Each slip under the top one is cut a little differently: how far its right edge sits in, and its turn. */
const SLIP_W = [0, 10, -6, 16, 2];
const SLIP_R = [0, 1.1, -0.9, 1.6, -0.5];

const tickPath = "M5 17.5 11.5 24 27 7.5";

export function tickSvg(cls = "tick"): SVGSVGElement {
  return s("svg", { class: cls, viewBox: "0 0 32 32", "aria-hidden": "true" }, s("path", { d: tickPath, pathLength: 1 }));
}
export function crossSvg(cls = "cross"): SVGSVGElement {
  return s("svg", { class: cls, viewBox: "0 0 32 32", "aria-hidden": "true" }, s("path", { d: "M8 8l16 16M24 8 8 24", pathLength: 1 }));
}

function names(teams: number[], all: string[]): string {
  const n = teams.map((t) => all[t] ?? `Team ${t + 1}`);
  if (n.length <= 2) return n.join(" and ");
  return `${n.slice(0, 2).join(", ")} and ${n.length - 2} more`;
}

export function pileBoard(o: PileOpts): HTMLElement {
  const list = h("ol.piles", { "aria-label": `Answers to question ${o.question}, in piles` });
  o.groups.forEach((g, gi) => {
    const blank = g.key === "";
    const count = g.teams.length;
    const others = g.spellings.filter((sp) => sp !== g.label);
    const label = blank ? "Left blank" : g.label;
    const strips = g.teams.slice(0, 5).map((t, k) => h("span.strip", { dataset: { team: String(t) }, style: `--k:${k};--w:${SLIP_W[k] ?? 0}px;--r:${SLIP_R[k] ?? 0}deg`, "aria-hidden": "true" }, k === 0 ? h("span.strip-ink", label) : null));
    const body = [
      h("span.stack", { style: `--n:${Math.min(count, 5)}` }, strips),
      h("span.pile-text",
        // The strip already shows the answer in ink; the label stays for screen readers only.
        h("span.pile-label", { class: blank ? "blank" : "sr-only" }, label),
        others.length && !o.bare ? h("span.pile-also", `Also written: ${others.slice(0, 3).join(", ")}${others.length > 3 ? "…" : ""}`) : null,
        o.bare ? null : h("span.pile-teams", names(g.teams, o.teamNames)),
      ),
      h("span.pile-count", { "aria-hidden": "true" }, String(count)),
      tickSvg("pile-tick"),
    ];
    const words = `${label}: ${count === 1 ? "1 team" : `${count} teams`}${others.length ? `, also written ${others.join(", ")}` : ""}`;
    const item = h("li.pile", { dataset: { group: String(gi) }, class: o.right[gi] ? "right" : undefined });
    if (o.onToggle && !blank) {
      const btn = h("button.pile-hit", { type: "button", "aria-pressed": o.right[gi] ? "true" : "false" }, body);
      btn.addEventListener("click", () => o.onToggle?.(gi));
      item.append(btn);
    } else {
      item.append(h("div.pile-hit.static", { role: "group", "aria-label": `${words}${o.right[gi] ? ". Right" : ""}` }, body));
    }
    list.append(item);
  });
  if (o.intro) requestAnimationFrame(() => fallIntoPiles(list));
  return list;
}

/** The entrance: each strip starts in a column (one row per team, join order) and slides into its pile. */
export function fallIntoPiles(list: HTMLElement) {
  if (reduceMotion() || !list.isConnected) return;
  const box = list.getBoundingClientRect();
  const strips = [...list.querySelectorAll<HTMLElement>(".strip")];
  const rowH = Math.min(40, Math.max(26, box.height / Math.max(strips.length, 1)));
  strips.forEach((el) => {
    const t = Number(el.dataset.team ?? 0);
    const r = el.getBoundingClientRect();
    const dx = box.left + 6 - r.left;
    const dy = box.top + t * rowH - r.top;
    const tilt = ((t % 3) - 1) * 2.4;
    el.animate(
      [
        { transform: `translate(${dx}px, ${dy}px) rotate(${tilt}deg)`, opacity: 0 },
        { transform: `translate(${dx}px, ${dy}px) rotate(${tilt}deg)`, opacity: 1, offset: 0.18 },
        { transform: "translate(0, 0) rotate(0deg)", opacity: 1 },
      ],
      { duration: 820, delay: 120 + t * 55, easing: "cubic-bezier(0.16, 1, 0.3, 1)", fill: "backwards" },
    );
  });
  list.querySelectorAll<HTMLElement>(".pile-text, .pile-count").forEach((el, i) => {
    el.animate([{ opacity: 0, transform: "translateY(8px)" }, { opacity: 1, transform: "none" }], { duration: 420, delay: 640 + i * 30, easing: "cubic-bezier(0.16, 1, 0.3, 1)", fill: "backwards" });
  });
}

/** After a pile is tapped: the tick draws and the pile settles with a small spring. */
export function markPile(item: HTMLElement | null, right: boolean) {
  if (!item) return;
  item.classList.toggle("right", right);
  const btn = item.querySelector<HTMLElement>(".pile-hit");
  btn?.setAttribute("aria-pressed", right ? "true" : "false");
  if (reduceMotion()) return;
  const path = item.querySelector<SVGPathElement>(".pile-tick path");
  if (right && path) path.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: 300, easing: "cubic-bezier(0.65, 0, 0.35, 1)" });
  item.querySelector(".stack")?.animate([{ transform: "translateY(0) scale(1)" }, { transform: "translateY(-3px) scale(1.02)" }, { transform: "none" }], { duration: 320, easing: "cubic-bezier(0.16, 1, 0.3, 1)" });
}
