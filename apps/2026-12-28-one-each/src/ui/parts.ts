// The pieces the screens are made of, and the small worlds they show.

import type { World } from "../state/world.ts";
import { el, type Kid } from "./el.ts";
import type { Sheet } from "./sheet.ts";
import { COLORS } from "./solid.ts";
import type { Actor, Spot } from "./stage.ts";

export type Place = { at: "write" } | { at: "all" } | { at: "give"; id: number } | { at: "take"; id: number } | { at: "bad" };
export interface Ctx {
  w: World;
  sheet: Sheet;
  go(p: Place): void;
  draw(): void;
  /** False in a plain browser with a real link: there is no account there. */
  inApp: boolean;
  linkTo(id: number): string;
  remind(text: string, at: number, id: number): Promise<boolean>;
}
type Lay = (w: number, h: number) => Pick<Spot, "x" | "y" | "scale" | "actors">;
export interface Shown { a: Kid[]; b?: Kid[]; bar?: Kid[]; c?: Kid[]; /** By the name of the element they stand in. */ worlds?: Record<string, Lay> }

export const go = (text: Kid, tap: (() => void) | null, plain = false): HTMLButtonElement => el("button", { type: "button", class: plain ? "go plain" : "go", "data-key": plain ? "plain" : "go", disabled: tap === null, onclick: tap ?? undefined }, el("span", {}, text));
export const quiet = (text: Kid, tap: () => void, key: string): HTMLButtonElement => el("button", { type: "button", class: "quiet", "data-key": key, onclick: tap }, text);
export const say = (...k: Kid[]): HTMLElement => el("p", { class: "say" }, ...k);
export const cap = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);
export const note = (...k: Kid[]): HTMLElement => el("p", { class: "note" }, ...k);
/** Where the button was, while there is nothing to press. */
export const wait = (text: Kid): HTMLElement => el("p", { class: "wait", role: "status" }, text);
/** Of a pictured crowd, how many stand out for `some` of the real `n`. */
export const share = (shown: number, some: number, n: number): number => (n === 0 ? 0 : Math.min(shown, Math.round((shown * some) / n)));
export const status = (text: Kid): HTMLElement | null => (text ? el("p", { class: "status", role: "status" }, text) : null);
export const world = (name: string): HTMLElement => el("div", { class: "world", "data-world": name });
export const chip = (text: string, on: boolean, tap: () => void, key: string, data = false, off = false): HTMLElement => el("button", { type: "button", class: "chip", "data-content": data, "data-key": key, "aria-pressed": on ? "true" : "false", disabled: off, onclick: tap }, text);

export async function copy(text: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* a frame may refuse it */ }
  const box = el("textarea", { value: text, readonly: true, class: "hide" });
  document.body.append(box);
  box.select();
  const ok = document.execCommand("copy");
  box.remove();
  return ok;
}

// ---------------------------------------------------------------- the worlds

export const WHITE = "#f6f4ee", GOLD = "#ffb31a", CLOTH = "#fdf6fa";
export interface Look { shape: number; color: number }
const COLOR = (i: number): string => COLORS[i] ?? COLORS[0]!;
const C30 = Math.cos(Math.PI / 6);
/** The same small wobble for the same person every time. */
const wobble = (i: number, salt: number) => (((i * 37 + salt * 17) % 11) / 11 - 0.5) * 0.14;
/** Which of `n` stand out, spread through the crowd. */
export function spread(n: number, some: number): Set<number> {
  return new Set(Array.from({ length: n }, (_, i) => i).sort((a, b) => ((a * 0.618) % 1) - ((b * 0.618) % 1)).slice(0, some));
}

