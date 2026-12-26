// Making and changing elements, without a framework.

type Kid = Node | string | null | false | undefined | Kid[];
type Props = Record<string, string | number | boolean | null | undefined | ((e: Event) => void)>;

/** el("button", { class: "bar", onclick: go }, "I’m here"). Null and false props are left out. */
export function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Props = {}, ...kids: Kid[]): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  for (const [name, v] of Object.entries(props)) {
    if (v === null || v === undefined || v === false) continue;
    if (typeof v === "function") node.addEventListener(name.slice(2), v);
    else if (name === "value") (node as unknown as HTMLInputElement).value = String(v);
    else node.setAttribute(name, v === true ? "" : String(v));
  }
  node.append(...flat(kids));
  return node;
}
const flat = (kids: Kid[]): (Node | string)[] => kids.flatMap((k) => (k === null || k === undefined || k === false ? [] : Array.isArray(k) ? flat(k) : [k]));

/** What a person or a teacher wrote, apart from the product's own words. */
export const said = (text: string): HTMLSpanElement => el("span", { "data-content": true }, text);

/**
 * Puts `kids` in `node`, only if the result differs from what is there. The control that had the focus
 * keeps it, found by its data-key.
 */
export function put(node: Element, ...kids: Kid[]): void {
  const next = document.createElement("div");
  next.append(...flat(kids));
  if (next.innerHTML === node.innerHTML) return;
  const key = node.contains(document.activeElement) ? document.activeElement?.getAttribute("data-key") : null;
  node.replaceChildren(...next.childNodes);
  if (key) node.querySelector<HTMLElement>(`[data-key="${key}"]`)?.focus({ preventScroll: true });
}

export const calm = (): boolean => matchMedia("(prefers-reduced-motion: reduce)").matches;
/** One step of the product's motion (tokens.css has the same). */
export const STEP = 240;
/** The one long movement: a bird leaves one side, then lands on the other. */
export const FLIGHT = 720;
