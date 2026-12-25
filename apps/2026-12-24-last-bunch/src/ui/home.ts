// All stalls: how many are selling right now, and the ones this person has something at.

import { left, priceNow, running, yesOf, type Sale } from "../domain/sale.ts";
import { clock, usd } from "../domain/words.ts";
import { Clay } from "./clay.ts";
import { fill, h, refill } from "./h.ts";
import { partOf } from "./stall.ts";
import type { Seen, World } from "./world.ts";

export class Home {
  readonly el = h("main", { class: "stall home" });
  private w: World;
  private clay = new Clay();
  private slab: HTMLButtonElement;
  private lists = h("div", { class: "under" });

  constructor(w: World, visit: (id: number) => void, open: () => void) {
    this.w = w;
    this.visit = visit;
    this.clay.foot = 0.52;
    this.clay.edge = matchMedia("(min-width: 900px)").matches ? 40 : 16;
    this.slab = h("button", { class: "slab coral", type: "button", "data-key": "act", onclick: open }, "Open your stall");
    this.el.append(
      h("header", { class: "top" }, h("div", { class: "who" }, h("h1", null, "Last Bunch"), w.stage ? h("span", { class: "tag" }, "Sample stalls") : null)),
      h("div", { class: "tally" }, h("p", { class: "count" }, "Selling now")),
      h("div", { class: "price" }, h("div", { class: "number" }, this.clay.el)), this.lists);
  }
  private visit: (id: number) => void;

  async update(seen: Seen): Promise<void> {
    if (!seen.open || !seen.mine) return;
    const now = this.w.now();
    const yours = [...seen.mine.opened, ...seen.mine.said].sort((a, b) => b.id - a.id).filter((s) => running(s, now) || s.yeses.some((y) => y.state === "waiting") || now - s.collectBy < 7 * 86_400);
    const others = seen.open.filter((s) => !yours.some((y) => y.id === s.id));
    const n = seen.open.length;
    this.el.dataset.part = n ? "some" : "none";
    refill(this.lists,
      yours.length ? this.list("Yours", yours, seen.me) : null,
      others.length ? this.list(yours.length ? "Others" : null, others, seen.me) : null,
      this.slab,
      h("p", { class: "line" }, "A stall’s last flowers, at a price that falls until they’re gone. Everyone pays the final price."));
    await this.clay.show({ text: String(n), height: 0.5, tint: "coral" });
  }

  private list(title: string | null, sales: Sale[], me: string | null): HTMLElement {
    const now = this.w.now();
    const note = (s: Sale) => {
      if (running(s, now)) return h("span", { class: "now" }, h("b", null, usd(priceNow(s, now))), ` ${left(s)} left`);
      const part = partOf(s, me, now);
      if (part === "collect") return now <= s.collectBy ? `Pick up by ${clock(s.collectBy)}` : `${usd(yesOf(s, me)?.paid ?? 0n)} to settle`;
      return s.off ? "Called off" : `Stopped at ${usd(priceNow(s, now))}`;
    };
    return h("section", { class: "people" }, title ? h("h2", null, title) : null, h("ul", null, sales.map((s) => h("li", null,
      h("button", { type: "button", class: "entry", "data-key": `sale-${s.id}`, "data-content": true, onclick: () => this.visit(s.id) }, h("span", null, s.stall), h("span", null, note(s)))))));
  }
}
