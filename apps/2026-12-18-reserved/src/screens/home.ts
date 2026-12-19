// The start page, composed as a hospitality brand would (DESIGN.md, "Key screens"): a full-bleed
// photograph of a terrace laid for service, one line of type over it and one action; then the
// product itself, a real screenshot of booking a table, rising over the photo's edge; four
// promises set as an editorial list; the booking chat as a transcript; the restaurant's side in
// a night band; the restaurants already on Reserved; photo credits. Nothing here asks the
// Polkadot app for anything.

import { h, replace } from "../ui/dom.ts";
import { photo, credits } from "../ui/photo.ts";
import { reveal } from "../ui/motion.ts";
import { hoursText } from "../domain/schedule.ts";
import type { Ctx } from "../app.ts";

export class HomeScreen {
  private stop = false;
  constructor(private main: HTMLElement, private ctx: Ctx) {}
  destroy() { this.stop = true; }

  async start() {
    const list = h("section.places", { hidden: true, "aria-labelledby": "places-h" });
    const inApp = this.ctx.inHost;
    const r = (i: number) => ({ "data-reveal": "", style: `--i:${i}` });
    replace(this.main,
      h("div.home",
        // 1. The first screen: one photograph, one line, one action.
        h("header.hero",
          photo("terrace-night", { eager: true, decorative: true, sizes: "100vw", className: "hero-photo" }),
          h("div.hero-inner",
            h("h1.hero-title",
              h("span.line.hero-in", { style: "--i:1" }, "Every table,"),
              h("span.line.hero-in", { style: "--i:2" }, "its own conversation.")),
            h("p.hero-sub.hero-in", { style: "--i:3" }, "Book in seconds. Change plans in the chat."),
            h("div.hero-cta.hero-in", { style: "--i:4" },
              inApp
                ? h("a.btn.light.big", { href: "#join", "data-focus": "join" }, "Add your restaurant")
                : h("a.btn.light.big", { href: "#demo", "data-focus": "demo" }, "See a sample restaurant")),
          ),
          // On a wide screen the product stands in the photograph, to the right of the line,
          // its foot running off the bottom edge. On a phone it rises over the edge below instead.
          shot("book", BOOK_ALT, "shot.hero-shot.shot-in", true),
        ),

        // 2. The product, rising over the photograph's edge (phone); the ticket beside the words (wide).
        h("section.showcase", { "aria-label": "The product" },
          shot("book", BOOK_ALT, "shot.shot-book.shot-in", true),
          shot("booked", BOOKED_ALT, "shot.shot-booked", false, r(0)),
          h("div.showcase-words", r(1),
            h("h2.display-2", "Guests book a table without making an account."),
            h("p.lede", "A guest opens the restaurant's link in the Polkadot app, chooses how many, which day and what time, and leaves a name."),
            inApp ? h("p.small", "Booking a table? Use the link the restaurant gave you, or ", h("a", { href: "#mine" }, "see your bookings"), ".")
              : h("p.small", "Guests book, and restaurants sign up, in the Polkadot app on their phone. In a web browser you can look around, or open ", h("a", { href: "#r=0" }, "the test restaurant"), "."),
          ),
        ),

        // 3. The night itself, at poster scale: Saturday at Marisol as twelve lanes across the
        // whole width, the bars wiping in and the now line sweeping to 8:10 PM as it scrolls into
        // view. The product's one picture nobody else has, shown as big as the page allows. The
        // four promises follow as one row of plain statements.
        h("section#how.night-poster.night-scope", { "aria-labelledby": "how-title" },
          h("div.poster-head",
            h("h2#how-title.poster-title", r(0), "One book for the whole night."),
            h("p.poster-now", r(1), h("span.num", "8:10 PM"), " Saturday at Cevichería Marisol. 11 bookings, 38 guests, one running late.")),
          poster(),
          h("ul.promises-row",
            point(1, "Never double‑booked.", "Online and phone bookings go in the same book, and each party gets the smallest table that fits."),
            point(2, "Guests sort out their own changes.", "Moving the time, adding a chair or running late happens in their chat. You see it in yours."),
            point(3, "Names stay between you and them.", "Guests' names, phone numbers and messages are sealed so only the guest and the restaurant can read them."),
            point(4, "Deposits only when you want them.", "Off by default. Turn them on for big tables, and guests get them back when they arrive."),
          ),
        ),

        // 4. The chat, as a transcript (not a drawing of the app).
        h("div.conversation-band", h("section.conversation", { "aria-labelledby": "talk-h" },
          h("div.conv-words", r(0),
            h("h2#talk-h.display-2", "Guests change plans in the chat."),
            h("p.lede", "Every booking gets a room with the restaurant. Guests write the way they'd text, and the room answers with the next step as a choice."),
          ),
          transcript(),
        )),

        // 5. The restaurant's side, in a night band.
        h("section.service", { "aria-labelledby": "service-h" },
          photo("table-candle", { decorative: true, sizes: "100vw", className: "service-photo" }),
          h("div.service-inner",
            h("div.service-words", r(0),
              h("h2#service-h.display-2", "A restaurant is set up in minutes."),
              h("p.lede", "Everything happens on the phone by the till, in three steps."),
              h("ol.service-steps",
                h("li", h("b", "Set up in minutes. "), "Your hours, your tables and how long a table is kept."),
                h("li", h("b", "Share one link. "), "Add phone bookings to the same book as they come in."),
                h("li", h("b", "Run the night. "), "Seat, message and mark no-shows from your phone by the till."),
              ),
              h("a.text-link.on-night", { href: "#demo=plan" }, "See Saturday night at Marisol", h("span.arrow", { "aria-hidden": "true" }, "→")),
            ),
            h("figure.shot.shot-plan", r(1),
              h("img", { src: "./hero/plan-phone.webp", width: "780", height: "1688", loading: "eager", decoding: "async", alt: "Saturday night at the sample restaurant on a phone: one lane per table, bookings as bars across the evening, a brass line marking 8:10 PM, and one guest running 15 minutes late" })),
          ),
        ),

        list,

        h("footer.foot",
          h("p", "Reserved runs on Paseo, Polkadot's test network, and deposits use test CASH. The booking contract, this page and the chat are open source."),
          h("p", credits(["terrace-night", "table-candle", "marisol-ceviche", "kitchen-pass"])),
        ),
      ),
    );
    reveal(this.main);
    void this.places(list);
  }

