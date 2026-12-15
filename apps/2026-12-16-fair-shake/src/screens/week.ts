// One game at one week: where things stand, the one thing to do next, the Shake (the draw as a
// court), why everyone is where they are, a check anyone can run on the draw, balanced teams,
// the game-day roll call, and what the product chat in the Polkadot app says about it.

import { h, replace, toast, announce, withSkeleton } from "../ui/dom.ts";
import { openSheet, type SheetRow } from "../ui/sheet.ts";
import { court, play } from "../ui/shake.ts";
import { copy, longWhen, skeleton, short } from "./common.ts";
import type { Ctx } from "../app.ts";
import type { Demo } from "../demo.ts";
import { ChainError, type Backend, type Call, type EntryView, type GameView, type ProofRequest, type SessionView } from "../chain/types.ts";
import { week, inWords, promise, ordinal, type Step, type WeekView } from "../state/view.ts";
import { money, type Currency } from "../domain/money.ts";
import { before, seedOf, ticketOf, reason } from "../domain/draw.ts";
import { balance, TEAM_NAMES } from "../domain/teams.ts";
import { fold, makePayload, SIGNAL_WORDS, topicOf, type Mark, type Signal } from "../domain/rollcall.ts";
import { PERSON_CONTEXT } from "../domain/context.ts";
import { newPosts, emptyMemory } from "../worker/logic.ts";
import { demoAlias } from "../chain/fake.ts";
import { SITE_URL, provePerson, remind, openRollCall, type RollCall } from "../chain/host.ts";
import type { Hex } from "../chain/hash.ts";

export interface WeekOpts { backend: Backend | null; gameId: number; weekId: number | null; demo: Demo | null }

interface Data {
  game: GameView;
  weeks: number[];
  session: SessionView | null;
  entries: EntryView[];
  me: string | null;
  credit: bigint;
  block: number;
}

const LEVELS = ["New to it", "Getting there", "Solid", "Strong", "Very strong"];
const ZERO = /^0x0+$/;

export class WeekScreen {
  private b: Backend | null;
  private data: Data | null = null;
  private view: WeekView | null = null;
  private sig = "";
  private poll = 0;
  private tick = 0;
  private gone = false;
  private busy = false;
  private lastPhase: string | null = null;
  private marks = new Map<string, Mark>();
  private rc: RollCall | null = null;
  private rcFor = 0;
  private reminded = new Set<number>();
  private cur: Currency;
  private opened = Date.now();

  constructor(private main: HTMLElement, private ctx: Ctx, private o: WeekOpts) {
    this.b = o.backend;
    this.cur = o.demo ? "EUR" : "PAS";
  }

  destroy() {
    this.gone = true;
    clearInterval(this.poll);
    clearInterval(this.tick);
    this.rc?.close();
    if (this.o.demo) this.o.demo.onMarks = null;
    window.removeEventListener("fair-shake:account", this.onAccount);
  }

  private onAccount = () => { this.sig = ""; void this.refresh(); };

  async start() {
    try {
      await withSkeleton(this.open(), () => replace(this.main, skeleton(4)));
    } catch (e) {
      this.unreachable(e);
      return;
    }
    if (this.gone) return;
    if (!this.data) return; // not found page already shown
    this.render(true);
    if (this.o.demo) {
      this.o.demo.onMarks = (m) => { this.marks = m; this.renderRollCall(); };
      this.marks = new Map(this.o.demo.marks);
      this.renderRollCall();
    }
    window.addEventListener("fair-shake:account", this.onAccount);
    this.poll = window.setInterval(() => void this.refresh(), this.o.demo ? 1000 : 6000);
    this.tick = window.setInterval(() => this.ticker(), 1000);
  }

  private async open() {
    if (!this.b) {
      // Inside the Polkadot app, connect so the page knows which entry is yours; the signer only
      // asks for permission later, right before the first transaction.
      this.b = this.ctx.inHost ? await this.ctx.paseo().catch(() => this.ctx.reader()) : await this.ctx.reader();
    }
    const d = await this.load();
    if (!d) { this.notFound(); return; }
    this.data = d;
    if (!this.o.demo) void this.ctx.follow(this.o.gameId);
  }

  private async load(): Promise<Data | null> {
    const b = this.b!;
    const game = await b.getGame(this.o.gameId);
    if (!game) return null;
    const weeks = await b.sessionsOf(game.id);
    const sid = this.o.weekId ?? (game.live || weeks.at(-1) || 0);
    const [session, entries, block] = await Promise.all([
      sid ? b.getSession(sid) : Promise.resolve(null),
      sid ? b.getEntries(sid) : Promise.resolve([] as EntryView[]),
      b.block(),
    ]);
    if (this.o.weekId && !session) return null;
    const me = b.me();
    const credit = me ? await b.credit(me) : 0n;
    return { game, weeks, session, entries, me, credit, block };
  }

