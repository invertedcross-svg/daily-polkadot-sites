// The start: what Fair Shake is for, the demo and starting a game, your games, and how it's fair.
// Never asks for the signer: reading the games this device follows needs only Paseo.

import { h, replace } from "../ui/dom.ts";
import { court } from "../ui/shake.ts";
import type { Ctx } from "../app.ts";
import type { EntryView, GameView, SessionView } from "../chain/types.ts";
import { money } from "../domain/money.ts";
import { longWhen } from "./common.ts";

const SAMPLE: [string, number, "in" | "waiting"][] = [
  ["Nadia", 1, "in"], ["Owen", 1, "in"], ["Maria", 0, "in"], ["Luca", 0, "in"], ["Jean", 0, "in"],
  ["Elena", 0, "in"], ["Kurt", 0, "in"], ["Shaz", 0, "in"], ["Tamsin", 0, "waiting"], ["Mark", 0, "waiting"],
];

function sampleOrder(): EntryView[] {
  return SAMPLE.map(([nick, missesBefore, status], i) => ({
    index: i, account: "0x" + String(i + 1).padStart(40, "0"), key: "0x00", paid: 0n, missesBefore, level: 3,
    status, rank: i + 1, ticket: "0x00", nick,
  }));
}

export class HomeScreen {
  private gone = false;
  constructor(private main: HTMLElement, private ctx: Ctx) {}
  destroy() { this.gone = true; }

  async start() {
    const mine = h("section.panel.my-games", { "aria-labelledby": "mine-title", hidden: true });
    const goTo = h("input#f-game", { type: "text", inputMode: "numeric", pattern: "[0-9]*", placeholder: "e.g. 4", autocomplete: "off", "aria-describedby": "game-help" });
    const goErr = h("p#game-help.field-help", "The number in the game's link, after g=.");

    replace(this.main, h("div.page.home",
      h("section.hero",
        h("div.hero-text",
          h("p.eyebrow", "Weekly drop-in games, on Polkadot"),
          h("h1", "No more racing for the last spot."),
          h("p.lede", "Fair Shake runs the sign-ups for a weekly game. Enter any time before entries close. If more people enter than there are places, whoever missed out last time goes first, and a draw on Paseo settles the rest. Fees sit in a contract until you play, and come back by themselves if you don't."),
          h("div.row",
            h("a.btn.primary", { href: "#demo" }, "See a week play out"),
            h("a.btn", { href: "#new" }, "Start a game")),
        ),
        h("div.hero-court", { "aria-hidden": "true" }, court({ phase: "drawn", places: 8, order: sampleOrder(), me: null })),
      ),
      mine,
      h("section.how#how", { "aria-labelledby": "how-title" },
        h("h2#how-title", "How it's fair"),
        h("ol.how-steps",
          h("li", h("h3", "Enter whenever"), h("p", "Entries stay open until the time the organiser set. Entering in the first minute and the last are the same. No refreshing, no group-chat race.")),
          h("li", h("h3", "Sealed to a block nobody knows"), h("p", "When entries close, the draw is tied to a Paseo block a few seconds in the future. Its hash makes everyone's ticket, so nobody, the organiser included, can pick the order.")),
          h("li", h("h3", "Missed out? You're first next time"), h("p", "Every week you miss in a row puts you ahead of everyone who got in. With 15 regulars and 12 places, nobody misses two weeks running.")),
          h("li", h("h3", "Pay only for games you play"), h("p", "Your fee is held by the contract. Drop out in time, or don't get a place, and it comes back. Your place goes straight to whoever's first on the waiting list."))),
        h("div.stack",
          h("h3", "What it uses"),
          h("ul",
            h("li", h("strong", "A contract on Paseo Asset Hub"), " holds the fees, seals the draw and keeps everyone's missed weeks."),
            h("li", h("strong", "Polkadot personhood"), " can limit a game to one place per person, without anyone learning who you are."),
            h("li", h("strong", "The statement store"), " carries the game-day roll call between phones: on my way, running late, here."),
            h("li", h("strong", "Chats in the Polkadot app"), " gets a room per game, with buttons to enter, pay and drop out."))),
      ),
      h("section.panel.find", { "aria-labelledby": "find-title" },
        h("h2#find-title", "Got a game number?"),
        h("form.find-row", {
          onsubmit: (e: Event) => {
            e.preventDefault();
            const n = Number(goTo.value.trim());
            if (!Number.isInteger(n) || n < 1) { goErr.textContent = "That isn't a game number. It's the number after g= in the link."; goErr.classList.add("bad"); goTo.setAttribute("aria-invalid", "true"); goTo.focus(); return; }
            this.ctx.go(`#g=${n}`);
          },
        },
          h("label.field", { for: "f-game" }, h("span.field-label", "Game number"), goTo, goErr),
          h("button.btn", { type: "submit" }, "Open")),
      ),
    ));
    void this.loadMine(mine);
  }

  private async loadMine(el: HTMLElement) {
    const ids = await this.ctx.follows();
    if (!ids.length || this.gone) return;
    el.hidden = false;
    replace(el, h("h2#mine-title", "Your games"), h("p.small", "Reading them from Paseo…"));
    try {
      const chain = await this.ctx.reader();
      const rows = await Promise.all(ids.slice(0, 8).map(async (id) => {
        const g = await chain.getGame(id).catch(() => null);
        const s = g && g.live ? await chain.getSession(g.live).catch(() => null) : null;
        return g ? { g, s } : null;
      }));
      if (this.gone) return;
      const list = rows.filter((r): r is { g: GameView; s: SessionView | null } => !!r);
      replace(el, h("h2#mine-title", "Your games"),
        list.length ? h("ul.game-list", list.map(({ g, s }) => h("li", h("a.game-row", { href: `#g=${g.id}` },
          h("strong", g.title),
          h("span.small", [g.place, s ? `next ${longWhen(s.startsAt)}` : "no week open", g.fee > 0n ? money(g.fee) : ""].filter(Boolean).join(" · ")))))) : h("p.small", "None of them could be found on Paseo."));
    } catch {
      replace(el, h("h2#mine-title", "Your games"), h("p.small", "Paseo isn't answering just now, so your games can't be listed. They're still there."));
    }
  }
}
