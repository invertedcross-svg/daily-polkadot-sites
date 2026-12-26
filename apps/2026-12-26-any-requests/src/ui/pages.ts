// The quiet pages: how it works, and the sign for the piano.

import { encode } from "uqr";
import type { Tonight } from "../chain/requests.ts";
import { playerLink } from "../site.ts";
import { fill, h, paint, s } from "./h.ts";
import { link, ribbon, scrolls } from "./board.ts";

const head = (title: string, back: () => void) => h("header", null, paint("h1", title), link("back", "Back", back));

export const howPage = (back: () => void): HTMLElement => h("main", { class: "page how" }, head("How it works", back), h("div", { class: "text" },
  h("p", null, "Put money on a song and it moves up the line. Take it off again until the song starts."),
  h("p", null, "Nobody can touch it while it waits. If the song isn’t played by closing time, all of it goes back."),
  h("p", null, "The player is paid 10 minutes after starting a song. If guests with more than half its money say it wasn’t that song, it all goes back."),
  h("p", null, "You can type it in the chat too: “At Last 3”. This is a test. The money isn’t real.")));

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
    h("div", { class: "enamel" }, code), h("div", { class: "under" }, h("p", null, "It works every night you play."), copy, shown), link("back", "Back", back));
}
