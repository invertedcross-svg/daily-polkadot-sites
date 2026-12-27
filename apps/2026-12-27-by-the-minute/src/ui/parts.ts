// The frame every screen shares: the name, one question, its answers, the lines, the button, the rest.

import { h, type Child } from "./h.ts";
import type { Instrument } from "./instrument.ts";

export interface Frame {
  sample: boolean;
  /** Where the name leads. Left out on the first screen. */
  home?: () => void;
  /** The question. One on a screen. */
  title: string;
  /** The title is somebody's own words. */
  named?: boolean;
  /** Under the question: what is already decided. */
  known?: Child;
  answers?: Child;
  lines?: Instrument | HTMLElement | null;
  go?: Child;
  rest?: Child;
}

export function page(f: Frame): HTMLElement {
  const name = "By the Minute";
  return h("main", { class: "page" },
    h("header", { class: "top" }, f.home ? h("button", { class: "name", type: "button", "data-key": "home", onclick: f.home }, name) : h("p", { class: "name" }, name), f.sample && h("p", null, "Sample")),
    h("div", { class: "ask" }, h("h1", { tabindex: "-1", data: f.named }, f.title), f.known),
    f.answers && h("div", { class: "answers" }, f.answers),
    f.lines && (f.lines instanceof HTMLElement ? f.lines : f.lines.el),
    f.go && h("div", { class: "act" }, f.go),
    f.rest && h("div", { class: "rest" }, f.rest));
}

export const stepper = (o: { key: string; before: string; value: string; after: string; less(): void; more(): void; min: boolean; max: boolean }): Child => [
  h("span", null, o.before),
  h("button", { class: "step", type: "button", "data-key": `${o.key}-less`, "aria-label": "One minute less", disabled: o.min, onclick: o.less }, "−"),
  h("output", null, o.value.replace(" ", "\u00a0")),
  h("button", { class: "step", type: "button", "data-key": `${o.key}-more`, "aria-label": "One minute more", disabled: o.max, onclick: o.more }, "+"),
  h("span", null, o.after)];