  private async refresh() {
    if (this.gone || this.busy || !this.b) return;
    try {
      const d = await this.load();
      if (this.gone || !d) return;
      this.data = d;
      this.render(false);
    } catch { /* keep showing the last good read; the next poll tries again */ }
  }

  // ------------------------------------------------------------------ rendering

  private compute(): WeekView {
    const d = this.data!;
    return week({ game: d.game, session: d.session, entries: d.entries, me: d.me, now: this.b!.now(), block: d.block, credit: d.credit, currency: this.cur });
  }

  private render(first: boolean) {
    const v = this.compute();
    const d = this.data!;
    const sig = JSON.stringify([v.headline, v.detail, v.steps.map((s) => s.title + s.words), d.entries, d.session, d.credit, d.me, d.weeks, this.o.demo ? this.o.demo.nextSkip(d.session)?.label : 0, this.waitedForAccount()],
      (_k, x) => (typeof x === "bigint" ? x.toString() : x));
    this.view = v;
    if (sig === this.sig) { this.ticker(); return; }
    this.sig = sig;

    const focusKey = (document.activeElement as HTMLElement | null)?.dataset?.focus;
    const phase = d.session?.phase ?? "none";
    const justDrawn = !first && this.lastPhase === "sealed" && phase === "drawn";
    if (!first && this.lastPhase && this.lastPhase !== phase) announce(v.headline);
    this.lastPhase = phase;

    replace(this.main, this.page(v));
    this.ticker();
    this.renderRollCall();
    if (focusKey) this.main.querySelector<HTMLElement>(`[data-focus="${focusKey}"]`)?.focus({ preventScroll: true });
    if (justDrawn) {
      const fig = this.main.querySelector<HTMLElement>(".shake");
      if (fig) {
        // Bring the drum into view first, so the person sees the draw rather than its result.
        const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
        if (!still) for (const b of fig.querySelectorAll<HTMLElement>(".slot.taken .ball, .bench-balls .ball")) b.style.opacity = "0";
        const r = fig.getBoundingClientRect();
        if (r.top < 0 || r.bottom > window.innerHeight) fig.scrollIntoView({ block: "center", behavior: still ? "auto" : "smooth" });
        window.setTimeout(() => void play(fig), 350);
      }
    }
    if (phase === "drawn") void this.openRollCall();
  }

  private page(v: WeekView): HTMLElement {
    const d = this.data!;
    const g = d.game, s = d.session;
    const demo = this.o.demo;
    const canAct = !!demo || this.ctx.inHost;
    const main = v.steps.filter((x) => !x.quiet);
    const quiet = v.steps.filter((x) => x.quiet);
    const teams = this.teams(v);

    return h("div.page.week",
      demo ? this.demoBar(s) : null,
      h("header.week-head",
        h("p.eyebrow", `Game ${g.id}${g.place ? ` · ${g.place}` : ""}`),
        h("h1", g.title),
        h("ul.chips", { "aria-label": "About this game" },
          h("li.chip", g.fee > 0n ? `${money(g.fee, this.cur)} a place` : "Free to play"),
          h("li.chip", `${g.capacity} places`),
          g.teams > 1 ? h("li.chip", `${g.teams} teams`) : null,
          g.personOnly ? h("li.chip.person", "One place per person") : null,
          s ? h("li.chip", `Week ${d.weeks.indexOf(s.id) + 1}`) : null,
        ),
      ),
      h("div.week-grid",
        h("div.week-main",
          h("section.status-card", { "aria-labelledby": "now-title", dataset: { phase: s?.phase ?? "none" } },
            h("p.eyebrow", s ? `Kick-off ${longWhen(s.startsAt)}` : "This week"),
            h("h2#now-title.headline", v.headline),
            h("p.detail", v.detail),
            v.next ? h("p.countdown", h("span.cd-label", v.next.label + " "), h("strong.cd-in", { "data-at": String(v.next.at) }, inWords(v.next.at - this.b!.now())), h("span.cd-at", ` · ${longWhen(v.next.at)}`)) : null,
            main.length || quiet.length
              ? h("div.actions",
                main.map((st, i) => h("button.btn", { type: "button", class: i === 0 ? "primary" : "", "data-focus": `step-${st.id}`, onclick: () => void this.step(st), disabled: !canAct }, st.title)),
                quiet.map((st) => h("button.btn.quiet", { type: "button", "data-focus": `step-${st.id}`, onclick: () => void this.step(st), disabled: !canAct }, st.title)))
              : null,
            !canAct && v.steps.length ? h("p.note", "To enter or change anything, open this game in the Polkadot app. Here you can watch it live.") : null,
          ),
          s && s.phase !== "cancelled" ? h("section.panel.shake-panel", { "aria-labelledby": "court-title" },
            h("div.panel-head",
              h("h2#court-title", s.phase === "drawn" || s.phase === "settled" ? "Who's playing" : "The draw"),
              (s.phase === "drawn" || s.phase === "settled") && s.drawBlock > 0
                ? h("button.btn.quiet.small", { type: "button", "data-focus": "replay", onclick: () => { const f = this.main.querySelector<HTMLElement>(".shake"); if (f) void play(f); } }, "Watch the draw again")
                : null),
            court({ phase: s.phase, places: g.capacity, order: v.order, me: d.me, teams: teams?.map }),
            h("p.legend", h("span.legend-ball", { "aria-hidden": "true" }), "A bigger ball missed more weeks in a row, so it goes ahead of smaller ones.")) : null,
          s ? this.orderPanel(v) : null,
          teams ? this.teamsPanel(teams) : null,
          h("section.panel.rollcall-panel#rollcall", { hidden: true, "aria-labelledby": "rc-title" }),
        ),
        h("aside.week-side", { "aria-label": "More about this week" },
          this.mineCard(v),
          this.promiseCard(v),
          s && s.drawBlock > 0 && (s.phase === "drawn" || s.phase === "settled") ? this.checkCard(s, d.entries) : null,
          this.chatCard(v),
          this.shareCard(v),
        ),
      ),
    );
  }

