// The first question: a price. The lines under it are what the other side pays, minute by minute.

import { parseCash, UNIT } from "../domain/cash.ts";
import { lasts } from "../domain/meter.ts";
import { money } from "../domain/words.ts";
import { fill, h } from "./h.ts";
import { Instrument } from "./instrument.ts";
import { go, Screen, type Shell } from "./parts.ts";

/** What a seller has decided so far. */
export interface Draft { rate: bigint; free: number; every: number; walkIn: boolean; name: string; about: string; /** The typed price, when it is none of the picks. */ other: string | null }

const CENT = UNIT / 100n;
/** Three ordinary prices, so nobody starts from nothing. `puts` is a usual limit at that price. */
export const PICKS = [
  { rate: 40n * CENT, what: "room", puts: 24n * UNIT, free: 0, every: 30, walkIn: true },
  { rate: UNIT, what: "tutor", puts: 15n * UNIT, free: 2, every: 10, walkIn: false },
  { rate: 3n * UNIT, what: "adviser", puts: 30n * UNIT, free: 0, every: 10, walkIn: false },
] as const;
/** A round sum that lasts about a quarter of an hour. */
export const usual = (rate: bigint): bigint => {
  const quarter = rate * 15n, step = quarter >= 10n * UNIT ? 5n * UNIT : UNIT;
  return PICKS.find((p) => p.rate === rate)?.puts ?? ((quarter + step / 2n) / step || 1n) * step;
};
export const draftOf = (i = 1): Draft => { const { rate, free, every, walkIn } = PICKS[i]!; return { rate, free, every, walkIn, name: "", about: "", other: null }; };

/** The numbers a price starts from: a round limit, and a minute about two thirds of the way. */
export const opening = (d: Pick<Draft, "rate" | "free">): { limit: bigint; minute: number } => { const limit = usual(d.rate); return { limit, minute: Math.round(lasts({ ...d, limit }) * 0.65) }; };

export function priceScreen(d: Draft, o: Shell & { button: string; pick(i: number): void; next(): void }): Screen {
  const screen = new Screen(o);
  let { limit, minute } = opening(d);
  const step = (by: number) => () => { d.free += by; minute = opening(d).minute; show(); };
  // The same two buttons all along, so a keyboard keeps its place.
  const less = h("button", { class: "step", type: "button", "data-key": "free-less", "aria-label": "One free minute less", onclick: step(-1) }, "−");
  const more = h("button", { class: "step", type: "button", "data-key": "free-more", "aria-label": "One free minute more", onclick: step(1) }, "+");
  const count = h("output", null);
  const free = h("div", { class: "inside", role: "group", "aria-label": "Free minutes at the start" }, h("span", null, "Free minutes"), h("div", null, less, count, more));
  const lines = new Instrument((n) => { minute = n; show(); }, free);
  const set = (rate: bigint) => { d.rate = rate; ({ limit, minute } = opening(d)); };

  const other = h("input", { id: "other", inputmode: "decimal", autocomplete: "off", maxlength: 7, "data-key": "price", "aria-label": "Your price per minute", value: d.other ?? "", oninput: () => {
    d.other = other.value;
    const v = parseCash(other.value);
    if (v !== null && v > 0n && v <= 1000n * UNIT) set(v);
    show();
  } });
  const typed = h("label", { class: "typed", for: "other" }, h("span", null, "$"), other, h("span", { class: "per" }, "a minute"));
  const keys = h("div", { class: "keys tiles", role: "group", "aria-label": "Price per minute" });

  function show(): void {
    const v = d.other === null ? d.rate : parseCash(d.other);
    fill(keys, PICKS.map((p, i) => h("button", { class: "key", type: "button", "data-key": `p${i}`, "aria-pressed": String(d.other === null && d.rate === p.rate), onclick: () => { Object.assign(d, { other: null, free: p.free, every: p.every, walkIn: p.walkIn }); set(p.rate); o.pick(i); show(); } },
      h("b", null, money(p.rate)), h("span", { data: true }, p.what))),
      h("button", { class: "key", type: "button", "data-key": "other", "aria-pressed": String(d.other !== null), onclick: () => { if (d.other === null) { d.other = other.value = "1.50"; set(150n * CENT); } show(); other.focus(); other.select(); } }, h("b", null, "Other")));
    typed.hidden = d.other === null;
    less.disabled = d.free === 0;
    more.disabled = d.free === 15;
    fill(count, d.free);
    lines.set({ rate: d.rate, free: d.free, limit, minute, from: `They put in ${money(limit)}`, to: "You earn", dark: "yours", white: "goes back", note: "Either side can stop" });
    screen.draw({
      title: "What’s your price per minute?", answers: [keys, typed], lines,
      act: go(null, "go", o.button, o.next, { off: v === null || v === 0n || v > 1000n * UNIT }),
    });
  }
  show();
  return screen;
}
