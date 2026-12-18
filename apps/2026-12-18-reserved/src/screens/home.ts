// The start page: what Reserved is in a sentence, a real screenshot of booking a table, the booking chat, why a restaurant
// would use it, how it works for guests and for restaurants, and the restaurants already on it.
// Nothing here asks the Polkadot app for anything.

import { h, replace } from "../ui/dom.ts";
import { hoursText } from "../domain/schedule.ts";
import type { Ctx } from "../app.ts";

export class HomeScreen {
  private stop = false;
  constructor(private main: HTMLElement, private ctx: Ctx) {}
  destroy() { this.stop = true; }

  async start() {
    const list = h("section.places", { hidden: true, "aria-labelledby": "places-h" });
    const inApp = this.ctx.inHost;
    replace(this.main,
      h("section.page.home",
        h("div.landing",
          h("div.landing-words",
            h("p.eyebrow", "Table bookings for restaurants"),
            h("h1", "Bookings, with a chat for every table"),
            h("p.lede", "Any restaurant can sign up and share one link. Guests pick a time and book. Each booking then gets its own chat in the Polkadot app, where guests change it, say they're running late or ask a question, the way they'd text you on WhatsApp."),
            h("div.cta",
              inApp
                ? h("a.btn.primary.big", { href: "#join", "data-focus": "join" }, "Add your restaurant")
                : h("a.btn.primary.big", { href: "#demo", "data-focus": "demo" }, "See a sample restaurant"),
              inApp
                ? h("a.btn.ghost.big", { href: "#demo", "data-focus": "demo" }, "See a sample restaurant")
                : h("a.btn.ghost.big", { href: "#r=0", "data-focus": "test" }, "Look at the test restaurant"),
            ),
            inApp ? h("p.small", "Booking a table? Use the link the restaurant gave you, or ", h("a", { href: "#mine" }, "see your bookings"), ".")
              : h("p.small", "Booking and signing up happen in the Polkadot app. Here you can look around."),
          ),
          h("figure.landing-shot",
            h("img", { src: "./hero/book-phone.png", width: "485", height: "900", alt: "Booking a table at the sample restaurant on a phone: party of 4, Saturday, 8:00 PM chosen, and a Book 8:00 PM for 4 button at the bottom" }),
            h("figcaption", "Booking at the sample restaurant")),
        ),
        h("ul.why",
          h("li", h("b", "Every booking in one list. "), "Online and phone bookings go in the same book, so you're never double-booked, and each party gets the smallest table that fits."),
          h("li", h("b", "Guests sort out their own changes. "), "Moving the time, adding a person or running late happens in their chat, and you see it in your bookings chat."),
          h("li", h("b", "Names stay private. "), "Guests' names, phone numbers and messages are sealed so only the guest and the restaurant can read them."),
          h("li", h("b", "Deposits only if you want them. "), "Off by default. Turn them on for big groups, and guests get them back when they arrive."),
        ),
        h("section#how.how", { "aria-labelledby": "how-title" },
          h("h2#how-title", "How it works"),
          h("div.how-cols",
            h("div",
              h("h3", "For guests"),
              h("ol.steps",
                h("li", "Open the restaurant's link in the Polkadot app, or write in its chat: \"table for 4 Saturday at 8\"."),
                h("li", "Pick a time and leave a name. That's the booking."),
                h("li", "Use the chat to change it, cancel, say you're running late, or ask about the menu."),
              ),
              chatMock(),
            ),
            h("div",
              h("h3", "For restaurants"),
              h("ol.steps",
                h("li", "Add your hours, your tables and how long a table is kept. It takes a few minutes."),
                h("li", "Share your booking link. Add phone bookings to the same list as they come in."),
                h("li", "During service, see who's seated, who's late and what's still to come, and answer guests from your chat."),
              ),
            ),
          ),
        ),
        list,
        h("p.small.fine", "Reserved runs on Paseo, Polkadot's test network, and deposits use test CASH. The booking contract, this page and the chat are open source."),
      ),
    );
    void this.places(list);
  }

  /** The newest restaurants on Reserved, read from Paseo. */
  private async places(el: HTMLElement) {
    try {
      const r = await this.ctx.reader();
      const list = (await r.restaurants(8)).filter((x) => !x.rules.paused);
      if (this.stop || !list.length) return;
      replace(el,
        h("h2#places-h", "Restaurants on Reserved"),
        h("ul.place-links", list.map((x) => h("li", h("a.place-link", { href: `#r=${x.id}` },
          h("b", x.name), h("span", [x.place, hoursText(x.week)].filter(Boolean).join(" · ")))))),
      );
      el.hidden = false;
    } catch { /* nothing to show */ }
  }
}

/** The booking chat as a guest sees it, in the words the chat actually uses. */
function chatMock() {
  const me = (t: string) => h("li.msg.me", h("p", t));
  const them = (t: string, opts?: string[]) => h("li.msg.them", h("p", t), opts ? h("p.opts", opts.map((o, i) => h("span", `${i + 1}. ${o}`))) : null);
  return h("figure.chat-mock", { "aria-label": "A booking chat in the Polkadot app" },
    h("div.chat-head", h("span.chat-avatar", { "aria-hidden": "true" }, "CM"), h("span", h("b", "Cevichería Marisol"), h("small", "Reserved"))),
    h("ol.chat-msgs",
      me("Table for 4 Saturday at 8?"),
      them("8:00 PM on Saturday is free for 4.", ["Book 8:00 PM", "Book 7:45 PM", "Book 8:15 PM"]),
      me("1"),
      them("You're booked at Cevichería Marisol: Sat 19 Dec at 8:00 PM, table for 4."),
      h("li.chat-day", "Saturday"),
      me("running 15 min late, sorry!"),
      them("Cevichería Marisol knows you're running 15 minutes late. They'll hold your table until 8:30 PM."),
    ),
  );
}
