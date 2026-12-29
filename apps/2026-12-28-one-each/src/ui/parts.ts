// The pieces the screens are made of, and the small worlds they show.

import type { World } from "../state/world.ts";
import { el, said, type Kid } from "./el.ts";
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
/** Counts up while the things are in the air. */
export const beat = { n: 0 };
export interface Shown { /** The things are in the air: draw again on every beat. */ lively?: boolean; a: Kid[]; b?: Kid[]; bar?: Kid[]; c?: Kid[]; /** By the name of the element they stand in. */ worlds?: Record<string, Lay> }

export const go = (text: Kid, tap: (() => void) | null, plain = false): HTMLButtonElement => el("button", { type: "button", class: plain ? "go plain" : "go", "data-key": plain ? "plain" : "go", disabled: tap === null, onclick: tap ?? undefined }, el("span", {}, text));
export const quiet = (text: Kid, tap: () => void, key: string): HTMLButtonElement => el("button", { type: "button", class: "quiet", "data-key": key, onclick: tap }, text);
export const say = (...k: Kid[]): HTMLElement => el("p", { class: "say" }, ...k);
export const DEAF = "Can’t reach it right now.", CHANCE = "Chance. Nobody knows yet", OWED = "Turns owed still count.", LATE = "first come, first served";
export const cap = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);
export const note = (...k: Kid[]): HTMLElement => el("p", { class: "note" }, ...k);
/** What the second floor promises. */
export const promise = (when: string): HTMLElement => say("Whoever misses\u00a0out goes first ", said(when), ".");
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

/** `YOU` is the person looking. `FIRST` is whoever missed out: plain, without a thing, and at the front of the next line. */
export const WHITE = "#f6f4ee", FIRST = "#7d78a8", YOU = "#332752", CLOTH = "#fdf6fa", MAT = "#e9dcea";
export interface Look { shape: number; color: number }
const COLOR = (i: number): string => COLORS[i] ?? COLORS[0]!;
const C30 = Math.cos(Math.PI / 6);
/** The same small wobble for the same person every time. */
const wobble = (i: number, salt: number) => (((i * 37 + salt * 17) % 11) / 11 - 0.5) * 0.14;
/** Which of `n` stand out, spread through the crowd. */
export function spread(n: number, some: number): Set<number> {
  return new Set(Array.from({ length: n }, (_, i) => i).sort((a, b) => ((a * 0.618) % 1) - ((b * 0.618) % 1)).slice(0, some));
}

