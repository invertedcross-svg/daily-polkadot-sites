// What shows in place of a puzzle that is not here: on its way, run out, or a link that leads nowhere.

import type { Shop } from "../state/shop.ts";
import { data, h, put, type Kid } from "./dom.ts";
import { frame } from "./frame.ts";
import { art, type Art } from "./pixels.ts";
import type { Sky } from "./sky.ts";
import type { Screen } from "./solve.ts";
import { first } from "../words.ts";

/** `arrived` runs once the puzzle can be played. */
export function messageScreen(shop: Shop, id: number, sky: Sky, go: (to: string) => void, arrived: () => void): Screen {
  const f = frame({ name: "message", label: "Puzzle", close: { label: "Back to the puzzles", run: () => go("shelf") }, level: 1 }, ["Puzzle"]);
  const el = h("div.alone", { role: "status" }, f.el);
  let drawn = "";
  const say = (key: string, title: Kid[], picture: Art, lead: string, words: Kid[], ...buttons: Kid[]) => {
    if (drawn === key) return;
    drawn = key;
    put(f.title, ...title);
    put(f.body, h("div.say", {}, h("p", {}, art(picture, 3), h("span", {}, h("b", {}, lead), " ", ...words))), h("div.buttons", {}, ...buttons));
  };
  const shelf = () => h("button.go", { "data-go": "shelf", onclick: () => go("shelf") }, "See the puzzles");
  const again = () => h("button.go", { "data-does": "again", onclick: () => { drawn = ""; void shop.bring(id, true).then(draw); } }, "Try again");
  function draw() {
    const s = shop.state.get(), l = shop.listing(id), book = s.books[id];
    if (book?.file === "here") { arrived(); return; }
    if (id === 0 || s.missing.includes(id)) say("missing", ["No such puzzle"], "warn", "This link leads nowhere.", ["It may be cut short."], shelf());
    else if (l && book?.file === "gone") say("gone", [data(l.title)], "warn", "This puzzle has expired.", [data(first(l.by)), " can put it back, and so can anyone who opened it."], shelf());
    else if (l && book?.file === "odd") say("odd", [data(l.title)], "warn", "This isn’t the file its maker listed.", ["So it stays shut."], shelf());
    else if (book?.file === "unreachable" || (!l && s.net === "offline")) say("offline", [l ? data(l.title) : "Puzzle"], "warn", "The network isn’t answering.", [], again(), h("button", { "data-go": "shelf", onclick: () => go("shelf") }, "Saved puzzles"));
    else say("looking", [l ? data(l.title) : "Puzzle"], "file", "Fetching the puzzle.", []);
  }
  const stop = shop.state.subscribe(draw);
  queueMicrotask(draw);
  sky.set(0.35, { x: innerWidth * 0.8, y: innerHeight * 0.72 });
  return { el, stop };
}