  private demoBar(s: SessionView | null): HTMLElement {
    const demo = this.o.demo!;
    const next = demo.nextSkip(s);
    return h("div.demo-bar", { role: "region", "aria-label": "Demo controls" },
      h("p", h("strong", "Demo"), " · You're Sam, new to Maria's Tuesday volleyball. € stands in for PAS."),
      h("div.row",
        next ? h("button.btn.small", { type: "button", "data-focus": "skip", onclick: () => { demo.skipTo(next.to); this.sig = ""; void this.refresh(); } }, next.label) : null,
        h("a.btn.quiet.small", { href: "#demo" }, "Start over")));
  }

  private orderPanel(v: WeekView): HTMLElement {
    const s = v.session!;
    if (s.phase === "cancelled") {
      const had = v.order.filter((e) => e.status !== "left" && e.status !== "forfeited");
      return h("section.panel", { "aria-labelledby": "order-title" },
        h("h2#order-title", "Who had entered"),
        h("p.panel-lede", "Every fee went back to its owner to collect, and nobody's missed weeks changed."),
        had.length === 0 ? h("p.empty", "Nobody had entered.") : h("ol.order",
          had.map((e) => h("li.order-row", { class: e.account === v.mine?.account ? "mine" : "" },
            h("span.order-who", h("strong", e.nick), e.account === v.mine?.account ? h("span.you-tag", "You") : null),
            h("span.order-status", { class: "tag st-left" }, "Refunded")))));
    }
    const ranked = s.phase === "drawn" || s.phase === "settled";
    const rows = v.order.filter((e) => ranked ? e.rank > 0 : e.status === "entered");
    const sorted = ranked ? rows : [...rows].sort((a, b) => b.missesBefore - a.missesBefore || a.index - b.index);
    return h("section.panel", { "aria-labelledby": "order-title" },
      h("h2#order-title", ranked ? "Why everyone is where they are" : "Who's entered"),
      ranked && s.drawBlock > 0 ? h("p.panel-lede", `Whoever missed the most weeks in a row goes first. Everyone else is sorted by a ticket made from the hash of block #${s.drawBlock.toLocaleString("en")}, lowest first.`) : null,
      !ranked ? h("p.panel-lede", v.live > v.places && (s.phase === "sealed" || this.b!.now() >= s.closesAt)
        ? `Entries are closed with more than there are places. Whoever missed the most weeks in a row goes first; the sealed Paseo block decides the rest.`
        : v.live > v.places
        ? `More have entered than there are places. When entries close, whoever missed the most weeks in a row goes first; a draw on a Paseo block decides the rest. Entering early changes nothing.`
        : `Everyone who's entered so far fits. Entering early changes nothing: if more enter than fit, the draw decides, with whoever missed out last time first.`) : null,
      sorted.length === 0 ? h("p.empty", "Nobody yet.") : h("ol.order", { class: ranked ? "ranked" : "" },
        sorted.map((e) => {
          const mine = e.account === v.mine?.account;
          const late = ranked && ZERO.test(e.ticket);
          const status = e.status === "in" ? "In" : e.status === "waiting" ? `Waiting` : e.status === "left" ? "Dropped out" : e.status === "forfeited" ? "Dropped out late" : "Entered";
          const why = !ranked ? (e.missesBefore ? `Missed ${e.missesBefore} week${e.missesBefore === 1 ? "" : "s"} running: goes first` : "In the draw")
            : late ? "Joined after the draw, so in arrival order"
            : reason({ key: e.key, misses: e.missesBefore, ticket: e.ticket, rank: e.rank }, v.places);
          return h("li.order-row", { class: [mine ? "mine" : "", `st-${e.status}`].join(" ") },
            ranked ? h("span.order-rank", h("span", { "aria-hidden": "true" }, String(e.rank)), h("span.sr-only", `${ordinal(e.rank)} in the order`)) : null,
            h("span.order-who", h("strong", e.nick), mine ? h("span.you-tag", "You") : null, h("span.order-why", why)),
            h("span.order-misses", h("span.sr-only", `${e.missesBefore} ${e.missesBefore === 1 ? "week" : "weeks"} missed`), ...Array.from({ length: Math.min(e.missesBefore, 4) }, () => h("i", { "aria-hidden": "true" }))),
            ranked && !late ? h("code.ticket", { title: e.ticket }, e.ticket.slice(0, 8)) : null,
            h("span.order-status", { class: `tag st-${e.status}` }, status));
        })),
    );
  }

