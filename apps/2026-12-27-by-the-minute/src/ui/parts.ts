// The frame every screen shares: the name, one question, its answers, the lines, the button, the rest.

import { fill, h, set, type Child } from "./h.ts";
import { Instrument } from "./instrument.ts";
import type { World } from "./world.ts";

export interface Frame {
  /** The question. One on a screen. */
  title: string;
  /** The title is somebody's own words. */
  named?: boolean;
  /** Under the question: what is already known. */
  known?: Child;
  answers?: Child;
  lines?: Instrument | HTMLElement | null;
  act?: Child;
  rest?: Child;
}
export interface Shell { sample: boolean; /** Where the name leads. Left out on the first screen. */ home?: () => void }

const flat = (c: Child): Node[] => (c === null || c === undefined || c === false ? [] : Array.isArray(c) ? c.flatMap(flat) : [c instanceof Node ? c : document.createTextNode(String(c))]);

/** One screen. draw() changes only what looks different, so a field keeps its cursor and a button its press. */
export class Screen {
  readonly el: HTMLElement;
  private h1 = h("h1", { tabindex: "-1", "aria-live": "polite" });
  private known = h("div", { class: "known" });
  private slots = { answers: h("div", { class: "answers" }), act: h("div", { class: "act" }), rest: h("div", { class: "rest" }) };
  private lines: HTMLElement | null = null;
  private main: HTMLElement;

  constructor(s: Shell) {
    const name = "By the Minute";
    this.el = h("div", { class: "page" },
      h("header", { class: "top" }, s.home ? h("button", { class: "name", type: "button", "data-key": "home", onclick: s.home }, name) : h("p", { class: "name" }, name), h("p", null, s.sample ? "Sample, test money" : "Test money")),
      this.main = h("main", null, h("div", { class: "ask" }, this.h1, this.known), this.slots.answers, this.slots.act, this.slots.rest));
  }

  draw(f: Frame): void {
    if (this.h1.textContent !== f.title) {
      fill(this.h1, set(f.title));
      this.h1.toggleAttribute("data-content", f.named === true);
    }
    this.put(this.known, f.known);
    this.put(this.slots.answers, f.answers);
    const lines = f.lines instanceof Instrument ? f.lines.el : f.lines ?? null;
    if (lines !== this.lines) { this.lines?.remove(); if (lines) this.slots.answers.after(lines); this.lines = lines; }
    // Nothing to choose: on a desktop the lines take the whole width, and the button stands beside the question.
    this.main.classList.toggle("wide", f.lines instanceof Instrument && this.slots.answers.hidden === true);
    this.put(this.slots.act, f.act);
    this.put(this.slots.rest, f.rest);
  }
  private put(slot: HTMLElement, c: Child): void {
    const next = flat(c);
    slot.hidden = next.length === 0;
    if (next.length === slot.childNodes.length && next.every((n, i) => n === slot.childNodes[i])) return;
    // Parts that are kept, like a field, are moved and never remade.
    if (next.some((n) => slot.contains(n))) slot.replaceChildren(...next); else fill(slot, next);
  }
  focus(): void { this.h1.focus({ preventScroll: true }); }
}

export const stepper = (o: { key: string; before: string; value: string; after?: string; less(): void; more(): void; min: boolean; max: boolean }): Child => [
  h("span", null, o.before),
  h("button", { class: "step", type: "button", "data-key": `${o.key}-less`, "aria-label": "Fewer minutes", disabled: o.min, onclick: o.less }, "−"),
  h("output", null, o.value.replace(" ", "\u00a0")),
  h("button", { class: "step", type: "button", "data-key": `${o.key}-more`, "aria-label": "More minutes", disabled: o.max, onclick: o.more }, "+"),
  o.after && h("span", null, o.after)];

/** A labelled field that keeps itself. */
export function field(o: { id: string; label: string; hint?: string; value: string; max: number; long?: boolean; mode?: string; auto?: string; on(v: string): void }): HTMLElement {
  const input = o.long
    ? h("textarea", { id: o.id, rows: 2, maxlength: o.max, placeholder: o.hint, oninput: () => o.on(input.value.trim()) })
    : h("input", { id: o.id, maxlength: o.max, placeholder: o.hint, inputmode: o.mode, autocomplete: o.auto ?? "off", oninput: () => o.on((input as HTMLInputElement).value.trim()) });
  input.value = o.value;
  return h("p", { class: "field" }, h("label", { for: o.id }, o.label), input);
}

/** The main button. While its send is out it says what it waits for, and after a failure what went wrong. */
export function go(w: World | null, key: string, words: string, tap: () => void, o: { off?: boolean; also?: Child } = {}): Child {
  const { doing, failed } = w?.state.get() ?? { doing: null, failed: null };
  return [
    failed && h("p", { class: "trouble", role: "alert" }, failed.text),
    h("button", { class: "go", type: "button", "data-key": key, disabled: o.off === true || doing !== null, onclick: tap }, doing?.key === key ? `${doing.say}…` : set(words)),
    o.also];
}
export const plain = (w: World | null, key: string, words: string, tap: () => void): Child => {
  const { doing } = w?.state.get() ?? { doing: null };
  return h("button", { class: "plain", type: "button", "data-key": key, disabled: doing !== null, onclick: tap }, doing?.key === key ? `${doing.say}…` : words);
};

/** Copies a link, and shows it to copy by hand where the frame blocks that. */
export function copier(): { words(ready: string): string; shown(): Child; copy(link: string): Promise<void>; on(f: () => void): void } {
  let state: "" | "copied" | "blocked" = "", last = "", tell = (): void => undefined;
  return {
    words: (ready) => (state === "copied" ? "Copied" : ready),
    shown: () => state === "blocked" && h("p", { class: "link", data: true }, last),
    copy: async (link) => {
      last = link;
      try { await navigator.clipboard.writeText(link); state = "copied"; } catch { state = "blocked"; }
      tell();
      if (state === "copied") setTimeout(() => { state = ""; tell(); }, 2500);
    },
    on: (f) => { tell = f; },
  };
}