/** What a crowd can show besides: which one is you, and the things still in the air while the draw is on. */
export interface Extra { you?: boolean; air?: { look: Look; count: number; /** The draw is made: they come down one by one into the hands of those who got one, yours last. */ land?: boolean }; /** Room over the heads, for the same crowd with things in the air next. */ room?: boolean; /** Whether you got one, once that is known. */ got?: boolean }
/** People in staggered rows, so nobody stands behind anybody: those who get one hold it, the others are plain. */
export function crowd(n: number, miss: number, holds: Look | null, { you = false, air, room = false, got = true }: Extra = {}): Lay {
  return (w, h) => {
    const step = 1, deep = 0.9, head = air || room ? 1.95 : 1.42, tall = head + 0.33;
    const fit = (rows: number) => { const cols = Math.ceil(n / rows + (rows > 1 ? 0.5 : 0)); return { rows, cols, scale: Math.min(w / ((cols - 1) * step + 1.05), h / ((rows - 1) * deep + tall), h > 420 || w > 800 ? 140 : 92) }; };
    const { rows, cols, scale } = Array.from({ length: Math.min(6, Math.max(1, n)) }, (_, i) => fit(i + 1)).reduce((a, b) => (b.scale > a.scale ? b : a));
    const without = spread(you ? n - 1 : n, miss), actors: Actor[] = [], spots: [number, number][] = [];
    for (let row = 0, i = 0; i < n; row++) {
      // Every second row is one shorter, and stands in the gaps of the one before it.
      const here = Math.min(n - i, rows > 1 && row % 2 ? cols - 1 : cols);
      for (let k = 0; k < here; k++, i++) {
        const u = (k - (here - 1) / 2) * step + ((cols - here) % 2 !== row % 2 ? step / 2 : 0) + wobble(i, 1) * 0.4, v = row * deep + wobble(i, 2) * 0.4;
        const [x, y] = [v + u / (2 * C30), v - u / (2 * C30)], me = you && i === n - 1;
        spots.push([x, y]);
        actors.push({ key: `p${i}`, what: "person", x, y, color: me ? YOU : without.has(i) ? FIRST : WHITE, ...(holds && !without.has(i) ? { holds } : {}) });
      }
    }
    // In the air they go from one person to another, all at once, in an order with no pattern to it.
    if (air) {
      const order = spots.map((_, i) => i).sort((a, b) => ((a * 0.618) % 1) - ((b * 0.618) % 1));
      const count = Math.min(air.count, n), mine = you && got, others = order.filter((i) => !(you && i === n - 1));
      // Whoever missed out last time has one for certain, as far as they go.
      const hands = [...others.filter((i) => without.has(i)), ...others.filter((i) => !without.has(i))].slice(0, mine ? count - 1 : count).sort((a, b) => ((a * 0.382) % 1) - ((b * 0.382) % 1));
      if (mine) hands.push(n - 1);
      for (let k = 0; k < Math.min(count, air.land ? hands.length : n); k++) {
        const [x, y] = spots[air.land ? hands[k]! : order[(k + beat.n * 3) % n]!]!;
        actors.push({ key: `a${k}`, what: air.look.shape, x: x + (air.land ? 0.19 : 0), y: y + (air.land ? 0.19 : 0), z: air.land ? 0.42 : 1.5, color: COLOR(air.look.color), ...(air.land ? { after: 0.15 + (k * 1.4) / count } : {}) });
      }
    }
    return { scale, x: w / 2, y: (h - ((rows - 1) * deep + tall) * scale) / 2 + head * scale, actors };
  };
}
/** People in line, those who missed out last time first. On a tall floor they stand at the table; in a strip they fill its top. */
export function queue(firsts: number, rest: number, look: Look, stock: number, you = -1, wells = stock): Lay {
  return (w, h) => {
    const who = (i: number): Pick<Actor, "key" | "what" | "color"> => ({ key: `q${i}`, what: "person", color: i === you ? YOU : i < firsts ? FIRST : WHITE });
    // As many as fit whole.
    const line = (step: number, from: number) => Array.from({ length: Math.min(firsts + rest, Math.max(1, Math.floor((w - from) / step) + 1)) }, (_, i) => i);
    if (h <= 200) {
      const scale = Math.max(30, Math.min(54, h / 3.2));
      return { scale, x: 0.44 * scale, y: 1.5 * scale, actors: line(1.3 * C30 * scale, 0.94 * scale).map((i): Actor => ({ ...who(i), x: i * 0.8, y: -i * 0.5 })) };
    }
    // Nine at most, in rows of as many as fit whole, one row in front of the other.
    const scale = Math.min(w / 5.6, h / 3.4, 100), low = -0.62, all = Math.min(9, firsts + rest), wide = Math.max(1, Math.floor((w - (1.75 + 1.57 * C30 + 0.35) * scale) / (C30 * scale) - (firsts + rest > 3 && w < 480 ? 0.5 : 0)) + 1), rows = Math.ceil(all / wide);
    // As many places on the table as there are things, in the middle of it.
    const places = Math.min(12, wells), side = places <= 4 ? Math.max(1, places) : places <= 6 ? 3 : 4, left = (4 - side) * 0.265, back = (3 - Math.ceil(places / side)) * 0.2;
    return { scale, x: 1.75 * scale, y: h / 2 - (0.42 + (rows - 1) * 0.4) * scale, actors: [
      { key: "table", what: "table", x: -1.35, y: -0.7, z: low, size: [2.3, 1.35, 0.62], color: CLOTH },
      ...Array.from({ length: Math.min(12, wells) }, (_, i): Actor => ({ key: `m${i}`, what: "table", x: -1.22 + left + (i % side) * 0.53, y: -0.63 + back + Math.floor(i / side) * 0.4, size: [0.34, 0.3, 0.012], color: MAT })),
      ...Array.from({ length: Math.min(12, stock) }, (_, i): Actor => ({ key: `t${i}`, what: look.shape, x: -1.05 + left + (i % side) * 0.53, y: -0.48 + back + Math.floor(i / side) * 0.4, size: 0.95, color: COLOR(look.color) })),
      ...Array.from({ length: all }, (_, i): Actor => { const k = i % wide, row = Math.floor(i / wide); return { ...who(i), x: 1.45 + (k + (row % 2) / 2) * 0.8 + row * 0.85, y: -0.12 - (k + (row % 2) / 2) * 0.2 + row * 0.85, z: low }; }),
    ] };
  };
}
/** What is on the table, up to 24 of them drawn. The table is made for `of`, and stays as they go. */
export function tray(n: number, look: Look, of = n): Lay {
  return (w, h) => {
    const all = Math.min(24, Math.max(4, n, of)), shown = Math.min(24, n), cols = Math.max(2, Math.round(Math.sqrt(all * 1.4))), rows = Math.max(2, Math.ceil(all / cols)), step = 0.56;
    const [W, D] = [cols * step + 0.2, rows * step + 0.2], scale = Math.min(w / ((W + D) * C30 + 0.2), h / ((W + D) * 0.5 + 0.9), 96);
    // What is left stays around the middle of the table.
    const places = Array.from({ length: cols * rows }, (_, i) => [i % cols, Math.floor(i / cols)] as const).map((p, i) => ({ p, i, far: Math.hypot(p[0] - (cols - 1) / 2, p[1] - (rows - 1) / 2) })).sort((a, b) => a.far - b.far || a.i - b.i), slots = places.slice(0, shown);
    return { scale, x: w / 2 - ((W - D) * C30 * scale) / 2, y: (h - ((W + D) * 0.5 + 0.5) * scale) / 2 + 0.12 * scale, actors: [
      { key: "table", what: "table", x: 0, y: 0, z: -0.5, size: [W, D, 0.5], color: CLOTH },
      ...places.map(({ p, i }): Actor => ({ key: `m${i}`, what: "table", x: 0.2 + p[0] * step, y: 0.2 + p[1] * step, size: [0.36, 0.36, 0.012], color: MAT })),
      ...slots.map(({ p, i }): Actor => ({ key: `t${i}`, what: look.shape, x: 0.38 + p[0] * step, y: 0.38 + p[1] * step, color: COLOR(look.color) })),
    ] };
  };
}
/** One person, big. */
export const alone = (color: string, holds: Look | null): Lay => (w, h) => { const scale = Math.min(h / 1.9, w / 1.1); return { scale, x: w / 2 - 0.1 * scale, y: h - 0.4 * scale, actors: [{ key: "me", what: "person", x: 0, y: 0, color, ...(holds ? { holds } : {}) }] }; };
/** One thing, big. */
export const single = (look: Look, size = 0.62, foot = 0.8): Lay => (w, h) => ({ scale: Math.min(w, h) / size, x: w / 2, y: h * foot, actors: [{ key: `s${look.shape}`, what: look.shape, x: 0, y: 0, color: COLOR(look.color) }] });
