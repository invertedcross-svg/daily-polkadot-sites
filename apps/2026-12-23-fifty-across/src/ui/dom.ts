// Elements from code. No framework: a screen is built once and then patched.

export type Kid = Node | string | number | false | null | undefined;
type Props = Record<string, unknown>;

/** h("button.big", { onclick, "aria-label": "Close" }, "Open"). A dot adds a class. */
export function h<K extends keyof HTMLElementTagNameMap>(tag: K | `${K}.${string}`, props: Props = {}, ...kids: (Kid | Kid[])[]): HTMLElementTagNameMap[K] {
  const [name, ...classes] = tag.split(".");
  const el = document.createElement(name!) as HTMLElementTagNameMap[K];
  if (classes.length) el.className = classes.join(" ");
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith("on") && typeof v === "function") el.addEventListener(k.slice(2), v as EventListener);
    else if (k === "value" || k === "checked") (el as unknown as Props)[k] = v;
    else el.setAttribute(k, v === true ? "" : String(v));
  }
  put(el, ...kids);
  return el;
}

/** Replaces an element's children. */
export function put(el: Element, ...kids: (Kid | Kid[])[]): void {
  const all = kids.flat().filter((k): k is Node | string | number => k !== null && k !== undefined && k !== false);
  el.replaceChildren(...all.map((k) => (typeof k === "number" ? String(k) : k)));
}

/** What a person typed, or the sample's data: the checks tell it from the product's own words. */
export const data = (text: string | number, tag: "span" | "b" = "span"): HTMLElement => h(tag, { "data-content": true }, text);
