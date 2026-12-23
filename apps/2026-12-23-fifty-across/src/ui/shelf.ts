// The shelf: a window that lists the puzzles, the way a 1990s file window lists files.

import type { Listing } from "../chain/fifty.ts";
import { answersOf } from "../domain/puzzle.ts";
import { filled, isDone } from "../domain/play.ts";
import { boardFor } from "../state/library.ts";
import type { Shop } from "../state/shop.ts";
import { data, h, put, type Kid } from "./dom.ts";
import { frame } from "./frame.ts";
import { art, thumb } from "./pixels.ts";
import type { Sky } from "./sky.ts";
import type { Screen } from "./solve.ts";
import { money } from "../words.ts";

export function shelfScreen(shop: Shop, sky: Sky, go: (to: string) => void): Screen {
  const list = h("ul.shelf");
  const f = frame({ name: "shelf", label: "Puzzles", level: 1 }, ["Puzzles"], list);
  const tools = h("div.tools", {},
    h("button", { "data-go": "put-up", onclick: () => go("put-up") }, art("file"), "Put up a puzzle"),
    h("button", { "data-go": "desk", onclick: () => go("desk") }, art("coin"), "Your puzzles"));
  const el = h("div.shelf-screen", {}, f.el, tools);
  let drawn = "";

  const state = (l: Listing): Kid[] => {
    const s = shop.state.get(), book = s.books[l.id], b = book && boardFor(book), m = s.marks[l.id];
    if (book?.file === "gone") return ["File ran out"];
    if (s.signed.includes(l.id)) return ["Signed"];
    if (b && m && isDone(b, m)) return ["Finished"];
    if (s.made.includes(l.id)) return ["Yours"];
    if (s.opened.includes(l.id) || book?.whole) return ["Opened"];
    if (b && m && filled(m) > 0) return ["Begun"];
    return [data(money(l.price))];
  };
  const row = (l: Listing) => {
    const s = shop.state.get(), book = s.books[l.id], b = book && boardFor(book), m = s.marks[l.id];
    const size = b ? `${b.width} by ${b.shape.length / b.width}, ${answersOf(book.front!.shape).length} answers` : "";
    return h("li", {}, h("button", { "data-open": l.id, onclick: () => go(`p=${l.id}`) },
      h("span.pic", {}, b ? thumb(b.shape, b.width, b.open, m?.letters ?? [], 3) : art("file", 4)),
      h("span.what", {}, data(l.title, "b"), h("span", {}, "by ", data(l.by)), size && h("small", { "data-content": true }, size)),
      h("span.how", {}, ...state(l))));
  };
  function draw() {
    const s = shop.state.get(), on = s.list.filter((l) => !l.shelved || s.opened.includes(l.id) || s.made.includes(l.id));
    const key = JSON.stringify([s.net, s.opened, s.signed, on.map((l) => [l.id, l.price.toString(), l.shelved, s.books[l.id]?.file, !!s.books[l.id]?.whole, s.marks[l.id]?.letters.join("")])]);
    if (key === drawn) return;
    drawn = key;
    if (on.length === 0) {
      put(list, h("li.none", {}, h("p", {}, s.net === "looking" ? "Fetching the puzzles." : s.net === "offline" ? "The network isn’t answering." : "One crossword at a time. The top half is free, and the rest is paid straight to whoever made it."),
        s.net === "ready" && h("p", {}, "None are up yet. Yours would be the first."),
        s.net === "offline" && h("button.go", { "data-does": "again", onclick: () => void shop.look() }, "Try again")));
    } else put(list, s.net === "offline" && h("li.none", {}, h("p", {}, "No network. These are on your phone."), h("button", { "data-does": "again", onclick: () => void shop.look() }, "Try again")), ...on.map(row));
    for (const l of on.slice(0, 12)) if (!s.books[l.id]) void shop.bring(l.id);
  }
  const stop = shop.state.subscribe(draw);
  draw();
  sky.set(0.5, { x: innerWidth * 0.8, y: innerHeight * 0.74 });
  return { el, stop };
}
