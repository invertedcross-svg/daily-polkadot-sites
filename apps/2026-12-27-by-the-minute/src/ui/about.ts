// The second question: what callers see. Beside the fields is their side of it, as it will open for them.

import { fits } from "../domain/meter.ts";
import { money, price } from "../domain/words.ts";
import { fill, h } from "./h.ts";
import { Instrument } from "./instrument.ts";
import { field, go, Screen, stepper, type Shell } from "./parts.ts";
import { opening, type Draft } from "./price.ts";

export function aboutScreen(d: Draft, o: Shell & { /** In the sample, what somebody could write. */ hint: { name: string; about: string } | null; button: string; price(): void; next(): void }): Screen {
  const screen = new Screen(o);
  const name = field({ id: "name", label: "Your name, or your business", hint: o.hint?.name, value: d.name, max: 40, on: (v) => { d.name = v; show(); } });
  const about = field({ id: "about", label: "What they get", hint: o.hint?.about, value: d.about, max: 70, on: (v) => { d.about = v; show(); } });
  const card = h("section", { class: "card", "aria-label": "What they open" });
  // On a desktop there is room for the rest of what they will see.
  const lines = new Instrument(), pane = h("div", { class: "pane" }, card, lines.el);
  lines.el.classList.add("beside");
  const how = h("div", { class: "keys", role: "group", "aria-label": "How you meet" });
  const pick = (walkIn: boolean, key: string, big: string, small: string) => h("button", { class: "key", type: "button", "data-key": key, "aria-pressed": String(d.walkIn === walkIn), onclick: () => { if (d.walkIn !== walkIn) { d.walkIn = walkIn; d.every = walkIn ? 30 : 10; } show(); } }, h("b", null, big), h("span", null, small));

  const often = h("div", { class: "row" });

  function show(): void {
    fill(how, pick(false, "call", "By phone", "you call them"), pick(true, "walk", "In person", "they walk in"));
    fill(card,
      h("h2", { data: true }, d.name || "Your name"),
      h("p", { data: true }, d.about || "What they get"),
      h("p", { class: "cost", data: true }, price(d)));
    const { limit, minute } = opening(d);
    lines.set({ rate: d.rate, free: d.free, limit, minute, from: `You put in ${money(limit)}`, to: `${d.name || "You"} ${d.name ? "earns" : "earn"}`, dark: "theirs", white: "yours" });
    fill(often, stepper({ key: "every", before: "Check on them every", value: `${d.every} min`, less: () => { d.every -= 5; show(); }, more: () => { d.every += 5; show(); }, min: d.every <= 5, max: d.every >= 120 }));
    screen.draw({
      title: "What should they see?",
      known: h("button", { class: "word", type: "button", "data-key": "price", onclick: o.price }, "Change the price"),
      answers: [name, about, how, often], lines: pane,
      act: go(null, "go", o.button, o.next, { off: !fits(d.name, 1, 40) || !fits(d.about, 0, 80) }),
    });
  }
  show();
  return screen;
}
