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
    h("button.up", { "data-go": "put-up", onclick: () => go("put-up") }, art("file"), "Put up a puzzle"),
    h("button", { "data-go": "desk", onclick: () => go("desk") }, art("coin", 3), "Made by you"));
  const el = h("div.shelf-screen", {}, f.el, tools);
  let drawn = "";

  const state = (l: Listing): Kid[] => {
    const s = shop.state.get(), book = s.books[l.id], b = book && boardFor(book), m = s.marks[l.id];
    if (book?.file === "gone") return ["Expired"];
    if (book?.file === "unreachable") return ["Not saved"];
    if (s.signed.includes(l.id)) return ["Signed"];
    if (b && m && isDone(b, m)) return ["Finished"];
    if (s.made.includes(l.id)) return ["Yours"];
    if (s.opened.includes(l.id) || book?.whole) return ["Opened"];
    if (b && m && filled(m) > 0) return ["Begun"];
    return [data(money(l.price)), h("small", {}, "for the rest")];
  };
  const row = (l: Listing) => {
    const s = shop.state.get(), book = s.books[l.id], b = book && boardFor(book), m = s.marks[l.id];
    const size = b ? `${answersOf(book.front!.shape).length} answers` : "\u00a0";
    return h("li", {}, h("button", { "data-open": l.id, onclick: () => go(`p=${l.id}`) },
      h("span.pic", {}, b ? thumb(b.shape, b.width, b.open, m?.letters ?? [], 3) : thumb(".".repeat(49), 7, 0, [], 3)),
      h("span.what", {}, data(l.title, "b"), h("span", {}, "by ", data(l.by)), h("small", { "data-content": true }, size)),
      h("span.how", {}, ...state(l))));
  };
  function draw() {
    const s = shop.state.get(), on = s.list.filter((l) => !l.shelved || s.opened.includes(l.id) || s.made.includes(l.id));
    const key = JSON.stringify([s.net, s.made, s.opened, s.signed, on.map((l) => [l.id, l.price.toString(), l.shelved, s.books[l.id]?.file, !!s.books[l.id]?.whole, s.marks[l.id]?.letters.join("")])]);
    if (key === drawn) return;
    drawn = key;
    tools.querySelector(".up")?.classList.toggle("go", s.net === "ready" && on.length === 0);
    if (on.length === 0) {
      put(list, h("li.none", {}, s.net === "ready"
        ? [h("p.pitch", {}, "One crossword at a time, its top half free. The rest is paid straight to whoever made it."), h("p", {}, "Yours would be the first.")]
        : h("p", {}, s.net === "looking" ? "Fetching the puzzles." : [art("warn"), h("b", {}, "The network isn’t answering.")]),
        s.net === "offline" && h("button.go", { "data-does": "again", onclick: () => void shop.look() }, "Try again")));
    } else put(list, s.net === "offline" && h("li.none.line", {}, h("p", {}, art("warn"), h("span", {}, h("b", {}, "No network."), " Saved puzzles still open.")), h("button", { "data-does": "again", onclick: () => void shop.look() }, "Try again")), s.net === "ready" && s.opened.length + s.made.length === 0 && h("li.none", {}, h("p", {}, "One crossword at a time, its top half free. The rest is paid straight to whoever made it.")), ...on.map(row));
    for (const l of on.slice(0, 12)) if (!s.books[l.id]) void shop.bring(l.id);
  }
  const stop = shop.state.subscribe(draw);
  draw();
  sky.set(0.5, { x: innerWidth * 0.8, y: innerHeight * 0.74 });
  return { el, stop };
}
