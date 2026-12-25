// All stalls. The newest one that is selling lies on the table as it would on its own screen, with
// its flowers and its price. The others, and the ones this person has something at, are under it.

import { left, nextFall, priceNow, running, yesOf, type Sale } from "../domain/sale.ts";
import { clock, countdown, usd } from "../domain/words.ts";
import { Bunches } from "./bunches.ts";
import { Clay } from "./clay.ts";
import { fill, h, hole, refill, still } from "./h.ts";
import { figureOf, partOf } from "./stall.ts";
import type { Seen, World } from "./world.ts";

export class Home {
  readonly el = h("main", { class: "stall home" });
  private w: World;
  private visit: (id: number) => void;
  private clay = new Clay();
  private flowers = new Bunches();
  private count = h("p", { class: "count" });
  private shoulder = h("p");
  private price: HTMLElement;
  private entry = h("button", { class: "entry coral", type: "button", "data-key": "first", "data-content": true, onclick: () => { if (this.first) this.visit(this.first.id); } });
  private slab: HTMLButtonElement;
  private hole = hole();
  private lists = h("div", { class: "under" });
  private first: Sale | null = null;
  private shown = "";

  constructor(w: World, visit: (id: number) => void, open: () => void) {
    this.w = w;
    this.visit = visit;
    const wide = matchMedia("(min-width: 900px)").matches;
    this.clay.edge = wide ? 40 : 16;
    this.clay.least = wide ? 0 : 1.64;
    this.clay.onPlace = ({ x, y, w: width }) => { for (const [k, v] of [["--sx", x], ["--sy", y], ["--sw", width]] as const) this.el.style.setProperty(k, `${v}px`); };
    this.clay.el.onclick = () => this.entry.click();
    this.slab = h("button", { class: "slab coral", type: "button", "data-key": "act", onclick: open }, "Open your stall");
    this.price = h("div", { class: "price" }, h("div", { class: "number live", role: "group" }, this.clay.el, this.entry), h("div", { class: "shoulder" }, this.shoulder));
    this.el.append(
      h("header", { class: "top" }, h("div", { class: "who" }, h("h1", null, "Last Bunch"), w.stage ? h("span", { class: "tag" }, "Sample stalls") : null)),
      h("div", { class: "tally" }, this.count, this.flowers.el), this.price, this.hole, this.lists);
  }

  async update(seen: Seen): Promise<void> {
    if (!seen.open || !seen.mine) return;
    const now = this.w.now();
    const s = this.first = seen.open.find((x) => running(x, now)) ?? null;
    const yours = [...seen.mine.opened, ...seen.mine.said].sort((a, b) => b.id - a.id).filter((x) => x.id !== s?.id && (running(x, now) || x.yeses.some((y) => y.state === "waiting") || now - x.collectBy < 7 * 86_400));
    const others = seen.open.filter((x) => x.id !== s?.id && !yours.some((y) => y.id === x.id));
    this.el.dataset.part = s ? "some" : "none";
    this.price.hidden = this.flowers.el.hidden = !s;
    this.hole.hidden = !!s;
    this.slab.className = `slab ${s ? "paper" : "coral"}`; // the stall that is selling comes first
    fill(this.count, s ? "Selling now" : "None open");
    if (s) this.flowers.set(s.count, left(s), -1);
    if (s) fill(this.entry, h("span", null, h("span", null, s.stall), h("small", null, s.place)), h("span", null, `${left(s)} left`));
    refill(this.lists,
      yours.length ? this.list("Yours", yours, seen.me) : null,
      others.length ? this.list(yours.length ? "Others" : null, others, seen.me) : null,
      this.slab,
      h("p", { class: "line" }, "A stall’s last flowers, at a price that falls until they’re gone. Everyone pays the final price."));
    if (!s) return;
    const figure = figureOf(s, priceNow(s, now)), was = this.shown;
    this.shown = `${s.id} ${figure.text}`;
    this.price.firstElementChild?.setAttribute("aria-label", usd(priceNow(s, now)));
    this.tick();
    const drop = was.startsWith(`${s.id} `) && was !== this.shown && !still();
    if (drop) { this.price.classList.add("falling"); setTimeout(() => this.price.classList.remove("falling"), 380); }
    await this.clay.show(figure, drop);
  }

  /** The price falls here as it does at the stall. */
  tick(): void {
    const s = this.first, now = this.w.now();
    if (!s) return;
    if (!running(s, now)) { void this.w.read(); return; }
    if (this.shown !== `${s.id} ${figureOf(s, priceNow(s, now)).text}`) { void this.update(this.w.state.get()); return; }
    const next = nextFall(s, now);
    this.clay.sag = next ? 1 - (next.at - now) / s.every : 0;
    this.shoulder.textContent = next ? `Falls to ${usd(next.price)} in ${countdown(next.at - now)}` : `Closes at ${clock(s.closesAt)}`;
  }

  private list(title: string | null, sales: Sale[], me: string | null): HTMLElement {
    const now = this.w.now();
    const note = (s: Sale) => {
      if (running(s, now)) return h("span", { class: "now" }, h("b", null, usd(priceNow(s, now))), ` ${left(s)} left`);
      const part = partOf(s, me, now);
      if (part === "collect") return now <= s.collectBy ? `Pick up by ${clock(s.collectBy)}` : `${usd(yesOf(s, me)?.paid ?? 0n)} to settle`;
      if (part === "refunded") return "Money back";
      return s.off ? "Called off" : `Stopped at ${usd(priceNow(s, now))}`;
    };
    return h("section", { class: "people" }, title ? h("h2", null, title) : null, h("ul", null, sales.map((s) => h("li", null,
      h("button", { type: "button", class: "entry", "data-key": `sale-${s.id}`, "data-content": true, onclick: () => this.visit(s.id) }, h("span", null, s.stall), h("span", null, note(s)))))));
  }
}

