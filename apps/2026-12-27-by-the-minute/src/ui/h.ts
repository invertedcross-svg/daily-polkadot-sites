// Elements without a framework.

export type Child = Node | string | number | null | undefined | false | readonly Child[];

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

export const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** The display face draws ’ + and , far lighter than its letters. In large type they get a stroke and stand closer. */
export const set = (s: string): Child => s.split(/([’+,])/).map((x) => (/^[’+,]$/.test(x) ? h("span", { class: x === "’" ? "mark apostrophe" : "mark" }, x) : x));
