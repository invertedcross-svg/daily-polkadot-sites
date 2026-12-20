// Motion (DESIGN.md, "Motion"; docs/design-standard.md, section 3). Small helpers on top of CSS:
// the choreography lives in style.css, keyed by classes and data attributes set here.
//   reveal(root)        sections ease in as they reach the viewport, once
//   glide(group)        a selection indicator that slides from the last choice to the new one,
//                       even though the screen re-renders on every tap
//   roll(el, text)      a label that rolls to its new words when they change
//   pop(el)             a short spring on the element just pressed
// Under prefers-reduced-motion every helper still updates the screen, just without movement.

import { reduceMotion } from "./dom.ts";

let io: IntersectionObserver | null = null;

/** Mark [data-reveal] elements inside root as in view when they enter it. Stagger with style="--i:n". */
export function reveal(root: ParentNode) {
  const els = [...root.querySelectorAll<HTMLElement>("[data-reveal]:not(.in)")];
  if (!els.length) return;
  if (reduceMotion() || !("IntersectionObserver" in window)) { els.forEach((e) => e.classList.add("in")); return; }
  io ??= new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) { e.target.classList.add("in"); io!.unobserve(e.target); }
  }, { rootMargin: "0px 0px -8% 0px", threshold: 0.12 });
  els.forEach((e) => io!.observe(e));
}

const last = new Map<string, { x: number; w: number; y: number; h: number }>();

/** Slide the group's indicator ([data-glide-key] container, .glider child) from the item chosen
 *  before to the one chosen now. The chosen item keeps its own solid fill at rest (so contrast never
 *  depends on the indicator); while the indicator travels, the item waits for it, then takes over. */
export function glide(group: HTMLElement | null) {
  if (!group) return;
  const key = group.dataset.glideKey ?? "";
  const sel = group.querySelector<HTMLElement>('[aria-pressed="true"], [aria-checked="true"]');
  let g = group.querySelector<HTMLElement>(":scope > .glider");
  if (!g) { g = document.createElement("span"); g.className = "glider"; g.setAttribute("aria-hidden", "true"); group.prepend(g); }
  if (!sel) { last.delete(key); return; }
  const to = { x: sel.offsetLeft, y: sel.offsetTop, w: sel.offsetWidth, h: sel.offsetHeight };
  const from = last.get(key);
  last.set(key, to);
  if (!from || reduceMotion() || (from.x === to.x && from.y === to.y && from.w === to.w)) return;
  sel.classList.add("gliding");
  const frame = (r: typeof to) => ({ transform: `translate(${r.x}px, ${r.y}px)`, width: `${r.w}px`, height: `${r.h}px`, opacity: 1 });
  const a = g.animate([frame(from), frame(to)], { duration: 340, easing: "cubic-bezier(0.16, 1, 0.3, 1)" });
  const land = () => sel.classList.remove("gliding");
  a.onfinish = land;
  a.oncancel = land;
}

const shown = new Map<string, string>();

/** Put text in el; if the words under this key changed since last time, roll them in. */
export function roll(el: HTMLElement, key: string, text: string) {
  const was = shown.get(key);
  shown.set(key, text);
  el.textContent = text;
  if (was !== undefined && was !== text && !reduceMotion()) {
    el.animate([{ transform: "translateY(60%)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 280, easing: "cubic-bezier(0.16, 1, 0.3, 1)" });
  }
}

/** A pressed element gets a short spring pop; used after a re-render, on the element tapped. */
export function pop(el: Element | null) {
  if (!el || reduceMotion()) return;
  el.animate([{ transform: "scale(0.94)" }, { transform: "scale(1.03)" }, { transform: "none" }], { duration: 300, easing: "cubic-bezier(0.16, 1, 0.3, 1)" });
}
