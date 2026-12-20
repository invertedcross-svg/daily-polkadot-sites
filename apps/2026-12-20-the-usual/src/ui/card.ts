// The punch card (DESIGN.md, "Signature interaction"). A kraft card with eight slots, one per
// week, over a photograph of the loaf. A bought week is a hole through the paper to the bread; a
// skipped week keeps its paper and gets a stamp. When a week turns "bought" while the card is on
// screen, its paper disc drops out (the signature moment, about 600ms).
//
// The paper is an SVG with a mask, so the holes show the real <picture> underneath and the card
// scales as one piece. The words a screen reader needs are in a list beside it.

import { h, s, reduceMotion } from "./dom.ts";
import gen from "../photos.gen.json";
import { dateShort, dayName, clockTime, type Clock, type Slot, type SlotState } from "../domain/club.ts";

const W = 400;
const H = 260;
const R = 27;
const COLS = [58, 152, 248, 342];
const ROWS = [118, 196];

let uid = 0;
/** What each card last showed, so a slot that changes to "bought" can be punched in front of the person. */
const lastDrawn = new Map<string, Map<number, SlotState>>();

const SAY: Record<SlotState, string> = {
  bought: "bought",
  next: "buys next",
  ahead: "ahead",
  skipped: "skipped",
  missed: "not bought",
  off: "an off week",
  ended: "after the usual ended",
};

export interface CardOpts {
  /** Remembers what this card showed, for the punch (a usual's id, or "demo"). */
  key: string;
  bakery: string;
  /** "Mira · 1 country loaf · up to $12" */
  line: string;
  slots: Slot[];
  cutoffAt: number | null; // the next buy's cutoff, typed into the "next" slot
  clock: Clock;
  eager?: boolean;
  /** Animate the slots in on first paint (the page's entrance). */
  enter?: boolean;
}

/** Draws the card. Returns the element and whether a week was punched just now. */
export function punchCard(o: CardOpts): { el: HTMLElement; punched: number | null } {
  const id = `pc${++uid}`;
  const before = lastDrawn.get(o.key);
  const now = new Map(o.slots.map((x) => [x.week, x.state]));
  lastDrawn.set(o.key, now);
  const fresh = before ? o.slots.filter((x) => x.state === "bought" && before.get(x.week) !== undefined && before.get(x.week) !== "bought").map((x) => x.week) : [];
  const punched = fresh.length ? fresh[fresh.length - 1] : null;

  const pos = (i: number) => ({ x: COLS[i % 4], y: ROWS[Math.floor(i / 4)] });
  const mask = s("mask", { id: `${id}-m`, maskUnits: "userSpaceOnUse", x: 0, y: 0, width: W, height: H },
    s("rect", { x: 0, y: 0, width: W, height: H, fill: "#fff" }),
    ...o.slots.map((x, i) => (x.state === "bought" ? s("circle", { cx: pos(i).x, cy: pos(i).y, r: R, fill: "#000" }) : null)),
  );
  const marks: SVGElement[] = [];
  o.slots.forEach((x, i) => {
    const { x: cx, y: cy } = pos(i);
    const g = s("g", { class: `slot slot-${x.state}`, style: `--i:${i}` });
    switch (x.state) {
      case "bought":
        // A die-cut: the paper's shadow inside the hole, and its torn edge.
        g.appendChild(s("circle", { class: "slot-shade", cx, cy: cy - 1.5, r: R - 1.5 }));
        g.appendChild(s("circle", { class: "slot-cut", cx, cy, r: R }));
        break;
      case "next":
        g.appendChild(s("circle", { class: "slot-ring dashed", cx, cy, r: R }));
        if (o.cutoffAt) {
          g.appendChild(s("text", { class: "slot-word", x: cx, y: cy - 2, "text-anchor": "middle" }, dayName(o.cutoffAt, o.clock).slice(0, 3)));
          g.appendChild(s("text", { class: "slot-word", x: cx, y: cy + 12, "text-anchor": "middle" }, clockTime(o.cutoffAt, o.clock)));
        }
        break;
      case "skipped":
        g.appendChild(s("circle", { class: "slot-stamp", cx, cy, r: R - 2 }));
        g.appendChild(s("circle", { class: "slot-stamp thin", cx, cy, r: R - 7 }));
        g.appendChild(s("text", { class: "slot-stamp-word", x: cx, y: cy + 4, "text-anchor": "middle" }, "skip"));
        break;
      case "missed":
        g.appendChild(s("circle", { class: "slot-ring", cx, cy, r: R }));
        g.appendChild(s("path", { class: "slot-cross", d: `M${cx - 8} ${cy - 8}l16 16M${cx + 8} ${cy - 8}l-16 16` }));
        break;
      case "off":
        g.appendChild(s("circle", { class: "slot-dot", cx, cy, r: 3 }));
        break;
      default:
        g.appendChild(s("circle", { class: "slot-ring", cx, cy, r: R }));
    }
    g.appendChild(s("text", { class: "slot-date", x: cx, y: cy + R + 17, "text-anchor": "middle" }, dateShort(x.at, o.clock)));
    marks.push(g);
  });
  const disc = punched !== null && !reduceMotion()
    ? (() => { const i = o.slots.findIndex((x) => x.week === punched); const p = pos(i); return s("circle", { class: "punch-disc", cx: p.x, cy: p.y, r: R }); })()
    : null;

  const svg = s("svg", { class: "punch-paper", viewBox: `0 0 ${W} ${H}`, "aria-hidden": "true", focusable: "false" },
    s("defs", {}, mask),
    s("rect", { class: "paper", x: 0, y: 0, width: W, height: H, mask: `url(#${id}-m)` }),
    s("rect", { class: "paper-rule", x: 10, y: 10, width: W - 20, height: H - 20, rx: 8 }),
    s("text", { class: "card-name", x: 24, y: 46 }, o.bakery),
    s("text", { class: "card-line", x: 24, y: 70 }, o.line),
    ...marks,
    disc,
  );

  const el = h("figure.punch", { class: `${o.enter ? "enter" : ""}${punched !== null ? " just-punched" : ""}`.trim() || undefined },
    loafUnder(),
    svg,
    h("figcaption.sr-only", `${o.bakery}: ${o.line}.`),
    h("ol.sr-only", o.slots.map((x) => h("li", `Saturday ${dateShort(x.at, o.clock)}: ${SAY[x.state]}`))),
  );
  return { el, punched };
}

/** The loaf under the paper, drawn larger than the card so the crust fills every hole (a
 *  background, so nothing hangs past the card's edge). AVIF where the browser takes it. */
function loafUnder(): HTMLElement {
  const p = (gen as Record<string, { colour: string }>)["loaf-top"];
  // Set on the element itself (not through a custom property), so the address resolves against the page.
  const url = (t: string) => `url("./photos/loaf-top-1024.${t}")`;
  const el = h("div.punch-photo", { "aria-hidden": "true" });
  el.style.backgroundColor = p.colour;
  el.style.backgroundImage = url("webp");
  el.style.backgroundImage = `image-set(${url("avif")} type("image/avif"), ${url("webp")} type("image/webp"))`;
  return el;
}

/** Forget a card's last drawing (the demo resets). */
export function forgetCards() { lastDrawn.clear(); }
