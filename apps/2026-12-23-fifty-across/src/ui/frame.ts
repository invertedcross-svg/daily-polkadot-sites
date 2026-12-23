// A window: a title bar, a close button that closes, and on a wide screen a title bar you can drag it by.

import { art } from "./pixels.ts";
import { h, type Kid } from "./dom.ts";

export interface Frame { el: HTMLElement; body: HTMLElement; title: HTMLElement }
interface Options { name: string; label: string; close?: { label: string; run: () => void }; tool?: HTMLElement; level?: 1 | 2 }

export function frame({ name, label, close, tool, level = 2 }: Options, title: Kid[], ...body: Kid[]): Frame {
  const words = h(level === 1 ? "h1.name" : "h2.name", {}, ...title);
  const bar = h("header.bar", {}, words, tool, close && h("button.close", { "aria-label": close.label, onclick: close.run }, art("close")));
  const inside = h("div.body", {}, ...body);
  const el = h("section.win", { "aria-label": label, "data-win": name }, bar, inside);
  drag(el, bar, name);
  return { el, body: inside, title: words };
}

const moved = new Map<string, { x: number; y: number }>();
const wide = () => matchMedia("(min-width: 900px)").matches;

function drag(el: HTMLElement, bar: HTMLElement, name: string) {
  const put = () => { const m = wide() ? moved.get(name) : undefined; el.style.translate = m ? `${m.x}px ${m.y}px` : ""; };
  put();
  bar.addEventListener("pointerdown", (e) => {
    if (!wide() || e.button !== 0 || (e.target as Element).closest("button")) return;
    const from = moved.get(name) ?? { x: 0, y: 0 }, box = el.getBoundingClientRect();
    const move = (to: PointerEvent) => {
      // The title bar never leaves the screen, so a window can always be taken hold of again.
      const dx = Math.min(innerWidth - 80 - box.left, Math.max(80 - box.right, to.clientX - e.clientX));
      const dy = Math.min(innerHeight - 40 - box.top, Math.max(-box.top, to.clientY - e.clientY));
      moved.set(name, { x: Math.round(from.x + dx), y: Math.round(from.y + dy) });
      put();
    };
    const drop = () => { bar.removeEventListener("pointermove", move); bar.removeEventListener("pointerup", drop); bar.removeEventListener("pointercancel", drop); };
    bar.setPointerCapture(e.pointerId);
    bar.addEventListener("pointermove", move);
    bar.addEventListener("pointerup", drop);
    bar.addEventListener("pointercancel", drop);
  });
}

/** A dialog in the same frame. Escape and the close button both close it, and then `gone` runs. */
export function dialog(name: string, title: Kid[], label: string, gone: () => void, ...body: Kid[]): { el: HTMLDialogElement; title: HTMLElement; body: HTMLElement; close(): void } {
  const el = h("dialog", { "aria-label": label });
  const f = frame({ name, label, close: { label: "Close", run: () => el.close() } }, title, ...body);
  el.append(f.el);
  el.addEventListener("close", () => { el.remove(); gone(); });
  // A tap on the desktop behind it closes it too.
  el.addEventListener("click", (e) => { if (e.target === el) el.close(); });
  document.body.append(el);
  el.showModal();
  return { el, title: f.title, body: f.body, close: () => el.close() };
}
