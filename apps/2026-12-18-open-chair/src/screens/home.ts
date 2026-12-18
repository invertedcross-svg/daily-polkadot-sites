// The landing section (gate 6): what it is in one sentence, a screenshot of the real product, the
// three reasons someone would want it, and the main action in thumb reach. Then how it works, and
// the chairs this device has opened before. Nothing here connects a signer.

import { h, replace } from "../ui/dom.ts";
import type { Ctx } from "../app.ts";
import { dollars } from "../domain/money.ts";

export class HomeScreen {
  private stop = false;
  constructor(private main: HTMLElement, private ctx: Ctx) {}
  destroy() { this.stop = true; }

  async start() {
    const hero = h("figure.hero-shot",
      h("img", { src: "./hero/chair-phone.png", alt: "Open Chair on a phone, as Sam: Friday 2:00 PM at Andre's chair just opened up, with a red bar counting down Sam's 15 minutes to take it and a Take Friday 2:00 PM button.", width: 485, height: 840, decoding: "async", onerror: (e: Event) => { ((e.target as HTMLElement).closest("figure") as HTMLElement).hidden = true; } }),
    );
    const yours = h("section.yours", { hidden: true, "aria-labelledby": "yours-h" });
    replace(this.main,
      h("section.page.home",
        h("div.landing",
          h("div.landing-words",
            h("p.eyebrow", "For barbers who work one chair"),
            h("h1", "A chair that books itself, and keeps its word"),
            h("p.lede", "Clients hold a time with a small deposit they get back when they show up. When someone cancels, the time goes to the waitlist in turn, 15 minutes each, and the chat tells them first."),
            h("ul.why",
              h("li", h("span", h("b", "A no-show costs the client, not you."), " The deposit goes to the barber only when a client skips the cut or cancels late.")),
              h("li", h("span", h("b", "A free time fills itself."), " The next person waiting gets it first, then the next. Nobody has to text around.")),
              h("li", h("span", h("b", "No booking site in the middle."), " No monthly fee, no cut of the deposit, and the rules can't change under you.")),
            ),
            h("div.cta",
              h("a.btn.primary.big", { href: "#c=0", "data-focus": "open-test" }, "Book the test chair"),
              h("a.btn.ghost.big", { href: "#demo", "data-focus": "open-demo" }, "See Andre's chair"),
            ),
            this.ctx.inHost
              ? h("p.small", "Cut hair? ", h("a", { href: "#open", "data-focus": "open-chair" }, "Open your own chair"), " in a minute.")
              : h("p.small", "Booking and opening a chair happen in the Polkadot app. Here you can look at any chair."),
          ),
          hero,
        ),
        yours,
        h("section#how.how", { "aria-labelledby": "how-title" },
          h("h2#how-title", "How it works"),
          h("ol.steps",
            h("li", h("span", h("b", "The barber sets the rules once. "), "Hours, slot length, the deposit (often $5 to $20) and how late a client can cancel for free. They share the chair's link.")),
            h("li", h("span", h("b", "A client books. "), "They pick a free time in the Polkadot app and put down the deposit. The chair holds it, not the barber.")),
            h("li", h("span", h("b", "They show up, or they don't. "), "Checking in at the chair gives the deposit back, and the cut can be paid in the same tap. A no-show or a late cancel sends it to the barber.")),
            h("li", h("span", h("b", "A cancelled time goes to the waitlist. "), "Each person waiting gets 15 minutes to take it, in the order they joined. Someone already booked later can move up, deposit and all.")),
            h("li", h("span", h("b", "One person, one place in line. "), "A barber can take bookings only from people the Polkadot app has verified, so nobody holds five places with five accounts.")),
          ),
          h("p.small", "On Paseo, Polkadot's test network, with test CASH. Contract, page and chat bot are open source."),
        ),
      ),
    );
    void this.recent(yours);
  }

  /** The chairs this device has opened or booked at, newest first, read from Paseo. */
  private async recent(el: HTMLElement) {
    try {
      const l = await this.ctx.store.get<unknown[]>("chairs");
      const ids = (Array.isArray(l) ? l : []).filter((x): x is number => typeof x === "number").reverse().slice(0, 6);
      if (!ids.length) return;
      const r = await this.ctx.reader();
      const chairs = await Promise.all(ids.map((id) => r.chair(id).catch(() => null)));
      if (this.stop) return;
      const list = chairs.filter((c) => c !== null);
      if (!list.length) return;
      replace(el,
        h("h2#yours-h", "Chairs you've opened here"),
        h("ul.chair-links", list.map((c) => h("li", h("a.chair-link", { href: `#c=${c.id}` },
          h("b", c.name), h("span", `${c.place} · ${dollars(c.terms.price)} a cut`))))),
      );
      el.hidden = false;
    } catch { /* nothing to show */ }
  }
}
