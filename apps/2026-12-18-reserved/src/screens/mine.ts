// Your bookings everywhere, and the restaurants you run. Each opens on its restaurant’s page.

import { h, replace } from "../ui/dom.ts";
import { STATE_WORDS, endOf, holdsTable, tableName, type Booking, type Restaurant } from "../domain/booking.ts";
import { clock, dayKey, dayLabel } from "../domain/schedule.ts";
import { dollars } from "../domain/money.ts";
import type { Backend } from "../chain/types.ts";
import type { Ctx } from "../app.ts";

export class MineScreen {
  private stop = false;
  constructor(private main: HTMLElement, private ctx: Ctx) {}
  destroy() { this.stop = true; }

  async start() {
    replace(this.main, h("section.page.loading-page", h("p", "Finding your bookings…")));
    if (!this.ctx.inHost) {
      replace(this.main, h("section.page.mine-page",
        h("h1", "Your bookings"),
        h("p", "Your bookings live in your Polkadot app account. Open this page in the Polkadot app to see them."),
        h("div.row", h("a.btn.primary", { href: "#demo=booked" }, "See a sample booking"), h("a.btn.quiet", { href: "#" }, "Back to the start"))));
      return;
    }
    let b: Backend;
    try { b = await this.ctx.paseo(); } catch {
      replace(this.main, h("section.page.error-page", h("h1", "Paseo didn’t answer"), h("p", "Check your connection and try again."), h("button.btn.primary", { type: "button", onclick: () => void this.start() }, "Try again")));
      return;
    }
    const me = b.me();
    if (!me) {
      replace(this.main, h("section.page.mine-page", h("h1", "Your bookings"),
        h("p", "Waiting for the Polkadot app to sign you in. If it shows an approval prompt, approve it."),
        h("button.btn.primary", { type: "button", onclick: () => void this.ctx.session?.retry().then(() => this.start()) }, "Ask again")));
      return;
    }
    const [list, owned] = await Promise.all([b.myBookings(me).catch(() => [] as Booking[]), b.myRestaurants(me).catch(() => [] as Restaurant[])]);
    const ids = [...new Set(list.map((x) => x.restaurant))];
    const places = new Map<number, Restaurant>(owned.map((r) => [r.id, r]));
    await Promise.all(ids.filter((id) => !places.has(id)).map(async (id) => { try { places.set(id, await b.restaurant(id)); } catch { /* left out */ } }));
    if (this.stop) return;
    const now = b.now();
    const ahead = list.filter((x) => holdsTable(x) && endOf(x) > now).sort((a, z) => a.start - z.start);
    const past = list.filter((x) => !ahead.includes(x)).sort((a, z) => z.start - a.start).slice(0, 10);
    const row = (x: Booking) => {
      const r = places.get(x.restaurant);
      const tz = r?.timeZone ?? "UTC";
      return h("li", h("a.mine-row", { href: `#r=${x.restaurant}` },
        h("span.mine-when", `${dayLabel(dayKey(x.start, tz), true)}, ${clock(x.start, tz)}`),
        h("span.mine-what", `${r?.name ?? `Restaurant ${x.restaurant}`} · ${x.party} ${x.party === 1 ? "person" : "people"} · ${tableName(x.table)}`),
        h("span.mine-state", x.state === "booked" ? (x.deposit > 0n ? `${dollars(x.deposit)} deposit held` : "Booked") : STATE_WORDS[x.state])));
    };
    replace(this.main,
      h("section.page.mine-page",
        h("h1", "Your bookings"),
        ahead.length ? h("ul.mine-list", ahead.map(row)) : h("p.empty", "No bookings coming up."),
        owned.length ? h("section.mine-owned",
          h("h2", owned.length === 1 ? "Your restaurant" : "Your restaurants"),
          h("ul.mine-list", owned.map((r) => h("li", h("a.mine-row", { href: `#r=${r.id}` }, h("span.mine-when", r.name), h("span.mine-what", r.place || "Bookings, phone bookings and your link")))))) : null,
        past.length ? h("details.mine-past", h("summary", "Earlier bookings"), h("ul.mine-list", past.map(row))) : null,
        h("div.row", h("a.btn.quiet", { href: "#join" }, owned.length ? "Add another restaurant" : "Run a restaurant? Add it")),
      ),
    );
  }
}
