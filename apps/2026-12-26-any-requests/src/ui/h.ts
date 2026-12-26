// Elements without a framework.

type Child = Node | string | number | null | undefined | false | readonly Child[];

/** h("button", { class: "key", onclick: go }, "Go"). null, undefined and false are left out; `data` marks people's own words. */
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Record<string, unknown> | null, ...children: Child[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v === null || v === undefined || v === false) continue;
    if (typeof v === "function") el.addEventListener(k.slice(2), v as EventListener);
    else if (k === "value") (el as unknown as HTMLInputElement).value = String(v);
    else el.setAttribute(k === "data" ? "data-content" : k, v === true ? "" : String(v));
  }
  add(el, children);
  return el;
}
function add(el: Node, children: readonly Child[]): void {
  for (const c of children) {
    if (c === null || c === undefined || c === false) continue;
    if (Array.isArray(c)) add(el, c);
    else el.appendChild(c instanceof Node ? c : document.createTextNode(String(c)));
  }
}

/**
 * Swaps an element's children only when something would look different, and gives the focus back to
 * the control with the same data-key. A button swapped between press and release never hears its tap.
 */
export function fill(el: Element, ...children: Child[]): void {
  const next = h("div", null, ...children);
  if (next.innerHTML === el.innerHTML) return;
  const held = el.contains(document.activeElement) ? (document.activeElement as HTMLElement).dataset.key : undefined;
  el.replaceChildren(...next.childNodes);
  if (held) el.querySelector<HTMLElement>(`[data-key="${CSS.escape(held)}"]`)?.focus();
}

const NS = "http://www.w3.org/2000/svg";
export function s(tag: string, props: Record<string, string | number>, inner = ""): SVGElement {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(props)) el.setAttribute(k, String(v));
  if (inner) el.innerHTML = inner;
  return el;
}

export const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
export const wide = () => matchMedia("(min-width: 60rem)").matches;

/** Painted lettering: one word or figure in enamel, with its outline and its shade (style.css, .paint). */
export const paint = (tag: "h1" | "h2" | "p" | "output" | "span", text: string, props: Record<string, unknown> = {}): HTMLElement =>
  h(tag, { ...props, class: `paint ${props.class ?? ""}`.trim(), "data-t": text }, text);