  private teams(v: WeekView) {
    const s = v.session;
    if (!s || (s.phase !== "drawn" && s.phase !== "settled") || v.game.teams < 2) return null;
    const playing = v.order.filter((e) => e.status === "in");
    if (playing.length < v.game.teams) return null;
    const t = balance(playing.map((e) => ({ id: e.account, level: e.level })), v.game.teams);
    const map = new Map<string, number>();
    t.teams.forEach((team, i) => team.forEach((p) => map.set(p.id, i)));
    const nick = new Map(playing.map((e) => [e.account, e.nick]));
    return { t, map, nick };
  }

  private teamsPanel(x: NonNullable<ReturnType<WeekScreen["teams"]>>): HTMLElement {
    const { t, nick } = x;
    return h("section.panel", { "aria-labelledby": "teams-title" },
      h("h2#teams-title", "Teams"),
      h("p.panel-lede", t.gap === 0 ? "Worked out so the teams are exactly even on everyone's own rating." : `As even as these players allow: the totals differ by ${t.gap}.`),
      h("div.teams", t.teams.map((team, i) => h("div.team", { class: `team-${i}` },
        h("h3", h("span.bib", { "aria-hidden": "true" }), TEAM_NAMES[i] ?? `Team ${i + 1}`, h("span.team-total", h("span.sr-only", "total level "), String(t.totals[i]))),
        h("ul", team.map((p) => h("li", h("span", nick.get(p.id) ?? short(p.id)), h("span.level", { "aria-label": `level ${p.level} of 5` }, "●".repeat(p.level)))))))),
      h("p.note", "Ratings are what each player chose when they entered. The split is an exact search, not a guess, and the same players always give the same teams."),
    );
  }

  private mineCard(v: WeekView): HTMLElement {
    const d = this.data!;
    const s = v.session;
    const e = v.mine;
    const bits: Node[] = [];
    if (!d.me) {
      bits.push(this.ctx.inHost && !this.waitedForAccount()
        ? h("p", { "data-connecting": "" }, "Connecting to your Polkadot account…")
        : h("p", this.ctx.inHost ? "You're watching. Sign in with your Polkadot account to enter or drop out." : "You're watching. Open this game in the Polkadot app to take part."));
    } else if (s?.phase === "cancelled" && e && e.status !== "left" && e.status !== "forfeited") {
      bits.push(h("p.mine-status", "This week was called off, so your fee came back to you to collect."));
    } else if (!e || e.status === "left") {
      bits.push(h("p", s && s.phase !== "settled" && s.phase !== "cancelled" ? "You haven't entered this week." : "Nothing of yours this week."));
    } else {
      const words: Record<string, string> = {
        entered: "You're in the draw.",
        in: "You've got a place.",
        waiting: `You're ${ordinal(v.queuePlace)} on the waiting list.`,
        forfeited: "You dropped out late; your fee went to the court.",
      };
      bits.push(h("p.mine-status", { class: `st-${e.status}` }, words[e.status] ?? ""));
      if (e.paid > 0n && (e.status === "entered" || e.status === "in" || e.status === "waiting")) {
        bits.push(h("p.small", `${money(e.paid, this.cur)} held by the contract. It goes to the organiser only if you play.`));
      }
    }
    if (d.credit > 0n) bits.push(h("p.credit", `${money(d.credit, this.cur)} is waiting for you to collect.`));
    const remindable = s && s.phase !== "cancelled" && e && (e.status === "in" || e.status === "waiting") && this.b!.now() < s.startsAt - 3600;
    return h("section.side-card.mine", { "aria-labelledby": "mine-title" },
      h("h2#mine-title", "You"),
      bits,
      remindable ? h("button.btn.quiet.small", { type: "button", "data-focus": "remind", onclick: () => void this.remindMe(s!) }, this.reminded.has(s!.id) ? "Reminder set" : "Remind me an hour before") : null,
    );
  }

  private promiseCard(v: WeekView): HTMLElement {
    const regulars = Math.max(v.live, v.order.length);
    return h("section.side-card.promise", { "aria-labelledby": "promise-title" },
      h("h2#promise-title", "The fair part"),
      h("p.promise-line", promise(regulars, v.places)),
      h("ul.points",
        h("li", "No race to sign up: everyone who enters before entries close has the same chance."),
        h("li", "Miss out, and you go ahead of everyone who got in, next week and until you play."),
        h("li", v.game.fee > 0n ? "Fees sit in the contract. You only pay for a game you play." : "Nobody can be quietly bumped: the order is on Paseo for anyone to check.")),
    );
  }

