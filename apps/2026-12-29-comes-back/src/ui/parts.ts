// The pieces the screens are made of: the sentence, the tide lines, and the way to pick a sum.

import { NOBODY } from "../domain/deposit.ts";
import type { Offer } from "../domain/link.ts";
import { money } from "../domain/say.ts";
import { inline } from "../domain/when.ts";
import type { World } from "../state/world.ts";
import { el, said } from "./el.ts";
import type { Sheet } from "./sheet.ts";
import { tideLine } from "./tide.ts";

export type Place =
  | { at: "write" } | { at: "send" } | { at: "loans" } | { at: "join"; hash: string } | { at: "invite"; hash: string }
  | { at: "loan"; id: number } | { at: "claim"; id: number } | { at: "yes"; hash: string };
export interface Ctx {
  w: World;
  sheet: Sheet;
  go(p: Place): void;
  /** Draws the current screen again. */
  draw(): void;
  /** Opens a link to somewhere as one of the sample's people would. Null outside the sample. */
  as: ((who: "dan" | "priya" | "sam", p: Place) => void) | null;
  /** False in a plain browser with a real link: there is no account there. */
  inApp: boolean;
  linkTo(hash: string): string;
  remind(text: string, at: number, id: number): Promise<boolean>;
}
type Kid = Parameters<typeof el>[2];
export interface Shown {
  sea: Kid[];
  sand: Kid[];
  /** What stands under the name at the top: the sample's other deals. */
  top?: Kid;
  /** How far the water is on its way to the day, 0 to 1. */
  gone?: number;
  /** The money is home and the water covers everything. */
  over?: boolean;
}

export const go = (text: Kid, tap: (() => void) | null): HTMLButtonElement => el("button", { type: "button", class: "go", "data-key": "go", disabled: tap === null, onclick: tap ?? undefined }, el("span", {}, text));
export const quiet = (text: Kid, tap: () => void, key = "quiet"): HTMLButtonElement => el("button", { type: "button", class: "quiet", "data-key": key, onclick: tap }, text);

/** A mark on the sand: when, and what becomes of the money then. */
export function mark(when: string, what: Kid, strong = false): HTMLElement {
  const [flat, weight] = strong ? [0.35, 4] : [0.8, 1.5];
  // The first thin line keeps the shore's own curve, so the water never touches it by chance.
  const turn = strong ? when.length : 0;
  return el("li", { class: strong ? "mark strong" : "mark" }, tideLine(flat, weight, false, turn), tideLine(flat, weight, true, turn), el("b", {}, said(tied(when))), el("span", {}, what));
}
export const marks = (...kids: Kid[]): HTMLElement => el("ul", { class: "marks" }, ...kids);

/** A word in the sentence that can be changed. */
export interface Live { key: string; text: string; label: string; empty?: boolean }
/** A list of bits stays on one line. */
export type Bit = string | Live | { data: string } | Bit[];
const long = (b: Bit): number => (typeof b === "string" ? b.length : Array.isArray(b) ? b.reduce((n, x) => n + long(x), 0) : "data" in b ? b.data.length : b.text.length);
/** The sentence. Live words are buttons, and what people typed is told apart from the product's words. */
export const sentence = (bits: readonly Bit[], open: string | null, tap: (key: string) => void): HTMLElement =>
  el("p", { class: "say" }, words(bits, open, tap));
function words(bits: readonly Bit[], open: string | null, tap: (key: string) => void): Kid[] {
  return bits.map((b, i): Kid => {
    if (typeof b === "string") return typeof bits[i - 1] === "object" ? b.replace(/^[.,]/, "") : b;
    // A comma or a full stop stays on the line of the word it follows.
    const next = bits[i + 1], stop = typeof next === "string" ? /^[.,]/.exec(next)?.[0] : undefined;
    const word = Array.isArray(b) ? el("span", { class: long(b) < 17 ? "tied" : "" }, words(b, open, tap)) : "data" in b ? said(b.data) : el("button", { type: "button", class: b.empty ? "live blank" : "live", "data-content": true, "data-key": `live-${b.key}`, "aria-label": `${b.label}: ${b.text}. Change it`, "aria-expanded": open === b.key ? "true" : "false", onclick: () => tap(b.key) }, b.text);
    return stop ? el("span", { class: "tied" }, word, stop) : word;
  });
}

/** A day and its hour on one line. */
export const tied = (t: string): string => t.replace(", ", ",\u00a0");
const sum = (o: { amount: bigint }) => money(o.amount);
/** The deal as the borrower reads it. */
export const forBorrower = (o: Offer, now: number): Bit[] => [
  { data: o.from }, " lends you ", { data: o.thing }, ", and your ", { data: sum(o) }, " deposit comes back ", { data: tied(inline(o.backAt, now)) },
  ". Damage is paid if ", ...(o.decider === NOBODY ? ["you agree."] : ["you agree or ", [{ data: o.judge }, " decides."]]),
];

/** Picks a sum from nothing to `most`: a few that are likely, and any other by typing it. */
export function sums(o: { most: bigint; also?: bigint; now: bigint | null; label: string; tap(v: bigint): void; typed(text: string): void; text: string }): HTMLElement {
  const steps = [...new Set([...(o.also ? [o.also] : []), ...[0n, o.most / 4n, o.most / 2n, (o.most * 3n) / 4n, o.most].map((v) => (v / 1_000_000n) * 1_000_000n || (v === 0n ? 0n : v))])].sort((a, b) => (a < b ? -1 : 1));
  return el("div", { class: "edit" },
    el("label", { for: "sum" }, o.label),
    el("input", { id: "sum", "data-key": "sum", inputmode: "decimal", autocomplete: "off", maxlength: 12, placeholder: "$", value: o.text, oninput: (e) => o.typed((e.target as HTMLInputElement).value) }),
    el("div", { class: "chips even sums", role: "group", "aria-label": o.label }, steps.map((v) => el("button", { type: "button", class: "chip", "data-content": true, "data-key": `sum-${v}`, "aria-pressed": o.now === v ? "true" : "false", onclick: () => o.tap(v) }, money(v)))));
}
export async function copy(text: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* a frame may refuse it */ }
  const box = el("textarea", { value: text, readonly: true, class: "hide" });
  document.body.append(box);
  box.select();
  const ok = document.execCommand("copy");
  box.remove();
  return ok;
}
