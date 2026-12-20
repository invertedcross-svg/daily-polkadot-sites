// Home. The hero is a real punch card: Mira's usual at Small Hours Bakery, drawn by the same
// component and from the same sample week as the rest of the site, with the loaf showing only
// through the weeks that have bought. Then what changes, how a week goes, the baker's side (the
// real bake list's count) and where the chat lives. Nothing here signs or asks for anything.

import { h, replace } from "../ui/dom.ts";
import { punchCard } from "../ui/card.ts";
import { photo, credits } from "../ui/photo.ts";
import { reveal } from "../ui/motion.ts";
import { bakeList, card, cutoff, nextBuy, orderWords } from "../domain/club.ts";
import { HOME_KIT, doughPlan, formulaFor, weightWords } from "../domain/dough.ts";
import { formatCash } from "../domain/money.ts";
import { DEMO_CLOCK, DEMO_WEEK, buildDemo, demoThursday } from "../demo.ts";
import type { Ctx, Screen } from "../app.ts";

export class HomeScreen implements Screen {
  constructor(private main: HTMLElement, private ctx: Ctx) {}

  async start() {
    const d = buildDemo();
    const c = d.club;
    const mira = (await c.usualsOf(d.who.mira))[0];
    const weeks = Array.from({ length: 8 }, (_, i) => i);
    const hist = await c.history(mira.id, weeks);
    const slots = card(d.bakery, mira, hist, c.now());
    const nb = nextBuy(d.bakery, mira, new Set(), c.now());
    const hero = punchCard({
      key: "home", bakery: d.bakery.name, line: `Mira · ${orderWords(d.bakery.items, mira.qty)} · up to ${formatCash(mira.weeklyCap)}`,
      slots, cutoffAt: nb === null ? null : cutoff(d.bakery, nb), clock: DEMO_CLOCK, eager: true, enter: true,
    });
    // Once, after the entrance: Thursday 8 pm comes and the last hole punches (the signature moment).
    const after = slots.map((x) => (x.state === "next" ? { ...x, state: "bought" as const } : x));
    const heroCard = hero.el;
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      this.timer = window.setTimeout(() => {
        const again = punchCard({ key: "home", bakery: d.bakery.name, line: `Mira · ${orderWords(d.bakery.items, mira.qty)} · up to ${formatCash(mira.weeklyCap)}`, slots: after, cutoffAt: null, clock: DEMO_CLOCK });
        heroCard.replaceWith(again.el);
      }, 1500);
    }
    await demoThursday(d);
    const l = bakeList(await c.week(d.bakery.id, DEMO_WEEK));
    const plan = doughPlan(d.bakery.items.map((it, i) => ({ name: it.name, count: l.total[i], formula: formulaFor(it.name) })), HOME_KIT).filter((p) => p.mixes.length);
    const dough = plan.reduce((a, p) => a + p.grams, 0);
    const loads = plan.reduce((a, p) => a + p.loads.length, 0);

    replace(this.main,
      h("section.page.home",
        h("div.hero",
          h("h1.hero-title", { "data-enter": "1" }, "A standing order for your Saturday loaf."),
          h("div.hero-card", { "data-enter": "2" }, hero.el),
          h("div.hero-words", { "data-enter": "3" },
            h("p.hero-sub", "Each hole is a Saturday it bought."),
            h("div.hero-actions",
              h("a.btn.primary", { href: "#demo", "data-act": "demo" }, "Watch a week at Small Hours"),
              h("a.text-link", { href: "#new" }, "I bake: set up my bakery"),
            ),
          ),
        ),

        h("section.why", { "aria-labelledby": "why-h" },
          h("h2#why-h", { "data-reveal": "" }, "What changes"),
          h("ul.why-list",
            h("li", { "data-reveal": "", style: "--i:0" }, h("strong", "No weekly form, no payment app. "), "Your loaf is ordered and paid every Thursday night, and never above the limit you set."),
            h("li", { "data-reveal": "", style: "--i:1" }, h("strong", "Away this week? "), "Skip it in one tap, on the page or by replying 1 in your bakery's room in Chats."),
            h("li", { "data-reveal": "", style: "--i:2" }, h("strong", "Your baker bakes to a real number. "), "The list is final at the cutoff and already paid, and the money reaches the baker after pickup."),
          ),
        ),

        h("section.week", { "aria-labelledby": "week-h" },
          h("h2#week-h", { "data-reveal": "" }, "How a week goes"),
          h("ol.week-steps",
            step("Once", "Pick your usual from the bakery's menu, how often, and how many weeks to allow. One approval in the Polkadot app.", 0),
            step("Until Thursday 8 pm", "Skip a week or add a spare loaf, here or in your room in Chats.", 1),
            step("Thursday 8 pm", "The baker taps once and every usual buys itself. Your receipt lands in Chats and a hole is punched in your card.", 2),
            step("Saturday 9 to 11", "Out of the oven, the room says so. Pick up your bag at the door.", 3),
          ),
        ),

        h("section.baker", { "aria-labelledby": "baker-h" },
          photo("crumb", { decorative: true, sizes: "100vw", className: "baker-photo", focus: "70% 60%" }),
          h("div.baker-words",
            h("h2#baker-h", { "data-reveal": "" }, "What Ines bakes this Saturday"),
            h("p.baker-count.num", { "data-reveal": "" }, String(l.items)),
            h("p.baker-line", { "data-reveal": "" }, `loaves and bun boxes for Saturday at Small Hours, final at 8 pm Thursday and already paid: ${formatCash(l.held)}. ${weightWords(dough)} of dough in ${plan.reduce((a, p) => a + p.mixes.length, 0)} mixes, ${loads} oven loads.`),
            h("div.hero-actions", { "data-reveal": "" },
              h("a.btn.on-char", { href: "#new" }, "Set up my bakery"),
              h("a.text-link.on-char-link", { href: "#demo=thursday/ines" }, "See Ines's bake list"),
            ),
          ),
        ),

        h("section.chats-home", { "aria-labelledby": "chats-home-h" },
          h("h2#chats-home-h", { "data-reveal": "" }, "It lives in Chats"),
          h("p", { "data-reveal": "" }, "In the Polkadot app each bakery you buy from gets a room in Chats, and each baker gets a room with the bake list. The receipt, the skip and the \"out of the oven\" all happen there; this page is for setting things up and looking back."),
          h("p", { "data-reveal": "" }, h("a.text-link", { href: "#mine" }, "See my usuals")),
        ),

        h("footer.foot",
          h("p", "The Usual runs on Paseo, Polkadot's test network, and pays in test CASH. Nothing here is real money."),
          h("p", credits(["loaf-top", "loaf-angle", "crumb"]), " ", h("a.text-link", { href: "./photos/CREDITS.md" }, "Credits")),
        ),
      ),
    );
    reveal(this.main);
  }

  private timer = 0;

  destroy() { clearTimeout(this.timer); }
}

function step(when: string, what: string, i: number) {
  return h("li.week-step", { "data-reveal": "", style: `--i:${i}` }, h("h3.step-when", when), h("p.step-what", what));
}
