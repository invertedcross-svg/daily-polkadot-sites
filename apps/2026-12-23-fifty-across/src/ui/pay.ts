// The question before the money moves, and what happens after the yes.

import type { Listing } from "../chain/fifty.ts";
import type { Shop } from "../state/shop.ts";
import { underway } from "../state/tx.ts";
import { data, h, put } from "./dom.ts";
import { dialog } from "./frame.ts";
import { art } from "./pixels.ts";
import { first, money, outcome, why } from "../words.ts";

const row = (name: string | Node, value: string, big = false) => h(big ? "div.row.big" : "div.row", {}, h("dt", {}, name), h("dd", {}, value));

/** Asks, sends, and closes by itself once the rest is open. */
export function payDialog(shop: Shop, l: Listing, gone: () => void): void {
  const helper = shop.state.get().books[l.id]?.front?.helper;
  const say = h("div.say", { role: "status" });
  const pay = h("button.go", { "data-does": "pay" });
  const no = h("button", { "data-does": "not-now", onclick: () => d.close() }, "Not now");
  const stop = shop.tx.state.subscribe(() => show());
  const d = dialog("pay", ["Open the rest of ", data(l.title)], `Open the rest of ${l.title}`, () => { stop(); shop.tx.reset(); gone(); },
    h("dl.rows", {},
      row("You pay", money(l.price), true),
      row(h("span", {}, "To ", data(first(l.by))), money(l.price - l.share)),
      l.share > 0n && row(h("span", {}, "To ", helper ? data(first(helper)) : "their helper"), money(l.share)),
      row("Fee", "Free in the app")),
    h("p", {}, "It can’t be taken back. Anyone can see that this account opened it."),
    say,
    h("div.buttons", {}, pay, no));
  d.el.classList.add("pay");

  let slow: ReturnType<typeof setTimeout> | undefined;
  function show() {
    const s = shop.tx.state.get();
    clearTimeout(slow);
    // The app can take a while to hand the account over. Say so only when it does.
    if (s.phase === "checking") slow = setTimeout(() => put(say, h("p", {}, "Waiting for your account.")), 700);
    const busy = underway(s) || s.phase === "checking" || s.phase === "idle";
    pay.disabled = busy;
    no.disabled = underway(s);
    pay.textContent = `Pay ${money(l.price)}`;
    pay.onclick = () => void shop.tx.confirm();
    if (s.phase === "in-block" || s.phase === "finalized") { d.close(); return; }
    if (s.phase === "failed") {
      const unsure = s.sent === "unknown";
      put(say, h("p.bad", {}, art("warn"), s.at === "checking"
        ? h("b", {}, why(s.failure), s.failure.code === "cash-short" && ` You need ${money(l.price)}.`) // nothing was tried, so nothing is said about the money
        : h("span", {}, h("b", {}, outcome(l, s.sent)), " ", why(s.failure))));
      pay.textContent = unsure ? "Look again" : "Try again";
      pay.onclick = () => { if (unsure) { void shop.look().then(() => { if (shop.state.get().opened.includes(l.id)) { void shop.bring(l.id, true); d.close(); } }); } else void shop.checkBuy(l.id); };
      return;
    }
    put(say, s.phase === "permission" || s.phase === "approval" ? h("p", {}, "Approve it in the Polkadot app.") : s.phase === "sending" ? h("p", {}, "On its way.") : null);
  }
  show();
  void shop.checkBuy(l.id);
}
