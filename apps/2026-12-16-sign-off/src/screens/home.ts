// The front page: what Sign Off is for in one sentence, the two hero shots (the job on a phone,
// and its room in the Polkadot app's Chats), three reasons, how it works, and, inside the app,
// the jobs this person is part of.

import { h, replace } from "../ui/dom.ts";
import { dollars } from "../domain/money.ts";
import { loadView } from "../state/load.ts";
import { proofSkeleton } from "../ui/proof.ts";
import { jobHash } from "../domain/link.ts";
import type { Ctx } from "../app.ts";

const REASONS: [string, string][] = [
  ["The money is there before you start", "Your client locks the whole price on Paseo when they accept the job. Neither of you can take it out alone."],
  ["Silence isn't a no", "After you deliver, your client has a set number of days to sign off or ask for changes. If they say nothing, it's paid to you by itself."],
  ["Changes have a limit", "The rounds of changes you agreed are counted. After them, your client can only point at a checklist line that's missing."],
];

const STEPS: [string, string][] = [
  ["Write the job", "A title, a checklist, the price and a delivery date. The words are sealed with a key that only lives in the link."],
  ["Send the link", "Your client opens it in the Polkadot app and locks the money. If you asked for a kickoff share, that part is yours on an on-time delivery."],
  ["Deliver", "Upload watermarked previews and the real files. Both are encrypted on this phone and stored on Bulletin; the files stay locked."],
  ["They sign off, or the clock runs out", "Your client signs off, asks for a round of changes, or does nothing. The review clock decides what happens next."],
  ["Collect, and their files unlock", "Collecting the rest publishes the file key, so the files open for your client at the moment you're paid."],
];

export class HomeScreen {
  private alive = true;
  constructor(private main: HTMLElement, private ctx: Ctx) {}
  destroy() { this.alive = false; }

  async start() {
    const yours = this.ctx.inHost ? h("section.card.your-jobs", { "aria-labelledby": "yours-h", hidden: true }, h("h2#yours-h", "Your jobs"), h("div.rows")) : null;
    replace(this.main, h("div.page.home",
      h("section.hero", { "aria-labelledby": "hero-h" },
        h("div.hero-copy",
          h("p.eyebrow", "For freelancers and the people who hire them"),
          h("h1#hero-h", "Get paid for the work you deliver."),
          h("p.lede", "Your client locks the money before you start. You deliver. If they sign off, or say nothing until the review date, it's paid to you by itself."),
          // On a phone this row rides at the bottom of the screen, in thumb reach.
          h("div.row.hero-actions",
            h("a.btn.primary", { href: "#new", "data-focus": "start" }, "Start a job"),
            h("a.btn.quiet", { href: "#demo", "data-focus": "sample" }, "See a sample job"),
          ),
          h("p.hint", "On Paseo, Polkadot's test network, paid in test CASH, the dollar coin the Polkadot app shows."),
        ),
        h("div.hero-shots", { tabindex: "0", role: "region", "aria-label": "Screenshots" },
          shot("hero/job-phone.png", "A Sign Off job on a phone: a roastery logo with $300 paid at kickoff, $300 held for sign-off and the review clock", "The job", 485, 844),
          shot("hero/chat-phone.png", "The job's room as the site replays it: the next step as a message with buttons to sign off or ask for changes", "Its room, replayed from the bot code", 485, 703),
        ),
      ),
      yours,
      h("section.reasons", { "aria-label": "Why it's useful" }, REASONS.map(([t, d], n) => h("article.reason",
        h("span.reason-n", { "aria-hidden": "true" }, String(n + 1).padStart(2, "0")),
        h("h2", t), h("p", d)))),
      h("section.how#how", { "aria-labelledby": "how-h" },
        h("h2#how-h", "How it works"),
        h("ol.steps", STEPS.map(([t, d]) => h("li", h("h3", t), h("p", d)))),
      ),
      h("section.card.app-part", { "aria-labelledby": "app-h" },
        h("h2#app-h", "Made for the Polkadot app"),
        h("ul.app-list",
          h("li", h("b", "A room for every job in Chats. "), "Each step arrives as a message with the buttons for your next move: lock, deliver, sign off, ask for changes or collect."),
          h("li", h("b", "Reminders before the clock runs out. "), "A day before your review ends, and when the money is ready to collect."),
          h("li", h("b", "Verified people, if you want them. "), "A job can require that only someone the People chain has verified can lock it."),
          h("li", h("b", "Approve every send in the app. "), "Nothing moves until you approve it, with fees covered by the app's allowance."),
        ),
        !this.ctx.inHost ? h("p.hint", "Writing and locking jobs happens in the Polkadot app. Here you can read a job from its link, or try the sample.") : null,
      ),
      h("footer.foot",
        h("p", "Sign Off runs on a contract on Paseo Asset Hub, with files on Bulletin. Nobody can move the money except as the job's terms say."),
        h("p", h("a", { href: "#demo" }, "See a sample job"), " · ", h("a", { href: "#how" }, "How it works")),
      ),
    ));
    if (this.ctx.inHost && yours) await this.fillYours(yours.querySelector<HTMLElement>(".rows")!);
  }

