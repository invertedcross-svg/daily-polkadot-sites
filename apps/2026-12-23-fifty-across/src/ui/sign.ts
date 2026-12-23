// Putting a name on a finished puzzle, and the list of everybody who did.

import { MAX_NAME, type Listing } from "../chain/fifty.ts";
import type { Shop } from "../state/shop.ts";
import { underway } from "../state/tx.ts";
import { data, h, put, type Kid } from "./dom.ts";
import { dialog, frame } from "./frame.ts";
import { scrollToRow } from "./grid.ts";
import { art } from "./pixels.ts";
import { count, lasted, why } from "../words.ts";

const fits = (s: string) => s.length > 0 && new TextEncoder().encode(s).length <= MAX_NAME;

/** The window a finished puzzle opens: the time it took, and a line for a name. */
export function signForm(shop: Shop, l: Listing, title: Kid[]): HTMLElement {
  const name = h("input", { id: "name", autocomplete: "nickname", maxlength: MAX_NAME, spellcheck: "false", "data-content": true });
  const go = h("button.go", { type: "submit", "data-does": "put-name" }, "Sign it");
  const say = h("div.say", { role: "status" });
  const shown = shop.state.get().marks[l.id]?.shown.length ?? 0;
  const el = frame({ name: "sign", label: "Sign it" }, ["Sign it"],
    h("h2.big", { role: "status" }, ...title),
    h("form", { onsubmit: (e: Event) => { e.preventDefault(); if (fits(name.value.trim())) void shop.sign(l.id, name.value.trim()); } },
      h("label", { for: "name" }, "Your name, for anyone to read"), name,
      shown > 0 && h("p", {}, `The list also says ${count(shown, "letter was", "letters were")} shown to you.`),
      say, h("div.buttons", {}, go))).el;
  // The page takes this window away once the name is on the list.
  const stop = shop.tx.state.subscribe(() => { if (el.isConnected) show(); else stop(); });

  function show() {
    const s = shop.tx.state.get(), busy = underway(s) || s.phase === "checking" || s.phase === "review";
    go.disabled = busy || !fits(name.value.trim());
    put(say, s.phase === "failed" ? h("p.bad", {}, art("warn"), h("span", {}, h("b", {}, "Not signed."), " ", why(s.failure)))
      : s.phase === "permission" || s.phase === "approval" ? h("p", {}, "Approve it in the Polkadot app.") : s.phase === "sending" ? h("p", {}, "On its way.") : null);
    if (s.phase === "failed") go.textContent = "Try again";
  }
  name.addEventListener("input", show);
  show();
  void shop.username().then((n) => { if (n && !name.value) { name.value = n; show(); } }, () => undefined);
  return el;
}

export function finishersDialog(shop: Shop, l: Listing, gone: () => void): void {
  const n = namesList(shop, l);
  dialog("names", ["Who finished"], `Who finished ${l.title}`, () => { n.stop(); gone(); }, n.el);
  n.show();
}
/** The same list in a window of its own, for a wide screen. */
export function namesWindow(shop: Shop, l: Listing): HTMLElement {
  const n = namesList(shop, l), el = frame({ name: "names-beside", label: `Who finished ${l.title}` }, ["Who finished"], n.el).el;
  requestAnimationFrame(n.show);
  return el;
}

function namesList(shop: Shop, l: Listing): { el: HTMLElement; show(): void; stop(): void } {
  const list = h("ol.names", { tabindex: 0, "aria-label": "Everybody who finished" });
  let seen = false;
  const stop = shop.state.subscribe(() => { if (list.isConnected) { seen = true; show(); } else if (seen) stop(); });
  let drawn: unknown = null;
  function show() {
    const s = shop.state.get(), all = s.finishers[l.id];
    if (all === drawn && drawn) return;
    drawn = all;
    if (!all) { put(list, h("li", {}, "Fetching the list.")); return; }
    if (all.length === 0) { put(list, h("li", {}, "Nobody yet.")); return; }
    put(list, ...all.map((f, i) => h(f.who === s.me ? "li.me" : "li", {}, h("i", { "data-content": true }, i + 1), h("b", { "data-content": true }, f.name), h("small", {}, f.shown > 0 && `${count(f.shown, "letter")} shown`), h("span", { "data-content": true }, lasted(f.finished - f.opened)))));
    const me = list.querySelector<HTMLElement>(".me");
    if (me) scrollToRow(list, me);
  }
  void shop.names(l.id);
  return { el: list, show, stop };
}
