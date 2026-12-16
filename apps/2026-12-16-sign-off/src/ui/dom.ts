// A very small DOM helper: h("button.primary", { onclick }, "Lock $600"). From Fair Shake.

type Child = Node | string | number | null | undefined | false | Child[];
type Props = Record<string, unknown> & { class?: string; style?: string; dataset?: Record<string, string> };

export function h<K extends keyof HTMLElementTagNameMap>(tag: K | `${K}.${string}` | `${K}#${string}`, props?: Props | Child, ...children: Child[]): HTMLElementTagNameMap[K] {
  const [name, ...rest] = tag.split(/(?=[.#])/);
  const el = document.createElement(name as K);
  for (const r of rest) {
    if (r.startsWith(".")) el.classList.add(...r.slice(1).split(".").filter(Boolean));
    else if (r.startsWith("#")) el.id = r.slice(1);
  }
  if (props && (typeof props !== "object" || props instanceof Node || Array.isArray(props))) { children.unshift(props as Child); props = undefined; }
  for (const [k, v] of Object.entries((props as Props) ?? {})) {
    if (v == null || v === false) continue;
    if (k === "class") el.classList.add(...String(v).split(/\s+/).filter(Boolean));
    else if (k === "dataset") Object.assign(el.dataset, v);
    else if (k.startsWith("on") && typeof v === "function") el.addEventListener(k.slice(2), v as EventListener);
    else if (k in el && !k.includes("-") && k !== "list" && k !== "form") (el as unknown as Record<string, unknown>)[k] = v;
    else el.setAttribute(k, v === true ? "" : String(v));
  }
  append(el, children);
  return el;
}

function append(el: Node, kids: Child[]) {
  for (const c of kids) {
    if (c == null || c === false) continue;
    if (Array.isArray(c)) append(el, c);
    else el.appendChild(typeof c === "object" ? c : document.createTextNode(String(c)));
  }
}

export const SVGNS = "http://www.w3.org/2000/svg";
export function s<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number | undefined> = {}, ...kids: (SVGElement | string | null | undefined)[]): SVGElementTagNameMap[K] {
  const el = document.createElementNS(SVGNS, tag);
  for (const [k, v] of Object.entries(attrs)) if (v !== undefined) el.setAttribute(k, String(v));
  for (const k of kids) if (k != null) el.appendChild(typeof k === "string" ? document.createTextNode(k) : k);
  return el;
}

export function replace(el: Element, ...kids: Child[]) {
  el.replaceChildren();
  append(el, kids);
}

export const reduceMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

let liveEl: HTMLElement | null = null;
/** Say something to screen readers without moving focus. */
export function announce(text: string) {
  liveEl ??= document.getElementById("live");
  if (!liveEl) return;
  liveEl.textContent = "";
  requestAnimationFrame(() => { if (liveEl) liveEl.textContent = text; });
}

let toastTimer = 0;
export function toast(text: string, kind: "ok" | "err" | "info" = "info", ms = 3600) {
  const t = document.getElementById("toast");
  if (!t) return;
  t.textContent = text;
  t.dataset.kind = kind;
  t.classList.add("on");
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => t.classList.remove("on"), ms);
  announce(text);
}

/** Show a skeleton only if loading takes more than 150ms, and keep it at least 300ms. */
export async function withSkeleton<T>(work: Promise<T>, show: () => void): Promise<T> {
  let shownAt = 0;
  const t = setTimeout(() => { shownAt = performance.now(); show(); }, 150);
  try {
    const v = await work;
    if (shownAt) { const left = 300 - (performance.now() - shownAt); if (left > 0) await new Promise((r) => setTimeout(r, left)); }
    return v;
  } finally { clearTimeout(t); }
}
