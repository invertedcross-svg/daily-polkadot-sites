// The sign at the stall. It always leads to this grower's newest sale, so one print lasts all season.

import { encode } from "uqr";
import type { Sale } from "../domain/sale.ts";
import { stallLink } from "../site.ts";
import { fill, h } from "./h.ts";

export function signScreen(s: Sale, sample: boolean, back: () => void): HTMLElement {
  const link = stallLink(s.grower);
  const { size, data } = encode(link, { ecc: "M", border: 0 });
  let path = "";
  data.forEach((row, y) => row.forEach((on, x) => { if (on) path += `M${x} ${y}h1v1h-1z`; }));
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", `0 0 ${size} ${size}`);
  svg.setAttribute("role", "img");
  svg.setAttribute("aria-label", `A code that opens ${s.stall}`);
  const p = document.createElementNS("http://www.w3.org/2000/svg", "path");
  p.setAttribute("d", path);
  svg.append(p);
  const copy = h("button", { class: "slab coral", type: "button", "data-key": "copy" }, "Copy the link");
  copy.addEventListener("click", () => {
    navigator.clipboard?.writeText(link).then(() => { fill(copy, "Copied"); }, () => { fill(copy, "Press and hold to copy"); shown.hidden = false; });
  });
  const shown = h("p", { class: "line link", data: true, hidden: true }, link);
  return h("main", { class: "sign" },
    h("header", { class: "top" }, h("div", { class: "who" }, h("h1", { data: true }, s.stall), sample ? h("span", { class: "tag" }, "Sample stall") : null), h("button", { class: "quiet", type: "button", "data-key": "back", onclick: back }, "Back")),
    h("p", { class: "count" }, "Scan for the price now"), h("div", { class: "code" }, svg),
    h("div", { class: "under" }, copy, shown, h("p", { class: "line" }, "It always opens your newest sale.")));
}