  private checkCard(s: SessionView, entries: readonly EntryView[]): HTMLElement {
    const out = h("ul.checks");
    const run = async () => {
      replace(out, h("li", "Checking…"));
      const items: [boolean | null, string][] = [];
      const bh = await this.b!.blockHash(s.drawBlock).catch(() => null);
      if (!s.fromBlockhash) items.push([null, `Block #${s.drawBlock.toLocaleString("en-GB")} was too old to read when the draw ran, so the seed used the newest block hash instead. Still unknowable when entries closed, but say so if it matters.`]);
      else if (bh) items.push([seedOf(bh, s.acc, s.id).toLowerCase() === s.seed.toLowerCase(), `The seed comes from block #${s.drawBlock.toLocaleString("en-GB")}'s hash and the list of entries.`]);
      else items.push([null, `Block #${s.drawBlock.toLocaleString("en-GB")} is too far back for Paseo to show its hash now, so only the tickets can be checked.`]);
      const drawn = entries.filter((e) => e.rank > 0 && !ZERO.test(e.ticket)).sort((a, b) => a.rank - b.rank);
      const ticketsOk = drawn.every((e) => ticketOf(s.seed, e.key as Hex).toLowerCase() === e.ticket.toLowerCase());
      items.push([ticketsOk, `Every ticket is the hash of the seed and that player's key (${drawn.length} checked).`]);
      let orderOk = true;
      for (let i = 1; i < drawn.length; i++) {
        const a = drawn[i - 1], b = drawn[i];
        if (!before({ misses: a.missesBefore, ticket: a.ticket }, { misses: b.missesBefore, ticket: b.ticket })) orderOk = false;
      }
      items.push([orderOk, "The order is most weeks missed first, then lowest ticket."]);
      replace(out, items.map(([ok, text]) => h("li", { class: ok === null ? "na" : ok ? "ok" : "bad" },
        h("span.check-mark", { "aria-hidden": "true" }, ok === null ? "–" : ok ? "✓" : "✗"),
        h("span", h("span.sr-only", ok === null ? "Not checked: " : ok ? "Passed: " : "Failed: "), text))));
      announce(items.every(([ok]) => ok !== false) ? "The draw checks out." : "Something in the draw doesn't match.");
    };
    return h("section.side-card.verify", { "aria-labelledby": "check-title" },
      h("h2#check-title", "Check the draw yourself"),
      h("p.small", "Your device works out every ticket again from what's on Paseo. Nobody, the organiser included, could pick the order."),
      out,
      h("dl.seed", h("dt", "Block"), h("dd", `#${s.drawBlock.toLocaleString("en-GB")}`), h("dt", "Seed"), h("dd", h("code", { title: s.seed }, short(s.seed)))),
      h("button.btn.small", { type: "button", "data-focus": "check", onclick: () => void run() }, "Run the check"),
    );
  }

  private chatCard(v: WeekView): HTMLElement {
    const posts = newPosts(v, emptyMemory(), this.b!.now(), this.cur).slice(-2);
    return h("section.side-card.chat", { "aria-labelledby": "chat-title" },
      h("h2#chat-title", "In your Chats"),
      h("p.small", this.ctx.inHost
        ? "Fair Shake has a room for this game in the Polkadot app's Chats. It posts when something changes, and you can enter, pay, drop out or say you're on your way from there."
        : "In the Polkadot app, Fair Shake keeps a room for this game in Chats, with buttons to enter, pay and drop out. It says things like:"),
      posts.length ? h("ol.bubbles", posts.map((p, i) => h("li.bubble", h("p", p.text), p.actions.length && i === posts.length - 1 ? h("p.bubble-actions", { "aria-label": "Buttons in the chat" }, p.actions.slice(0, 3).map((a) => h("span", a.title))) : null))) : null,
    );
  }

  private shareCard(v: WeekView): HTMLElement {
    const d = this.data!;
    // The demo's game lives only in this tab, so its card shares the demo, not a real game number.
    const link = this.o.demo ? `${SITE_URL}#demo` : `${SITE_URL}#g=${d.game.id}`;
    const past = d.weeks.filter((w) => w !== d.session?.id).slice(-4).reverse();
    return h("section.side-card.share", { "aria-labelledby": "share-title" },
      h("h2#share-title", this.o.demo ? "Share the demo" : "Invite the group"),
      h("p.small", this.o.demo ? "A real game gets its own link to send the group. This one opens the demo." : "Anyone with this link can see the game and, in the Polkadot app, enter."),
      h("div.copy-row", h("code.link", link), h("button.btn.small", { type: "button", "data-focus": "copy", onclick: async () => toast((await copy(link)) ? "Link copied" : "Couldn't copy. Select the link instead.", "info") }, "Copy")),
      !this.o.demo && past.length ? h("nav.weeks", { "aria-label": "Other weeks" }, h("p.small", "Other weeks"), h("ul", past.map((w) => h("li", h("a", { href: `#g=${d.game.id}&w=${w}` }, `Week ${d.weeks.indexOf(w) + 1}`))),
        this.o.weekId ? h("li", h("a", { href: `#g=${d.game.id}` }, "This week")) : null)) : null,
      v.amOrganiser ? h("p.small.org", "You organise this game. Fees for places played come to your Fair Shake account to collect.") : null,
    );
  }

