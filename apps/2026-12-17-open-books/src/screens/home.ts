// The landing section (gate 6): what it is in one sentence, a screenshot of the real product, the
// three reasons someone would want it, and the main action in thumb reach. Then how it works.
// Nothing here connects a signer.

import { h, replace } from "../ui/dom.ts";
import type { Ctx } from "../app.ts";

export class HomeScreen {
  constructor(private main: HTMLElement, private ctx: Ctx) {}
  destroy() {}

  async start() {
    const hero = h("figure.hero-shot",
      h("img", { src: "./hero/fund-phone.png", alt: "The Open Books fund page on a phone, as a curator: Kemi's $400 request for two workshops waits for signatures above the budget sheet, with a Sign Kemi's $400 button at the bottom.", width: 485, height: 840, decoding: "async", onerror: (e: Event) => { ((e.target as HTMLElement).closest("figure") as HTMLElement).hidden = true; } }),
    );
    replace(this.main,
      h("section.page.home",
        h("div.landing",
          h("div.landing-words",
            h("p.eyebrow", "For programs paid by Polkadot OpenGov"),
            h("h1", "Public money, on an open budget sheet"),
            h("p.lede", "Voters approve the budget lines. People doing the work ask for money from a line, two of three curators sign in the Polkadot app, and every voter watches each line drain."),
            h("ul.why",
              h("li", h("span", h("b", "Voters see where it went the day it's paid,"), " not in a report months later.")),
              h("li", h("span", h("b", "Curators sign on their phone, in the app or its chat,"), " not in a multisig tool for developers.")),
              h("li", h("span", h("b", "Nobody signs their own payout,"), " not even from a second account: the Polkadot app knows it's the same person.")),
            ),
            h("div.cta",
              h("a.btn.primary.big", { href: "#fund", "data-focus": "open-fund" }, "Open the Paseo fund"),
              h("a.btn.ghost.big", { href: "#demo", "data-focus": "open-demo" }, "See a sample fund"),
            ),
            this.ctx.inHost ? null : h("p.small", "Asking and signing happen in the Polkadot app. Here you can read any fund."),
          ),
          hero,
        ),
        h("section#how.how", { "aria-labelledby": "how-title" },
          h("h2#how-title", "How it works"),
          h("ol.steps",
            h("li", h("span", h("b", "The lines are fixed first. "), "A curator starts a fund with its budget lines and curators, then proposes it in an OpenGov referendum that pays the fund's own address. Voters see the lines before they vote.")),
            h("li", h("span", h("b", "Someone asks. "), "Anyone doing the work asks for money from one line and says what it's for. The amount is held on that line at once.")),
            h("li", h("span", h("b", "Curators sign. "), "Each curator gets the request in the Polkadot app's chat. The second signature pays the CASH straight to the person who asked.")),
            h("li", h("span", h("b", "The app checks who's who. "), "If the person asking isn't verified, every curator signs. A curator can't sign their own payout from any account, and curators are paid only from their own line.")),
            h("li", h("span", h("b", "Everyone can read it. "), "The page reads the fund and the referendum from Paseo, so a voter sees each line, each payout and who signed it.")),
          ),
          h("p.small", "On Paseo, Polkadot's test network, with test CASH. Contract, page and chat bot are open source."),
        ),
      ),
    );
  }
}
