// The maker's own puzzles: who opened them, what came in, and putting a file back when it runs out.

import type { Listing } from "../chain/fifty.ts";
import { boardFor } from "../state/library.ts";
import type { Shop } from "../state/shop.ts";
import { itemLink } from "../site.ts";
import { data, h, put, type Kid } from "./dom.ts";
import { dialog, frame } from "./frame.ts";
import { art, thumb } from "./pixels.ts";
import type { Sky } from "./sky.ts";
import type { Screen } from "./solve.ts";
import { count, first, money, why } from "../words.ts";

export function deskScreen(shop: Shop, sky: Sky, go: (to: string) => void): Screen {
  const el = h("div.desk");
  /** Whether each file can still be fetched: null while nobody knows. */
  const there = new Map<number, boolean | null>();
  const busy = new Set<number>(), said = new Map<number, string>();
  let drawn = "";

  const card = (l: Listing, mine: boolean) => {
    const s = shop.state.get(), book = s.books[l.id], b = book && boardFor(book), helper = book?.front?.helper, gone = there.get(l.id) === false;
    const f = frame({ name: `desk-${l.id}`, label: l.title }, [data(l.title)],
      h("div.sums", {},
        h("button.pic", { "aria-label": `Open ${l.title}`, onclick: () => go(`p=${l.id}`) }, b ? thumb(b.shape, b.width, b.open, s.marks[l.id]?.letters ?? [], 4) : art("file", 6)),
        h("dl.rows", {},
          row(mine ? "To you" : `To ${first(l.by)}`, money(BigInt(l.sold) * (l.price - l.share)), true),
          l.share > 0n && row(mine ? h("span", {}, "To ", helper ? data(first(helper.split(",")[0]!)) : "your helper") : "To you", money(BigInt(l.sold) * l.share)),
          row("Opened by", String(l.sold)),
          row("Finished by", String(l.finished)))),
      gone && h("div.say", {}, h("p.bad", {}, art("warn"), h("span", {}, h("b", {}, "Expired."), " Nobody new can open it until it’s back."))),
      said.has(l.id) && h("div.say", { role: "status" }, h("p", {}, said.get(l.id))),
      h("div.buttons", {},
        gone ? h("button.go", { "data-does": "put-back", disabled: busy.has(l.id), onclick: () => void back(l) }, busy.has(l.id) ? "Putting it back" : "Put it back")
          : h("button", { "data-does": "link", onclick: () => linkDialog(l) }, "Share it"),
        mine && h("button", { "data-does": "shelve", onclick: () => shelveDialog(shop, l) }, l.shelved ? "Sell it again" : "Stop selling"),
      ));
    return f.el;
  };
  async function back(l: Listing) {
    busy.add(l.id); said.delete(l.id); draw();
    const r = await shop.putBack(l.id);
    busy.delete(l.id);
    if (r === "back") { there.set(l.id, true); said.set(l.id, "It’s back, for two weeks or so."); } else said.set(l.id, `It isn’t back. ${why(r)}`);
    draw();
  }
  function draw() {
    const s = shop.state.get(), mine = s.list.filter((l) => s.made.includes(l.id)), helped = s.list.filter((l) => l.helper === s.me && s.me !== null);
    const key = JSON.stringify([s.net, s.me, [...mine, ...helped].map((l) => [l.id, l.sold, l.finished, l.shelved, s.books[l.id]?.file, there.get(l.id), busy.has(l.id), said.get(l.id)])]);
    if (key === drawn) return;
    drawn = key;
    const none = mine.length + helped.length === 0;
    put(el,
      none && frame({ name: "desk", label: "Made by you", level: 1 }, ["Made by you"],
        h("div.say", {}, h("p", {}, art("file", 3), h("span", {}, s.net === "looking" ? "Fetching your puzzles." : s.net === "offline" ? "The network isn’t answering." : "You haven’t put one up yet."))),
        h("div.buttons", {}, h("button.go", { "data-go": "put-up", onclick: () => go("put-up") }, "Put up a puzzle"))).el,
      ...mine.map((l) => card(l, true)), ...helped.map((l) => card(l, false)),
      s.me !== null && frame({ name: "code", label: "Your code" }, ["Your code"],
        h("p", {}, "Give this to a maker who wants to share a sale with you. It’s safe to give out."), copyRow(s.me)).el);
    el.lastElementChild?.classList.toggle("code", s.me !== null);
    for (const l of [...mine, ...helped]) {
      if (!s.books[l.id]) void shop.bring(l.id);
      if (!there.has(l.id)) { there.set(l.id, null); void shop.fileThere(l.id).then((x) => { there.set(l.id, x); draw(); }); }
    }
  }
  const stop = shop.state.subscribe(draw);
  draw();
  sky.set(0.9, { x: innerWidth * 1.2, // behind windows the sun would show as a yellow slice
    y: innerHeight * 0.8 });
  return { el, stop };
}

export const row = (name: Kid, value: string, big = false): HTMLElement => h(big ? "div.row.big" : "div.row", {}, h("dt", {}, name), h("dd", { "data-content": true }, value));

/** A text to copy. Where copying is refused, the text is marked, ready to copy by hand. */
export function copyRow(text: string): HTMLElement {
  const words = h("p", { "data-content": true }, text);
  const button = h("button", { "data-does": "copy", onclick: () => {
    void (navigator.clipboard?.writeText(text) ?? Promise.reject(new Error("none"))).then(() => { button.textContent = "Copied"; }, () => { getSelection()?.selectAllChildren(words); button.textContent = "Marked"; });
  } }, "Copy");
  return h("div.copy", {}, words, button);
}

function linkDialog(l: Listing) {
  dialog("link", ["Share ", data(l.title)], `Share ${l.title}`, () => undefined, h("p", {}, "It opens the free half."), copyRow(itemLink("p", l.id)));
}

function shelveDialog(shop: Shop, l: Listing) {
  const say = h("div.say", { role: "status" });
  const yes = h("button", { "data-does": "shelve-yes", onclick: () => void shop.tx.confirm() }, l.shelved ? "Sell it again" : "Stop selling");
  const stop = shop.tx.state.subscribe(() => show());
  const d = dialog("shelve", [l.shelved ? "Sell " : "Stop selling ", data(l.title)], l.title, () => { stop(); shop.tx.reset(); },
    h("p", {}, l.shelved ? `Anyone can open it for ${money(l.price)} again.` : `Nobody new can open it until you sell it again. The ${count(l.sold, "person", "people")} who opened it still have it.`), say, h("div.buttons", {}, yes, h("button", { onclick: () => d.close() }, "Not now")));
  function show() {
    const s = shop.tx.state.get();
    yes.disabled = s.phase !== "review" && s.phase !== "failed";
    if (s.phase === "in-block" || s.phase === "finalized") { d.close(); return; }
    put(say, s.phase === "failed" ? h("p.bad", {}, art("warn"), h("span", {}, h("b", {}, "Nothing changed."), " ", why(s.failure))) : s.phase === "approval" || s.phase === "permission" ? h("p", {}, "Approve it in the Polkadot app.") : null);
    if (s.phase === "failed") { yes.textContent = "Try again"; yes.onclick = () => void shop.checkShelve(l.id, !l.shelved).then(() => shop.tx.confirm()); }
  }
  show();
  void shop.checkShelve(l.id, !l.shelved);
}