  /** The newest restaurants on Reserved, read from Paseo. */
  private async places(el: HTMLElement) {
    try {
      const r = await this.ctx.reader();
      const list = (await r.restaurants(8)).filter((x) => !x.rules.paused);
      if (this.stop || !list.length) return;
      replace(el,
        h("h2#places-h.display-3", { "data-reveal": "" }, "Restaurants on Reserved"),
        h("ul.place-links", list.map((x, i) => h("li", { "data-reveal": "", style: `--i:${i}` }, h("a.place-link", { href: `#r=${x.id}` },
          h("b", x.name), h("span", [x.place, hoursText(x.week)].filter(Boolean).join(" · ")), h("span.arrow", { "aria-hidden": "true" }, "→"))))),
      );
      el.hidden = false;
      reveal(el);
    } catch { /* nothing to show */ }
  }
}

const BOOK_ALT = "Booking a table at the sample restaurant on a phone: Cevichería Marisol's name over a photograph of its ceviche, and the booking card rising over it with party of 4, Saturday 19 December and 8:00 PM chosen";
const BOOKED_ALT = "The booking on a phone: a dark ticket reading Saturday 19 Dec, 8:00 PM, table for 4, with a round brass seal that says Held for you";

/** A product screenshot as a phone, in the reader's theme: CI shoots each in light and dark
 *  (quality.json "heroSchemes"), and the <picture> picks the one that matches. */
function shot(name: "book" | "booked", alt: string, cls: string, eager: boolean, attrs: Record<string, string> = {}) {
  return h(`figure.${cls}`, attrs,
    h("picture",
      h("source", { srcset: `./hero/${name}-phone-dark.webp`, media: "(prefers-color-scheme: dark)" }),
      h("img", { src: `./hero/${name}-phone.webp`, width: "780", height: "1688", loading: eager ? "eager" : "lazy", decoding: "async", alt })));
}