/** People standing in a square: those who get one hold it, those who miss out are gold. */
export function crowd(n: number, miss: number, holds: Look | null): Lay {
  return (w, h) => {
    const cols = Math.max(1, Math.ceil(Math.sqrt(n))), rows = Math.max(1, Math.ceil(n / cols)), gap = 1.12, span = (cols + rows - 2) * gap;
    const scale = Math.min(w / (span * C30 + 0.9), h / (span * 0.5 + 1.75), 92), gold = spread(n, miss);
    return {
      scale, x: w / 2 - ((cols - rows) * gap * C30 * scale) / 2, y: (h - (span * 0.5 + 1.75) * scale) / 2 + 1.42 * scale,
      actors: Array.from({ length: n }, (_, i): Actor => ({ key: `p${i}`, what: "person", x: (i % cols) * gap + wobble(i, 1), y: Math.floor(i / cols) * gap + wobble(i, 2), color: gold.has(i) ? GOLD : WHITE, ...(holds && !gold.has(i) ? { holds } : {}) })),
    };
  };
}
/** People in line, gold first. On a tall floor they stand at the table; in a strip they fill its top. */
export function queue(firsts: number, rest: number, look: Look, stock: number): Lay {
  return (w, h) => {
    const who = (i: number): Pick<Actor, "key" | "what" | "color"> => ({ key: `q${i}`, what: "person", color: i < firsts ? GOLD : WHITE });
    const line = (step: number) => Array.from({ length: Math.min(firsts + rest, Math.ceil(w / step) + 1) }, (_, i) => i);
    if (h <= 200) {
      const scale = Math.max(30, Math.min(54, h / 3.2));
      return { scale, x: 0.8 * scale, y: 1.5 * scale, actors: line(1.3 * C30 * scale).map((i): Actor => ({ ...who(i), x: i * 0.8, y: -i * 0.5 })) };
    }
    const scale = Math.min(w / 5.6, h / 3.4, 100), low = -0.62;
    return { scale, x: 1.75 * scale, y: h / 2 - 0.42 * scale, actors: [
      { key: "table", what: "table", x: -1.35, y: -0.7, z: low, size: [2.3, 1.35, 0.62], color: CLOTH },
      ...Array.from({ length: Math.min(12, stock) }, (_, i): Actor => ({ key: `t${i}`, what: look.shape, x: -1.05 + (i % 4) * 0.53, y: -0.48 + Math.floor(i / 4) * 0.4, size: 0.95, color: COLOR(look.color) })),
      ...line(0.9 * C30 * scale).map((i): Actor => ({ ...who(i), x: 1.45 + i * 0.8, y: -0.12 - i * (w > 480 ? 0.1 : 0.2), z: low })),
    ] };
  };
}
/** What is on the table, up to 24 of them drawn. The table is made for `of`, and stays as they go. */
export function tray(n: number, look: Look, of = n): Lay {
  return (w, h) => {
    const all = Math.min(24, Math.max(4, n, of)), shown = Math.min(24, n), cols = Math.max(2, Math.round(Math.sqrt(all * 1.4))), rows = Math.max(2, Math.ceil(all / cols)), step = 0.56;
    const [W, D] = [cols * step + 0.2, rows * step + 0.2], scale = Math.min(w / ((W + D) * C30 + 0.2), h / ((W + D) * 0.5 + 0.9), 96);
    // What is left stays around the middle of the table.
    const slots = Array.from({ length: cols * rows }, (_, i) => [i % cols, Math.floor(i / cols)] as const).map((p, i) => ({ p, i, far: Math.hypot(p[0] - (cols - 1) / 2, p[1] - (rows - 1) / 2) })).sort((a, b) => a.far - b.far || a.i - b.i).slice(0, shown);
    return { scale, x: w / 2 - ((W - D) * C30 * scale) / 2, y: (h - ((W + D) * 0.5 + 0.5) * scale) / 2 + 0.12 * scale, actors: [
      { key: "table", what: "table", x: 0, y: 0, z: -0.5, size: [W, D, 0.5], color: CLOTH },
      ...slots.map(({ p, i }): Actor => ({ key: `t${i}`, what: look.shape, x: 0.38 + p[0] * step, y: 0.38 + p[1] * step, color: COLOR(look.color) })),
    ] };
  };
}
/** One person, big. */
export const alone = (color: string, holds: Look | null): Lay => (w, h) => { const scale = Math.min(h / 1.9, w / 1.1); return { scale, x: w / 2 - 0.1 * scale, y: h - 0.4 * scale, actors: [{ key: "me", what: "person", x: 0, y: 0, color, ...(holds ? { holds } : {}) }] }; };
/** One thing, big. */
export const single = (look: Look, size = 0.62, foot = 0.8): Lay => (w, h) => ({ scale: Math.min(w, h) / size, x: w / 2, y: h * foot, actors: [{ key: `s${look.shape}`, what: look.shape, x: 0, y: 0, color: COLOR(look.color) }] });
