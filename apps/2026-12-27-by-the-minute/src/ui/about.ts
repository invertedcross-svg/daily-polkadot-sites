// The second question: what callers see. Beside the fields is their side of it, as it will open for them.

import { fits } from "../domain/meter.ts";
import { price } from "../domain/words.ts";
import { fill, h } from "./h.ts";
import { field, go, Screen, stepper, type Shell } from "./parts.ts";
import type { Draft } from "./price.ts";

export function aboutScreen(d: Draft, o: Shell & { hint: { name: string; about: string }; button: string; price(): void; next(): void }): Screen {
  const screen = new Screen(o);
  const name = field({ id: "name", label: "Your name, or your business", hint: o.hint.name, value: d.name, max: 40, on: (v) => { d.name = v; show(); } });
  const about = field({ id: "about", label: "What they get", hint: o.hint.about, value: d.about, max: 70, on: (v) => { d.about = v; show(); } });
  const card = h("section", { class: "card", "aria-label": "What they open" });
  const how = h("div", { class: "keys", role: "group", "aria-label": "How you meet" });
  const pick = (walkIn: boolean, key: string, big: string, small: string) => h("button", { class: "key", type: "button", "data-key": key, "aria-pressed": String(d.walkIn === walkIn), onclick: () => { if (d.walkIn !== walkIn) { d.walkIn = walkIn; d.every = walkIn ? 30 : 10; } show(); } }, h("b", null, big), h("span", null, small));

  function show(): void {
    fill(how, pick(false, "call", "By phone", "you call them"), pick(true, "walk", "In person", "they walk in"));
    fill(card,
      h("p", { class: "tag" }, "That’s your page, as they open it."),
      h("h2", { data: true }, d.name || o.hint.name),
      h("p", { data: true }, d.about || o.hint.about),
      h("p", { class: "cost", data: true }, price(d)),
      h("p", { class: "fake" }, "What’s the most you’ll spend?"));
    screen.draw({
      title: "What should they see?",
      known: h("button", { class: "word", type: "button", "data-key": "price", onclick: o.price }, price(d)),
      answers: [name, about, how], lines: card,
      act: go(null, "go", o.button, o.next, { off: !fits(d.name, 1, 40) || !fits(d.about, 0, 80) }),
      rest: h("div", { class: "row" }, stepper({ key: "every", before: d.walkIn ? "Ask “still there?” every" : "Ask “still talking?” every", value: `${d.every} min`, less: () => { d.every -= 5; show(); }, more: () => { d.every += 5; show(); }, min: d.every <= 5, max: d.every >= 120 })),
    });
  }
  show();
  return screen;
}