/** Saturday night at the sample restaurant, drawn large: 12 tables from 5 to 11 PM. The same
 *  evening the plan in the sample shows, set as a poster rather than a working screen. */
function poster() {
  const FROM = 17, TO = 23, NOW = 20 + 10 / 60;
  const pct = (h: number) => `${(((h - FROM) / (TO - FROM)) * 100).toFixed(3)}%`;
  type Bar = [number, number, string, "seated" | "coming" | "late"];
  const bars: Bar[][] = [
    [[18, 2, "Rosa", "seated"]], [[19, 2, "Ana", "seated"]], [[20.5, 2, "Tom", "coming"]], [[19.75, 2, "Hannah, 15 min late", "late"]],
    [[17.5, 2, "Luis", "seated"], [20.75, 2, "Priya", "coming"]], [[21, 1.75, "Mei", "coming"]],
    [[18.25, 2, "The Bakers", "seated"]], [[20.75, 2, "Mr Herrera", "coming"]], [[18.5, 2, "Sofía Méndez", "seated"]],
    [[20, 2, "Daniel Ruiz", "coming"]], [[18.5, 2, "Camila's group", "seated"]], [[20.5, 2, "Kevin", "coming"]],
  ];
  const seats = [2, 2, 2, 2, 2, 2, 4, 4, 4, 4, 6, 6];
  let k = 0;
  return h("figure.poster", { "data-reveal": "", "aria-label": "Saturday night at the sample restaurant: twelve tables as lanes from 5 to 11 PM, seven parties seated, Hannah running 15 minutes late, and the time now, 8:10 PM" },
    h("div.poster-field", { "aria-hidden": "true" },
      h("div.poster-hours", [17, 18, 19, 20, 21, 22, 23].map((t) => h("span.num", { style: `left:${pct(t)}` }, `${t - 12} PM`))),
      h("ol.poster-lanes", bars.map((lane, i) => h("li.poster-lane",
        h("span.poster-table.num", `${i + 1}`, h("small", `${seats[i]}`)),
        h("div.poster-track", lane.map(([start, dur, name, state]) => h("span.pbar", { class: state, style: `left:${pct(start)};width:${pct(FROM + dur)};--i:${k++}` }, h("span", name))))))),
      h("div.poster-now-line", { style: `left:${pct(NOW)}` }, h("span.num", "8:10 PM"))),
  );
}

function point(n: number, title: string, words: string) {
  return h("li.point", { "data-reveal": "", style: `--i:${n}` },
    h("h3", title),
    h("p", words));
}

/** The booking chat as a transcript, in the words the chat actually uses. */
function transcript() {
  const line = (who: string, text: string, i: number, opts?: string[]) =>
    h("li.t-line", { class: who === "Daniel" ? "guest" : "room", "data-reveal": "", style: `--i:${i}` },
      h("span.t-who", who),
      h("p.t-text", text),
      opts ? h("p.t-opts", opts.map((o, k) => h("span", { class: k === 0 ? "picked" : undefined }, o))) : null);
  return h("figure.transcript", { "aria-label": "A booking chat, written out" },
    h("ol",
      h("li.t-day", { "data-reveal": "", style: "--i:0" }, "Thursday, 11:04 PM"),
      line("Daniel", "Table for 4 Saturday at 8?", 1),
      line("Cevichería Marisol", "8:00 PM on Saturday is free for 4.", 2, ["Book 8:00 PM", "7:45 PM", "8:15 PM"]),
      line("Cevichería Marisol", "You're booked at Cevichería Marisol: Sat 19 Dec at 8:00 PM, table for 4.", 3),
      h("li.t-day", { "data-reveal": "", style: "--i:4" }, "Saturday, 7:52 PM"),
      line("Daniel", "running 15 min late, sorry!", 5),
      line("Cevichería Marisol", "Cevichería Marisol knows you're running 15 minutes late. They'll hold your table until 8:30 PM.", 6),
    ),
    h("figcaption", "A guest and the booking chat in the sample, in the words the chat uses."),
  );
}
