// What the screens share: where a person is, what a screen can ask for, and the small pieces.

import type { App } from "../state/app.ts";
import type { World } from "../state/world.ts";
import type { Lot } from "../domain/lot.ts";
import type { Poster } from "../domain/poster.ts";
import { el } from "./el.ts";
import type { Sheet } from "./sheet.ts";

export type Place = { at: "lot"; id: number } | { at: "stall"; who: string } | { at: "home" } | { at: "new" };
export interface Ctx {
  w: World;
  sheet: Sheet;
  sample: boolean;
  app: App;
  go(p: Place): void;
  draw(): void;
  /** The address of a thing, or of everything a seller has up, to send to people. */
  linkTo(what: number | string): string;
  /** A reminder on this phone when a thing opens. */
  remind(text: string, at: number, id: number): Promise<void>;
  /** The form, filled in with a thing that is up for sale again. */
  again(l: Lot, p: Poster | null): void;
  /** Moves the sample's clock. */
  skip: ((to: number) => void) | null;
}
export const arrow = (): SVGElement => {
  const s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  s.setAttribute("viewBox", "0 0 24 20");
  s.setAttribute("aria-hidden", "true");
  s.innerHTML = '<path d="M0 10h22M13 1l9 9-9 9" fill="none" stroke="currentColor" stroke-width="3"/>';
  return s;
};
export const go = (text: string, key: string, tap: (() => void) | null): HTMLButtonElement => el("button", { type: "button", class: "go", "data-key": key, disabled: tap === null, onclick: tap ?? undefined }, el("span", {}, text), arrow());
export const quiet = (text: string, key: string, tap: () => void): HTMLButtonElement => el("button", { type: "button", class: "quiet", "data-key": key, onclick: tap }, text);
/** Shares an address the phone's own way, or copies it. True when it was copied. */
export async function share(url: string, title: string): Promise<boolean> {
  if (navigator.share && matchMedia("(pointer: coarse)").matches) { try { await navigator.share({ url, title }); return false; } catch (e) { if ((e as Error).name === "AbortError") return false; } }
  try { await navigator.clipboard.writeText(url); return true; } catch { return false; }
}
