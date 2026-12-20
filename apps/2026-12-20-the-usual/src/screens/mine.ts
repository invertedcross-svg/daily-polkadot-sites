// Your usuals and your bakeries (#mine), on Paseo. Each usual is a row with its order and the
// next Saturday it buys for; each bakery you bake for opens its bake list.

import { h, replace } from "../ui/dom.ts";
import { reveal } from "../ui/motion.ts";
import { costOf, dateShort, dayName, nextBuy, orderWords, pickupStart, type Bakery, type Usual } from "../domain/club.ts";
import { formatCash } from "../domain/money.ts";
import type { Ctx, Screen, Where } from "../app.ts";

export class MineScreen implements Screen {
  constructor(private main: HTMLElement, private ctx: Ctx, private where: Where) {}

  async start() {
    replace(this.main, h("section.page.loading-page", h("p", "Reading your usuals…")));
    const be = this.where.backend;
    const me = be.me();
    if (!me) {
      replace(this.main, h("section.page.mine",
        h("header.b-head", h("h1.b-name", "My usuals")),
        h("p.b-meta", this.where.viewOnly
          ? "Open The Usual in the Polkadot app to see your usuals. This browser has no account."
          : "The Polkadot app hasn't shared your account yet. Use \"Sign in with Polkadot\" at the top right of the app, then come back."),
        h("div.row", h("a.btn.primary", { href: "#demo" }, "Watch the sample week")),
      ));
      return;
    }
    const usuals: Usual[] = (await be.usualsOf(me)).filter((u) => u.active);
    const bakeries = new Map<number, Bakery>();
    for (const u of usuals) if (!bakeries.has(u.bakery)) bakeries.set(u.bakery, await be.bakery(u.bakery));
    const mine = await be.bakeriesOf(me);
    const now = be.now();
    const c = this.where.clock;
    replace(this.main,
      h("section.page.mine",
        h("header.b-head", { "data-enter": "1" }, h("h1.b-name", "My usuals")),
        h("section.rows-block", { "data-enter": "2", "aria-labelledby": "usuals-h" },
          h("h2#usuals-h", "Bread you get"),
          usuals.length ? h("ul.rows", usuals.map((u) => {
            const b = bakeries.get(u.bakery)!;
            const nb = nextBuy(b, u, new Set(), now);
            return h("li.row.link-row",
              h("a.row-link", { href: `#b=${b.id}` },
                h("span.row-label", b.name),
                h("span.row-value", `${orderWords(b.items, u.qty)}, ${formatCash(costOf(b.items, u.qty))}${nb !== null ? `. Next: ${dayName(pickupStart(b, nb), c)} ${dateShort(pickupStart(b, nb), c)}` : ""}`),
              ));
          })) : h("p.rows-note", "No usuals yet. Your baker's link opens their menu."),
        ),
        h("section.rows-block", { "data-reveal": "", "aria-labelledby": "bakes-h" },
          h("h2#bakes-h", "Bakeries you run"),
          mine.length ? h("ul.rows", mine.map((b) => h("li.row.link-row", h("a.row-link", { href: `#bake=${b.id}` }, h("span.row-label", b.name), h("span.row-value", `${b.usualCount} usuals started`))))) : h("p.rows-note", "None yet."),
          h("a.btn.ghost", { href: "#new" }, "Set up a bakery"),
        ),
      ),
    );
    reveal(this.main);
  }

  destroy() {}
}