  // The card stays hidden until there is a job to list: a first-time visitor sees the hero and the
  // reasons, and the page never says "Looking…" while Paseo is still connecting.
  private async fillYours(rows: HTMLElement) {
    const card = rows.closest<HTMLElement>(".your-jobs")!;
    const ids = new Set<number>(await this.ctx.keys.followed().catch(() => [] as number[]));
    const show = (n: number) => { if (!this.alive || !n) return; card.hidden = false; replace(rows, Array.from({ length: Math.min(n, 3) }, () => proofSkeleton())); };
    show(ids.size);
    try {
      const reader = await this.ctx.reader();
      const me = this.ctx.session?.account?.h160Address?.toLowerCase();
      if (me) for (const id of await reader.jobsOf(me)) ids.add(id);
      const list = [...ids].sort((a, b) => b - a).slice(0, 12);
      if (!this.alive || !list.length) return;
      if (card.hidden) show(list.length);
      const views = await Promise.all(list.map((id) => loadView(reader, id, this.ctx.keys).catch(() => null)));
      if (!this.alive) return;
      const links = await Promise.all(list.map((id) => this.ctx.keys.link(id)));
      replace(rows, views.map((v, n) => v ? h("a.job-row", { href: jobHash(list[n], links[n]), dataset: { tone: v.tone } },
        h("span.job-row-dot", { "aria-hidden": "true" }),
        h("span.job-row-main", h("b", v.title), h("span", v.status)),
        h("span.job-row-amount", dollars(v.job.amount)),
      ) : null));
    } catch {
      if (this.alive && !card.hidden) replace(rows, h("p.empty", "Your jobs didn't load from Paseo."), h("button.btn.small.quiet", { type: "button", onclick: () => void this.fillYours(rows) }, "Try again"));
    }
  }
}

/** A hero shot in the light and the dark theme; CSS shows the one that matches, and the other never loads. */
function shot(src: string, alt: string, caption: string, w: number, ht: number) {
  const dark = src.replace(/\.png$/, "-dark.png");
  const light = h("img.shot-light", { src, alt, width: w, height: ht, loading: "lazy", decoding: "async" });
  const night = h("img.shot-dark", { src: dark, alt, width: w, height: ht, loading: "lazy", decoding: "async" });
  const fig = h("figure.shot", h("div.shot-frame", { style: `--ar:${w} / ${ht}` }, light, night), h("figcaption", caption));
  light.addEventListener("error", () => { fig.hidden = true; });
  night.addEventListener("error", () => { night.remove(); light.classList.remove("shot-light"); });
  return fig;
}