  /** Inside a host with no account after a few seconds: the person isn't signed in. */
  private waitedForAccount(): boolean {
    return !this.data?.me && Date.now() - this.opened > 6000;
  }

  private ticker() {
    if (!this.b) return;
    if (this.ctx.inHost && !this.o.demo && this.waitedForAccount() && this.main.querySelector("[data-connecting]")) { this.sig = ""; this.render(false); return; }
    const now = this.b.now();
    for (const el of this.main.querySelectorAll<HTMLElement>("[data-at]")) el.textContent = inWords(Number(el.dataset.at) - now);
    const v = this.view;
    if (v?.next && now >= v.next.at && !this.busy) { this.sig = ""; void this.refresh(); }
  }

  // ------------------------------------------------------------------ the roll call

  private players(): Set<string> {
    return new Set((this.data?.entries ?? []).filter((e) => e.status === "in").map((e) => e.account));
  }

  private gameDay(): boolean {
    const s = this.data?.session;
    if (!s || s.phase !== "drawn" || !this.b) return false;
    const now = this.b.now();
    return now >= s.startsAt - 3 * 3600 && now < s.startsAt + 2 * 3600;
  }

  private async openRollCall() {
    const s = this.data?.session;
    if (this.o.demo || !this.ctx.inHost || !s || !this.gameDay() || this.rcFor === s.id) return;
    this.rcFor = s.id;
    this.rc = await openRollCall(topicOf(s.id), (data, signer) => {
      this.marks = fold(this.marks, [{ data, signerHex: signer }], this.players());
      this.renderRollCall();
    });
  }

  private renderRollCall() {
    const el = this.main.querySelector<HTMLElement>("#rollcall");
    const d = this.data;
    if (!el || !d || !this.gameDay()) { if (el) el.hidden = true; return; }
    el.hidden = false;
    const playing = d.entries.filter((e) => e.status === "in");
    const mine = playing.some((e) => e.account === d.me);
    const canSay = mine && (!!this.o.demo || !!this.rc);
    const myMark = d.me ? this.marks.get(d.me)?.signal ?? null : null;
    const groups: [string, (m: Mark | undefined) => boolean][] = [
      ["Here", (m) => m?.signal === "here"], ["On the way", (m) => m?.signal === "omw" || m?.signal === "late"],
      ["Can't make it", (m) => m?.signal === "out"], ["Not heard from", (m) => !m],
    ];
    const say = (sig: Signal, eta?: number) => void this.say(sig, eta);
    replace(el,
      h("div.panel-head", h("h2#rc-title", "Game day"), h("span.live-dot", "Live")),
      h("p.panel-lede", "Who's here, who's on the way. Each message is a signed statement on Polkadot's statement store, shared with the others' phones as it's sent, gone after six hours."),
      h("div.rc-groups", groups.map(([title, test]) => {
        const who = playing.filter((e) => test(this.marks.get(e.account)));
        return h("div.rc-group", h("h3", title, h("span.count", String(who.length))),
          h("ul", who.map((e) => {
            const m = this.marks.get(e.account);
            return h("li", { class: e.account === d.me ? "mine" : "" }, e.nick, m?.signal === "late" && m.eta ? h("span.eta", ` · about ${m.eta} min`) : null, m && !m.verified ? h("span.unver", { title: "Sent from a key that isn't this player's own account" }, " · unconfirmed") : null);
          })));
      })),
      canSay ? h("div.rc-say", h("p.small", "Tell the others:"),
        h("div.row",
          h("button.btn.small", { type: "button", "data-focus": "rc-omw", "aria-pressed": String(myMark === "omw"), onclick: () => say("omw") }, SIGNAL_WORDS.omw),
          h("button.btn.small", { type: "button", "data-focus": "rc-late", "aria-pressed": String(myMark === "late"), onclick: () => say("late", 15) }, "Running late, 15 min"),
          h("button.btn.small", { type: "button", "data-focus": "rc-here", "aria-pressed": String(myMark === "here"), onclick: () => say("here") }, SIGNAL_WORDS.here),
          h("button.btn.quiet.small", { type: "button", "data-focus": "rc-out", "aria-pressed": String(myMark === "out"), onclick: () => say("out") }, SIGNAL_WORDS.out)),
        h("p.small", "Can't make it here only tells the others. To give your place to whoever's waiting, use Can't make it above."))
        : mine ? h("p.small", "Open this game in the Polkadot app to tell the others.") : null,
    );
  }

