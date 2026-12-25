// Elements without a framework.

type Child = Node | string | number | null | undefined | false | readonly Child[];
type Props = Record<string, unknown>;

/** h("button", { class: "slab", onclick: go, "aria-label": "Yes" }, "Yes"). null, undefined and false are left out. */
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props?: Props | null, ...children: Child[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k.startsWith("on") && typeof v === "function") el.addEventListener(k.slice(2), v as EventListener);
    else if (k === "value") (el as unknown as { value: string }).value = String(v);
    else el.setAttribute(k === "data" ? "data-content" : k, v === true ? "" : String(v));
  }
  put(el, children);
  return el;
}

function put(el: Element, children: readonly Child[]): void {
  for (const c of children) {
    if (c === null || c === undefined || c === false) continue;
    if (Array.isArray(c)) put(el, c);
    else el.append(c instanceof Node ? c : String(c));
  }
}

/**
 * fill(), but only when what would show is different. The clock ticks every second, and a button that
 * is swapped between the press and the release never hears the tap.
 */
export function refill(el: Element, ...children: Child[]): void {
  const next = h("div", null, ...children);
  if (next.innerHTML === el.innerHTML) return;
  fill(el, ...next.childNodes);
}

/** Swaps an element's children, and gives the focus back to the control with the same data-key. */
export function fill(el: Element, ...children: Child[]): void {
  const held = el.contains(document.activeElement) ? (document.activeElement as HTMLElement).dataset.key : undefined;
  const made = document.createDocumentFragment();
  put(made as unknown as Element, children);
  el.replaceChildren(made);
  if (held) el.querySelector<HTMLElement>(`[data-key="${CSS.escape(held)}"]`)?.focus();
}

export const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** The place a flower has left, large: for a table with nothing on it. */
export const hole = (): HTMLElement => h("div", { class: "hole", "aria-hidden": "true" });
