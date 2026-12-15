// Home: what Room Draw does in one look (a settled floor plan), how and why it's fair, and the
// draws saved on this device.

import { h, replace } from "../ui/dom.ts";
import { plan } from "../ui/plan.ts";
import * as money from "../domain/money.ts";
import type { Ctx, SavedDraw } from "../app.ts";
import { ARRIVALS_LABEL } from "../chain/arrivals.ts";
import { openSite } from "../chain/host.ts";
import book from "../../contracts/deployments.json";
import { when } from "./common.ts";

const SAMPLE = {
  rooms: [
    { name: "Front room", tags: ["balcony", "street"] as const, size: 16 },
    { name: "Garden room", tags: ["ensuite", "quiet"] as const, size: 13 },
    { name: "Middle room", tags: ["light"] as const, size: 11 },
    { name: "Box room", tags: ["small"] as const, size: 8 },
  ],
  stamps: [["Bea", 66500], ["Kofi", 69500], ["Mira", 59000], ["Alex", 45000]] as const,
};

export class HomeScreen {
  constructor(private main: HTMLElement, private ctx: Ctx) {}
  destroy() {}

  async start() {
    const saved = await this.ctx.saved();
    const eur = (v: number) => money.fmt(v, "EUR", { whole: true });
    const hero = plan({
      rooms: SAMPLE.rooms.map((r) => ({ ...r, tags: [...r.tags] })),
      stamps: SAMPLE.stamps.map(([p, v], i) => ({ person: p, price: eur(v), mine: i === 3 })),
      label: "Example: a four-room flat at €2,400 a month, drawn. Bea pays €665 for the front room, Kofi €695 for the garden room, Mira €590 for the middle room and Alex €450 for the box room.",
      animate: true,
    });

    replace(this.main,
      h("section.hero",
        h("div.hero-copy",
          h("p.eyebrow", "Rent division on Paseo"),
          h("h1.display", "Fair rent, room by room."),
          h("p.lede", "Everyone says what each room is worth to them, sealed. Room Draw gives each person a room and a price so that nobody would rather swap, and the prices add up to the rent exactly."),
          h("div.row.hero-cta",
            h("a.btn.primary.big", { href: "#new" }, "Start a draw"),
            h("a.btn.ghost.big", { href: "#demo" }, "Try the demo")),
          this.ctx.inHost ? null : h("p.hint", "Starting or joining a draw happens in the Polkadot app. The demo works anywhere."),
        ),
        h("div.hero-plan", hero, h("p.plan-caption", h("span", "€2,400 a month"), h("span", "Rent adds up: 665 + 695 + 590 + 450"))),
      ),
      saved.length ? this.yourDraws(saved) : null,
      h("section.how#how", { "aria-labelledby": "how-h" },
        h("h2#how-h.section-title", "How a draw works"),
        h("ol.how-steps",
          step("1", "Invite", "Name the rooms and the rent, then send the link to your flatmates. The link holds the key that unlocks the draw; Paseo only ever sees it encrypted."),
          step("2", "Seal", "Each person splits the rent across the rooms by what each is worth to them, and seals it. Paseo stores a fingerprint of the bid, not the bid."),
          step("3", "Reveal", "When the last bid is sealed, everyone opens theirs. A bid that doesn't match its fingerprint is refused, so nobody can change theirs after seeing others."),
          step("4", "Sign", "Every phone works out the same result on its own and signs it. If any two disagree, or anyone objects, the draw stops and nothing is settled."),
        ),
      ),
      h("section.fair", { "aria-labelledby": "fair-h" },
        h("div.fair-copy",
          h("h2#fair-h.section-title", "Why the result is fair"),
          h("p", "Rooms go to whoever values them most in total, so the flat as a whole is put to its best use. Then the prices are chosen so that, at those prices, everyone prefers their own room: nobody envies anyone. Among all such prices, Room Draw picks the ones that leave the worst-off person as well off as possible."),
          h("p", "This is the maximin envy-free method from rent-division research (Gal, Mash, Procaccia and Zick, 2016). Room Draw works it out exactly, in whole cents, so every phone gets the same answer."),
        ),
        h("ul.fair-facts",
          fact("Adds up", "Prices total the rent to the cent."),
          fact("No envy", "At the final prices, you'd never rather have another room."),
          fact("Sealed", "Nobody sees a bid until all are in."),
          fact("Budget limits", "Add a private most-I-can-pay; it's kept when the maths allows."),
        ),
      ),
      h("section.trip", { "aria-labelledby": "trip-h" },
        h("div",
          h("h2#trip-h.section-title", "Going on a trip together?"),
          h("p", "Start a draw from an Arrivals trip board and the name, the number of people and the deadline come with it. The draw links back to the board."),
        ),
        h("button.btn.ghost", { type: "button", onclick: () => void openSite(ARRIVALS_LABEL) }, "Open Arrivals"),
      ),
      h("footer.foot",
        h("p", "Room Draw keeps no money and moves none: it settles who gets which room and what each person pays. Each write to Paseo holds a small storage deposit in test PAS."),
        h("p.mono", `Contract on Paseo Asset Hub: ${book.contracts.RoomDraw.address}`),
      ),
    );
  }

  private yourDraws(list: SavedDraw[]) {
    return h("section.yours", { "aria-labelledby": "yours-h" },
      h("h2#yours-h.section-title", "Your draws on this device"),
      h("ul.draw-list", list.map((d) => h("li", h("a.draw-card", { href: `#d=${d.id}&k=${d.k}` },
        h("span.draw-title", d.title),
        h("span.draw-sub", `Draw ${d.id} · opened ${when(Math.floor(d.at / 1000))}`))))),
    );
  }
}

const step = (n: string, title: string, body: string) =>
  h("li.how-step", h("span.how-n", { "aria-hidden": "true" }, n), h("h3", title), h("p", body));
const fact = (title: string, body: string) => h("li", h("strong", title), h("span", body));