  private async say(signal: Signal, eta?: number) {
    const d = this.data!;
    if (this.o.demo) { this.o.demo.say(signal, eta); toast("Sent to the others", "ok"); return; }
    if (!this.rc || !d.me) return;
    const ok = await this.rc.publish(makePayload(signal, d.me, this.b!.now(), eta), d.me);
    if (ok) {
      this.marks = fold(this.marks, [{ data: makePayload(signal, d.me, this.b!.now(), eta) }], this.players());
      this.renderRollCall();
      toast("Sent to the others", "ok");
    } else toast("That didn't send. Try again in a moment.", "err");
  }

  private async remindMe(s: SessionView) {
    const at = s.startsAt - 3600;
    if (this.o.demo) { this.reminded.add(s.id); toast("In the Polkadot app, this sets a notification for an hour before kick-off.", "info", 5000); this.sig = ""; this.render(false); return; }
    const id = await remind(`${this.data!.game.title} starts in an hour${this.data!.game.place ? ` at ${this.data!.game.place}` : ""}.`, at, `${SITE_URL}#g=${s.gameId}`);
    if (id === null) { toast("The Polkadot app didn't set the reminder. Notifications may be off for Fair Shake.", "err", 5000); return; }
    this.reminded.add(s.id);
    toast("Reminder set for an hour before", "ok");
    this.sig = ""; this.render(false);
  }

  // ------------------------------------------------------------------ steps

  private async step(st: Step) {
    if (st.id === "rollcall") { document.getElementById("rollcall")?.scrollIntoView({ behavior: "smooth", block: "start" }); return; }
    const d = this.data!, s = d.session;
    const b = this.b!;
    const demo = !!this.o.demo;
    let call: Call | null = null;
    let rows: SheetRow[] = [];
    let body: Node | undefined;
    let build: (() => Promise<Call>) | null = null;
    let tone: "primary" | "danger" = "primary";

    switch (st.id) {
      case "enter": {
        const form = await this.enterForm();
        body = form.el;
        rows = [
          { label: "Held by the contract", value: d.game.fee > 0n ? money(d.game.fee, this.cur) : "Nothing, it's free", strong: true },
          { label: "Goes to the organiser", value: "Only if you play" },
          { label: "If you don't get a place", value: d.game.fee > 0n ? "It comes back to you" : "Nothing changes" },
        ];
        const bal = await b.balance().catch(() => null);
        if (bal !== null && !demo) rows.push({ label: "Your Fair Shake account holds", value: money(bal, this.cur) });
        build = async () => {
          const nick = form.nick();
          if (!nick) throw new ChainError("Add the name the others know you by.", "BadInput");
          void this.ctx.store.set("nick", nick);
          const base = { sid: s!.id, nick, level: form.level(), fee: d.game.fee };
          if (!d.game.personOnly) return { fn: "enter", ...base };
          return { fn: "enterAsPerson", ...base, proof: await this.proof() };
        };
        break;
      }
      case "open": {
        const form = this.openForm();
        body = form.el;
        build = async () => ({ fn: "openSession", gameId: d.game.id, ...form.times() });
        break;
      }
      case "collect": call = { fn: "withdraw" }; break;
      case "leave": call = { fn: "leave", sid: s!.id }; rows = [{ label: "What happens", value: st.words }]; break;
      case "close": call = { fn: "close", sid: s!.id }; break;
      case "draw": call = { fn: "draw", sid: s!.id }; break;
      case "settle": call = { fn: "settle", sid: s!.id }; break;
      case "cancel": call = { fn: "cancel", sid: s!.id }; tone = "danger"; break;
    }
    if (!rows.length && st.id !== "open") rows = [{ label: "What happens", value: st.words }];
    const confirm = st.id === "enter" && d.game.fee > 0n ? `Pay ${money(d.game.fee, this.cur)} and enter`
      : st.id === "collect" ? st.title : st.id === "open" ? "Open the week" : st.title;

    this.busy = true;
    const ok = await openSheet({
      title: st.title,
      lede: st.id === "enter" ? undefined : st.words,
      rows: st.id === "enter" || st.id === "leave" ? rows : undefined,
      body,
      note: demo ? "Demo: nothing is signed or sent." : "The Polkadot app asks you to approve it. Paseo fees come from your Fair Shake fee allowance.",
      confirm,
      demo,
      tone,
      run: async (status) => {
        const c = call ?? (await build!());
        if (st.id === "enter" && d.game.personOnly && !demo) status("Asking the Polkadot app for a personhood proof…");
        const p = await b.prepare(c);
        await b.send(p, status);
      },
    });
    this.busy = false;
    if (ok) {
      toast(this.doneWords(st), "ok");
      this.sig = "";
      await this.refresh();
      if (st.id === "enter") void this.ctx.follow(d.game.id);
    }
  }

  private doneWords(st: Step): string {
    switch (st.id) {
      case "enter": return "You're entered";
      case "leave": return "Done: you're out";
      case "close": return "Entries closed";
      case "draw": return "The draw has run";
      case "settle": return "Week settled";
      case "cancel": return "Week called off: fees are back to collect";
      case "collect": return "Collected";
      case "open": return "Next week is open";
      default: return "Done";
    }
  }

