// The first question: a price. The lines under it are what the other side pays, minute by minute.

import { parseCash, UNIT } from "../domain/cash.ts";
import { costOf, lasts } from "../domain/meter.ts";
import { money } from "../domain/words.ts";
import { fill, h } from "./h.ts";
import { Instrument } from "./instrument.ts";
import { page, stepper } from "./parts.ts";

/** What a seller has decided so far. */
export interface Draft { rate: bigint; free: number; every: number; walkIn: boolean; name: string; about: string; /** The typed price, when it is none of the picks. */ other: string | null }

const CENT = UNIT / 100n;
/** Three ordinary prices, so nobody starts from nothing. `puts` is a usual limit at that price. */
export const PICKS = [
  { rate: 40n * CENT, what: "room hire", puts: 24n * UNIT, free: 0, every: 30, walkIn: true },
  { rate: UNIT, what: "tutor", puts: 15n * UNIT, free: 2, every: 10, walkIn: false },
  { rate: 3n * UNIT, what: "adviser", puts: 30n * UNIT, free: 0, every: 10, walkIn: false },
] as const;
/** A round sum that lasts about a quarter of an hour. */
export const usual = (rate: bigint): bigint => PICKS.find((p) => p.rate === rate)?.puts ?? rate * 15n;
export const draftOf = (i = 1): Draft => { const { rate, free, every, walkIn } = PICKS[i]!; return { rate, free, every, walkIn, name: "", about: "", other: null }; };

export function priceScreen(d: Draft, o: { sample: boolean; button: string; pick(i: number): void; next(): void; home?: () => void }): { el: HTMLElement } {
  let minute = 11;
  const lines = new Instrument((n) => { minute = n; show(); });
  const keys = h("div", { class: "keys four", role: "group", "aria-label": "Price per minute" });
  const go = h("button", { class: "go", type: "button", "data-key": "go", onclick: () => o.next() });
  const free = h("div", { class: "row" });
  // About two thirds of the way, wherever the price puts that.
  const settle = () => { const t = lasts({ ...d, limit: usual(d.rate) }); minute = Math.min(minute, t); if (minute < d.free + 1 || t > 30) minute = Math.round(t * 0.65); };

  const field = h("input", { id: "other", inputmode: "decimal", autocomplete: "off", maxlength: 7, placeholder: "1.50", "data-key": "price", "aria-label": "Your price per minute", value: d.other ?? "", oninput: () => {
    const v = parseCash(field.value);
    d.other = field.value;
    if (v !== null && v > 0n && v <= 1000n * UNIT) { d.rate = v; settle(); }
    show();
  } });
  const typed = h("label", { class: "typed", for: "other" }, h("span", null, "$"), field, h("span", { class: "per" }, "a minute"));

  function show(): void {
    const limit = usual(d.rate), v = d.other === null ? d.rate : parseCash(d.other);
    fill(keys, PICKS.map((p, i) => h("button", { class: "key", type: "button", "data-key": `p${i}`, "aria-pressed": String(d.other === null && d.rate === p.rate), onclick: () => { d.other = null; Object.assign(d, { rate: p.rate, free: p.free, every: p.every, walkIn: p.walkIn }); minute = i === 0 ? 39 : i === 1 ? 11 : 6; o.pick(i); show(); } },
      h("b", null, money(p.rate)), h("span", { data: true }, p.what))),
      h("button", { class: "key", type: "button", "data-key": "other", "aria-pressed": String(d.other !== null), onclick: () => { d.other ??= ""; show(); field.focus(); } }, h("b", null, "Other"), h("span", { "aria-hidden": "true" }, "…")));
    typed.hidden = d.other === null;
    lines.set({ rate: d.rate, free: d.free, limit, minute, from: `They put in ${money(limit)}`, to: "You get", dark: "yours", white: "goes back" });
    fill(go, o.button.replace("%", money(d.rate)));
    go.disabled = !v;
    fill(free, stepper({ key: "free", before: "First", value: `${d.free} min`, after: "free", less: () => { d.free = Math.max(0, d.free - 1); show(); }, more: () => { d.free = Math.min(15, d.free + 1); if (costOf({ ...d, limit }, minute) === 0n) minute = d.free + 9; show(); }, min: d.free === 0, max: d.free === 15 }));
  }
  show();
  return { el: page({ sample: o.sample, home: o.home, title: "What’s your price per minute?", answers: [keys, typed], lines, go, rest: [free, h("p", { class: "row" }, "Either one stops it")] }) };
}
