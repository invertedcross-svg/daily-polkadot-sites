// The quiet pages: how it works, and the sign for the piano.

import { encode } from "uqr";
import type { Tonight } from "../chain/requests.ts";
import { playerLink } from "../site.ts";
import { fill, h, paint, s } from "./h.ts";
import { link, ribbon, scrolls } from "./board.ts";

const head = (title: string, back: () => void) => h("header", null, paint("h1", title), link("back", "Back", back));

export const howPage = (back: () => void): HTMLElement => h("main", { class: "page how" }, head("How it works", back), h("div", { class: "text" },
  h("p", null, "Put a dollar or more on a song. More money moves it up the line."),
  h("p", null, "Nobody holds the money while it waits, not the player and not us. You can take it off again until your song starts."),
  h("p", null, "When it starts, the player is paid 10 minutes later. If it wasn’t that song, say so in that time. When most of the money agrees, all of it goes back."),
  h("p", null, "Not played by closing time? You get it all back."),
  h("p", null, "In the chat, type a song and a price, like “At Last 3”."),
  h("p", null, "This is a test. The money isn’t real.")));

export function signPage(n: Tonight, back: () => void): HTMLElement {
  const to = playerLink(n.player);
  const { size, data } = encode(to, { ecc: "M", border: 0 });
  let d = "";
  data.forEach((row, y) => row.forEach((on, x) => { if (on) d += `M${x} ${y}h1v1h-1z`; }));
  const code = s("svg", { class: "code", viewBox: `0 0 ${size} ${size}`, role: "img", "aria-label": `A code that opens ${n.name}’s line`, "shape-rendering": "crispEdges" }, `<path d="${d}"/>`);
  const shown = h("p", { class: "address", data: true, hidden: true }, to);
  const copy = h("button", { class: "go", type: "button", "data-key": "copy" }, "Copy the link");
  copy.addEventListener("click", () => { navigator.clipboard?.writeText(to).then(() => fill(copy, "Copied"), () => { shown.hidden = false; }) ?? (shown.hidden = false); });
  return h("main", { class: "page sign" }, h("div", { class: "head" }, paint("h1", "Any requests?"), scrolls(), ribbon("Scan to pick a song for", n.name)),
    h("div", { class: "enamel" }, code), h("div", { class: "under" }, h("p", null, "It works every night you play."), copy, shown, link("back", "Back", back)));
}