  private async proof(): Promise<ProofRequest> {
    if (this.o.demo) {
      return { expectedStatus: 1, proof: "0x00", expectedAlias: demoAlias(this.data!.me!), ringIndex: 0, context: PERSON_CONTEXT, revision: 0, message: this.data!.me! as Hex };
    }
    if (!this.ctx.session) throw new ChainError("Sign in to the Polkadot app first.", "NoAccount");
    const r = await provePerson(this.ctx.session);
    if (!r.ok) throw new ChainError(r.why, "NotAPerson");
    return r.request;
  }

  private async enterForm() {
    const saved = (await this.ctx.store.get<string>("nick")) ?? this.ctx.session?.username ?? (this.o.demo ? "Sam" : "");
    const nick = h("input#f-nick", { type: "text", value: saved, maxLength: 24, autocomplete: "nickname", required: true });
    let level = 3;
    const radios = LEVELS.map((label, i) => h("label.level-opt",
      h("input", { type: "radio", name: "level", value: String(i + 1), checked: i + 1 === level, onchange: () => { level = i + 1; } }),
      h("span", h("strong", String(i + 1)), " ", label)));
    const el = h("div.sheet-form",
      h("label.field", { for: "f-nick" }, h("span.field-label", "Your name, as the others know you"), nick),
      h("fieldset.field", h("legend.field-label", "How do you play?"), h("div.levels", radios), h("p.field-help", "Only used to make the teams even. It shows beside your name in the team split, and like every entry it is public on Paseo.")),
      this.data!.game.personOnly ? h("p.field-help.person", "This game gives one place per person. The Polkadot app proves you're a verified person without saying who you are, and the same person can't enter twice from another account.") : null);
    return { el, nick: () => nick.value.trim(), level: () => level };
  }

  private openForm() {
    const d = this.data!;
    const now = this.b!.now();
    const last = d.session;
    // Same time next week as last time, or tomorrow at 19:00.
    let kick = last ? last.startsAt + 7 * 86400 : 0;
    while (kick && kick < now + 86400) kick += 7 * 86400;
    if (!kick) { const t = new Date((now + 86400) * 1000); t.setHours(19, 0, 0, 0); kick = Math.floor(t.getTime() / 1000); }
    const local = (t: number) => { const x = new Date(t * 1000); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 16); };
    const when = h("input#f-kick", { type: "datetime-local", value: local(kick), required: true });
    const close = h("select#f-close", ["2", "6", "12", "24", "48"].map((v) => h("option", { value: v, selected: v === "24" }, `${v} hours before`)));
    const cut = h("select#f-cut", ["1", "2", "4", "8", "24"].map((v) => h("option", { value: v, selected: v === "4" }, `${v} hours before`)));
    const el = h("div.sheet-form",
      h("label.field", { for: "f-kick" }, h("span.field-label", "Kick-off"), when),
      h("label.field", { for: "f-close" }, h("span.field-label", "Entries close"), close, h("span.field-help", "Then the draw is sealed to a future Paseo block.")),
      h("label.field", { for: "f-cut" }, h("span.field-label", "Free drop-out until"), cut, h("span.field-help", "After this, someone who drops out with nobody waiting pays for their place.")));
    return {
      el,
      times: () => {
        const k = Math.floor(new Date(when.value).getTime() / 1000);
        if (!Number.isFinite(k)) throw new ChainError("Pick when you play.", "BadInput");
        const closesAt = k - Number(close.value) * 3600, cutoff = k - Number(cut.value) * 3600;
        if (closesAt <= this.b!.now() + 60) throw new ChainError("Entries would close before anyone could enter. Pick a later kick-off or an earlier close.", "BadInput");
        if (cutoff < closesAt) throw new ChainError("Free drop-out has to end after entries close.", "BadInput");
        return { closesAt, cutoff, startsAt: k };
      },
    };
  }

  // ------------------------------------------------------------------ error pages

  private notFound() {
    replace(this.main, h("section.page.error-page",
      h("p.eyebrow", "Game link"),
      h("h1", this.o.weekId ? `Game ${this.o.gameId} has no week ${this.o.weekId}` : `There's no game ${this.o.gameId} on Paseo`),
      h("p", "The link may be from another version of Fair Shake, or a number in it may have changed."),
      h("div.row", h("a.btn.primary", { href: "#" }, "Go to the start"), h("a.btn.quiet", { href: "#demo" }, "See how a week works"))));
  }

  private unreachable(e: unknown) {
    console.warn(e);
    replace(this.main, h("section.page.error-page",
      h("p.eyebrow", "Paseo"),
      h("h1", "Paseo isn't answering"),
      h("p", "Fair Shake couldn't read this game just now. Nothing changed. Check your connection, then try again."),
      h("div.row", h("button.btn.primary", { type: "button", onclick: () => void this.start() }, "Try again"), h("a.btn.quiet", { href: "#demo" }, "See the demo meanwhile"))));
  }
}
