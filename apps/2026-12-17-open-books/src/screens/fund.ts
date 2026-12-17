// The fund page: one fund, read from Paseo (or from the demo). Top to bottom: what the fund is and
// who signs; what OpenGov says about its money; the budget sheet; the open requests with each
// curator's mark; what's been settled. Every change goes through the review sheet.

import { h, replace, toast, announce } from "../ui/dom.ts";
import { openSheet, type SheetRow } from "../ui/sheet.ts";
import { budgetSheet, legend, lineRow, type Preview } from "../ui/budget.ts";
import { askProblem, curatorCan, fromTreasury, left, marks, neededFor, openRequests, stateWords, verified, when, NO_LINE, type Fund, type Person, type Request } from "../domain/fund.ts";
import { cash, dollars, parseDollars } from "../domain/money.ts";
import { firstName, nameOf, type Names } from "../domain/names.ts";
import { ChainError, ERROR_WORDS, type Backend, type Call, type Governance } from "../chain/types.ts";
import type { Ctx } from "../app.ts";
import { STAGES, STAGE_NAMES, STAGE_WORDS, VIEWERS, type Demo, type Viewer } from "../demo.ts";

export interface FundOpts { demo?: Demo; address?: string; focus?: number | null }

const REF_WORDS: Record<string, string> = {
  ongoing: "being voted on", approved: "approved", rejected: "rejected", cancelled: "cancelled", timedout: "timed out", killed: "killed", unknown: "in an unknown state",
};

export class FundScreen {
  private b!: Backend;
  private f: Fund | null = null;
  private gov: Governance | null = null;
  private me: string | null = null;
  private person: Person = 255;
  private names: Names = {};
  private stop = false;
  private timer = 0;
  private tab: "open" | "settled" = "open";
  private readAt = 0;
  private stale = false;

  constructor(private main: HTMLElement, private ctx: Ctx, private o: FundOpts) {}

  destroy() { this.stop = true; clearInterval(this.timer); window.removeEventListener("open-books:account", this.onAccount); }

  private onAccount = () => { void this.refresh(); };

  async start() {
    replace(this.main, h("section.page.loading-page", h("p", "Opening the fund's books…")));
    if (this.o.demo) {
      this.b = this.o.demo.chain;
      this.names = this.o.demo.names;
    } else {
      try {
        this.b = await this.ctx.reader(this.o.address!);
      } catch (e) {
        return this.failed(e);
      }
      window.addEventListener("open-books:account", this.onAccount);
      // Signing is connected only on this page, never on the home page.
      if (this.ctx.inHost) void this.ctx.paseo(this.o.address!).then((p) => { this.b = p; void this.refresh(); }).catch(() => undefined);
      void this.ctx.store.get<string[]>("funds").then((l) => {
        const list = Array.isArray(l) ? l : [];
        if (!list.includes(this.o.address!)) void this.ctx.store.set("funds", [...list, this.o.address!].slice(-12));
      }).catch(() => undefined);
    }
    await this.refresh();
    if (!this.o.demo) this.timer = window.setInterval(() => { if (!document.hidden) void this.refresh(true); }, 20_000);
  }

  private failed(e: unknown) {
    const msg = e instanceof ChainError ? e.message : "Paseo didn't answer. Check your connection and try again.";
    replace(this.main, h("section.page.error-page",
      h("p.eyebrow", "Fund"),
      h("h1", "This fund didn't open"),
      h("p", msg),
      h("div.row", h("button.btn.primary", { type: "button", onclick: () => void this.start() }, "Try again"), h("a.btn.quiet", { href: "#demo" }, "See the sample fund")),
    ));
  }

  private async refresh(quiet = false) {
    if (this.stop) return;
    try {
      const f = await this.b.load();
      if (this.stop) return;
      this.f = f;
      this.readAt = Date.now();
      this.stale = false;
      this.me = this.b.me();
      this.render();
      if (this.me && !this.o.demo) void this.b.personOf(this.me).then((p) => { this.person = p; if (!this.stop) this.render(); });
      if (this.o.demo && this.me) this.person = await this.b.personOf(this.me);
      if (!this.gov || !quiet) void this.b.governance(f).then((g) => { this.gov = g; if (!this.stop) this.render(); }).catch(() => undefined);
      if (this.o.focus !== undefined && this.o.focus !== null) {
        const id = this.o.focus;
        this.o.focus = null;
        const r = f.requests.find((x) => x.id === id);
        if (r && r.state !== "open") this.tab = "settled";
        this.render();
        requestAnimationFrame(() => document.getElementById(`req-${id}`)?.scrollIntoView({ block: "center" }));
      }
    } catch (e) {
      if (!this.f) { if (!quiet) this.failed(e); return; }
      // Keep the last figures, and say they may be out of date.
      if (!this.stale) { this.stale = true; this.render(); }
    }
  }

  private name(a: string, cap = false) { return nameOf(a, this.me, this.names, cap); }
  private first(a: string) { return firstName(a, this.me, this.names); }
  private viewerName() { return VIEWERS.find((v) => v.id === this.o.demo?.viewer)?.name ?? "them"; }
  private isCurator() { return !!this.me && !!this.f && this.f.info.curators.includes(this.me); }

  // ------------------------------------------------------------------ render

  private render() {
    const f = this.f;
    if (!f) return;
    const now = this.b.now();
    const open = openRequests(f, now);
    const keepScroll = window.scrollY;
    // On a phone, a request this person can act on comes straight after the fund's name (CSS order), before the budget.
    const mine = !!this.me && open.some((r) => r.payee === this.me || !!curatorCan(f, r, this.me!, now)?.sign);
    const unspent = f.lines.reduce((a, l) => a + left(l), 0n);
    const can = this.available(f);
    replace(this.main,
      this.o.demo ? this.demoBar() : null,
      h("article.page.fund", { class: mine && this.tab === "open" ? "has-mine" : undefined },
        this.head(f),
        h("section.sheet-card", { "aria-labelledby": "budget-h" },
          h("header.section-head",
            h("h2#budget-h", "Budget sheet"),
            // The headline is money that exists: when the fund holds less than the lines have left, lead with what it can pay.
            can < unspent
              ? h("p.totals", h("b.num", dollars(can)), " can be paid now", h("span.totals-sub", `${dollars(unspent)} of ${dollars(f.info.approvedTotal)} not yet spent`))
              : h("p.totals", h("b.num", dollars(unspent)), ` left of ${dollars(f.info.approvedTotal)}`),
          ),
          this.stale ? h("p.stale", { role: "status" },
            `Couldn't reach Paseo just now. These figures are from ${new Date(this.readAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}. `,
            h("button.linkish", { type: "button", onclick: () => void this.refresh() }, "Try again")) : null,
          this.funded(f),
          legend(),
          budgetSheet(f.lines, { curatorLine: f.info.curatorLine }),
          this.money(f),
        ),
        this.requests(f, open, now),
        this.vote(f),
        this.how(f),
      ),
      this.actionBar(f),
    );
    window.scrollTo({ top: keepScroll });
  }

  private demoBar() {
    const d = this.o.demo!;
    return h("aside.demo-bar", { "aria-label": "Sample controls" },
      h("div.demo-row",
        h("p.demo-words", h("b", "Sample. "), d.note ?? STAGE_WORDS[d.stage], " Nothing here touches Paseo."),
        h("label.viewer", h("span", "Viewing as"),
          h("select", { onchange: (e: Event) => { d.view((e.target as HTMLSelectElement).value as Viewer); if (d.note) d.note = "You're trying it yourself."; this.person = 255; void this.refresh(); } },
            VIEWERS.map((v) => h("option", { value: v.id, selected: v.id === d.viewer }, `${v.name} (${v.role})`)))),
      ),
      h("nav.stages", { "aria-label": "Moments in the sample" },
        STAGES.map((s, i) => h("a.stage", { href: s === "start" ? "#demo" : `#demo=${s}`, "aria-current": s === d.stage && !d.note ? "step" : undefined },
          h("span.stage-n", { "aria-hidden": "true" }, `${i + 1}`), STAGE_NAMES[s]))),
    );
  }

  private head(f: Fund) {
    const n = f.info.curators.length;
    const rule = `${f.info.threshold} of ${n} curators sign each payout`;
    return h("header.fund-head",
      h("p.eyebrow", this.o.demo ? "Sample fund" : "Fund on Paseo"),
      h("h1", f.info.name),
      h("p.purpose", f.info.purpose),
      h("ul.curators", { "aria-label": "Curators" },
        f.info.curators.map((c) => h("li.curator", { class: c === this.me ? "me" : undefined }, h("span.avatar", { "aria-hidden": "true" }, firstName(c, null, this.names).slice(0, 1)), this.name(c, true)))),
      h("p.rule", `${rule}. Nobody signs their own payout. `,
        f.info.curatorLine !== NO_LINE ? `Curators are paid only from ${f.lines[f.info.curatorLine]?.name ?? "their line"}. ` : "",
        f.info.peopleOnly ? "Only verified people can sign." : "Test fund: its curators are Paseo test accounts, so signing doesn't require a verified person."),
    );
  }

  private vote(f: Fund) {
    const g = this.gov;
    const box = (cls: string, title: string, ...body: (Node | string | null)[]) => h("section.vote", { class: cls, "aria-labelledby": "vote-h" }, h("h2#vote-h.vote-title", title), ...body);
    if (!g) return box("loading", "Checking OpenGov on Paseo…", h("p", "Looking for the referendum that approved this fund's money."));
    const r = g.noted ?? g.proposals[0] ?? null;
    const spends = g.spends.length ? h("p", `Treasury spend${g.spends.length > 1 ? "s" : ""} to this fund: ${g.spends.map((s) => `#${s.index}${s.amount !== null ? ` for ${dollars(s.amount)}` : ""} (${s.status.toLowerCase()})`).join(", ")}.`) : null;
    const looked = h("p.small", `Checked the newest ${g.looked} of ${g.total.toLocaleString("en-US")} referenda on Paseo Asset Hub${this.o.demo ? " (sample figures)" : ""}.`);
    if (r && r.namesFund) {
      const amount = r.amount !== null ? `${dollars(r.amount)} for this fund's account` : "money for this fund's account";
      const order = r.afterFund === true ? "It was submitted after these budget lines were fixed, so voters saw these lines." : r.afterFund === false ? "It was submitted before this fund existed, so it can't have shown these lines." : "";
      const waiting = r.status === "ongoing" && r.deciding === false;
      const noVotes = r.ayes === 0n && (r.nays ?? 0n) === 0n;
      return box(r.status === "approved" ? "ok" : r.status === "ongoing" ? "live" : "warn",
        `Referendum #${r.index}: ${waiting ? "submitted, not yet up for a vote" : REF_WORDS[r.status]}`,
        h("p", `Its proposal pays ${amount}${r.call ? ` (${r.call})` : ""}. ${order}`),
        waiting ? h("p.small", "Voting starts once someone places its decision deposit. Without one, it times out and pays nothing.") : null,
        r.ayes !== null && !noVotes ? h("p.small", `${r.status === "ongoing" ? "Votes so far" : "Final vote"}: ${r.ayes > (r.nays ?? 0n) ? "more aye than nay" : r.ayes === r.nays ? "aye and nay level" : "more nay than aye"}.`) : r.status === "ongoing" && !waiting ? h("p.small", "No votes yet.") : null,
        spends, looked);
    }
    if (g.noted) {
      return box("warn", `Referendum #${g.noted.index}: ${REF_WORDS[g.noted.status]}`,
        h("p", g.noted.status === "ongoing" ? "A curator noted this referendum, but its proposal doesn't name this fund's account." : "A curator noted this referendum. It has ended, and Paseo keeps only when it ended, not what it proposed, so the page can't confirm it paid this fund."),
        spends, looked);
    }
    return box("none", "No referendum names this fund yet",
      h("p", fromTreasury(f.info) > 0n
        ? `The fund holds money that didn't come from a curator's top-up, but no open referendum on Paseo proposes it.`
        : `Every dollar in it was added by a curator as a top-up, and the page says so below. When a referendum proposes a Treasury spend to this fund, it shows here.`),
      g.error ? h("p.small", g.error) : null, spends, looked);
  }

  /** What the fund can still pay, when that's less than the lines have left: voters should see it before the bars. */
  private available(f: Fund) {
    const held = f.lines.reduce((a, l) => a + l.held, 0n);
    return f.info.balance > held ? f.info.balance - held : 0n;
  }

  private funded(f: Fund) {
    const unspent = f.lines.reduce((a, l) => a + left(l), 0n);
    const can = this.available(f);
    if (can >= unspent) return null;
    return h("p.funded", h("b", `The fund holds ${dollars(f.info.balance)} right now. `),
      can === 0n ? "Curators can't pay any new request until money arrives from OpenGov or a top-up."
        : `New payouts can total ${dollars(can)} until money arrives from OpenGov or a top-up.`);
  }

  private money(f: Fund) {
    const t = fromTreasury(f.info);
    return h("dl.money",
      h("div", h("dt", "In the fund now"), h("dd.num", dollars(f.info.balance))),
      h("div", h("dt", "Paid out"), h("dd.num", dollars(f.info.spentTotal))),
      h("div", h("dt", "Came from OpenGov"), h("dd.num", dollars(t))),
      h("div", h("dt", "Topped up by hand"), h("dd.num", dollars(f.info.toppedUp))),
    );
  }

  private requests(f: Fund, open: Request[], now: number) {
    const settled = f.requests.filter((r) => !(r.state === "open" && now <= r.expiresAt)).slice().reverse();
    const list = this.tab === "open" ? open : settled;
    const pickTab = (t: "open" | "settled", focus = false) => {
      this.tab = t;
      this.render();
      if (focus) (document.querySelector(`[data-focus="tab-${t}"]`) as HTMLElement | null)?.focus();
    };
    const tabs = h("div.tabs", { role: "tablist", "aria-label": "Requests" },
      (["open", "settled"] as const).map((t) => h("button.tab", {
        type: "button", role: "tab", id: `tab-${t}`, "aria-controls": "req-panel",
        "aria-selected": String(this.tab === t), tabindex: this.tab === t ? "0" : "-1", "data-focus": `tab-${t}`,
        onclick: () => pickTab(t),
        onkeydown: (e: KeyboardEvent) => {
          if (e.key === "ArrowRight" || e.key === "ArrowLeft") { e.preventDefault(); pickTab(t === "open" ? "settled" : "open", true); }
          else if (e.key === "Home") { e.preventDefault(); pickTab("open", true); }
          else if (e.key === "End") { e.preventDefault(); pickTab("settled", true); }
        },
      }, t === "open" ? `Waiting (${open.length})` : `Settled (${settled.length})`)));
    return h("section.requests", { "aria-labelledby": "req-h" },
      h("header.section-head", h("h2#req-h", "Requests")),
      tabs,
      h("div#req-panel", { role: "tabpanel", "aria-labelledby": `tab-${this.tab}` },
        list.length
          ? h("ol.req-list", list.map((r) => this.card(f, r, now)))
          : h("p.empty", this.tab === "open" ? "Nothing is waiting for a signature." : "Nothing has been settled yet.")),
    );
  }

  private card(f: Fund, r: Request, now: number) {
    const ms = marks(r, f.info.curators.length);
    const line = f.lines[r.line];
    const can = this.me ? curatorCan(f, r, this.me, now) : null;
    const acts: HTMLElement[] = [];
    const isOpen = r.state === "open" && now <= r.expiresAt;
    const inBar = !!this.me && openRequests(f, now).find((x) => curatorCan(f, x, this.me!, now)?.sign)?.id === r.id;
    if (isOpen && can?.sign) acts.push(h(inBar ? "button.btn.quiet.small" : "button.btn.primary.small", { type: "button", "data-focus": `sign-${r.id}`, onclick: () => void this.sign(r) }, r.signatures + 1 >= r.needed ? `Sign and pay ${dollars(r.amount)}` : "Sign"));
    if (isOpen && can?.refuse) acts.push(h("button.btn.quiet.small", { type: "button", "data-focus": `refuse-${r.id}`, onclick: () => void this.refuse(r) }, "Say no"));
    if (isOpen && this.me === r.payee) acts.push(h("button.btn.quiet.small", { type: "button", onclick: () => void this.simple({ fn: "withdraw", id: r.id }, "Withdraw your request?", `Your request for ${dollars(r.amount)} closes, and the amount goes back on ${line?.name}.`, "Withdraw") }, "Withdraw"));
    if (r.state === "open" && now > r.expiresAt) acts.push(h("button.btn.quiet.small", { type: "button", onclick: () => void this.simple({ fn: "expire", id: r.id }, "Close this expired request?", `It ran out unsigned. Closing it puts ${dollars(r.amount)} back on ${line?.name}. Anyone can close it.`, "Close it") }, "Close it"));
    const why = isOpen && can && !can.sign && can.why && can.why !== "NotCurator" ? h("p.req-why", ERROR_WORDS[can.why] ?? "") : null;
    const who = this.name(r.payee, true);
    return h("li.req", { id: `req-${r.id}`, class: r.state },
      h("div.req-top",
        h("p.req-amount.num", dollars(r.amount)),
        h("p.req-state", { class: r.state }, stateWords(r, now)),
      ),
      h("p.req-who", h("b", who), " asked from ", h("b", line?.name ?? "a line"), ` · ${when(r.askedAt, now)}`),
      h("p.req-purpose", r.purpose),
      r.link ? h("p.req-link", h("a", { href: r.link, target: "_blank", rel: "noopener noreferrer" }, "Read what it's for")) : null,
      h("ul.marks", { "aria-label": "Curators' marks" },
        f.info.curators.map((c, i) => h("li.mark", { class: ms[i] }, h("span.dot", { "aria-hidden": "true" }), `${this.first(c)}: ${ms[i] === "signed" ? "signed" : ms[i] === "refused" ? "said no" : c === r.payee ? "can't sign (it's theirs)" : "not yet"}`))),
      isOpen ? h("p.need", this.needWords(f, r), r.expiresAt > now ? ` Closes ${when(r.expiresAt, now)} if unsigned.` : "", " Curators also get it in the fund's room in Chats, in the Polkadot app.") : null,
      why,
      acts.length ? h("div.req-acts", acts) : null,
    );
  }

  private needWords(f: Fund, r: Request) {
    const n = f.info.curators.length;
    if (r.payeeIsCurator) return `A curator is being paid, so ${r.needed} of the other ${n - 1} sign.`;
    if (r.needed === n && n > f.info.threshold) return `The person asking isn't verified in the Polkadot app, so all ${n} curators sign.`;
    return `${r.needed} of ${n} curators sign.`;
  }

  private how(f: Fund) {
    return h("section.how-fund", { "aria-labelledby": "how-h" },
      h("h2#how-h", "How this fund works"),
      h("ol.steps",
        h("li", "The budget lines were fixed when the fund was made, before its referendum, and nobody can change them."),
        h("li", "Anyone doing the work asks for money from one line, with what it's for. The amount is held on the line at once, so two requests can't spend the same dollars."),
        h("li", `${f.info.threshold} of the ${f.info.curators.length} curators sign. The last signature pays the CASH straight to the person who asked.`),
        h("li", "If the Polkadot app hasn't verified the person asking, every curator has to sign. A curator never signs their own payout, from any of their accounts."),
        h("li", "Every request, signature and no stays on this page for voters to read."),
      ),
      h("p.small", "Fund address: ", h("code", f.info.address)),
    );
  }

  private actionBar(f: Fund) {
    const btns: HTMLElement[] = [];
    // A curator with a request to sign gets that first, in thumb reach; asking moves second.
    const now = this.b.now();
    const toSign = this.me ? openRequests(f, now).find((r) => curatorCan(f, r, this.me!, now)?.sign) : undefined;
    if (toSign) {
      const last = toSign.signatures + 1 >= toSign.needed;
      btns.push(h("button.btn.primary", { type: "button", "data-focus": "sign-bar", onclick: () => void this.sign(toSign) },
        last ? `Sign and pay ${this.first(toSign.payee)} ${dollars(toSign.amount)}` : `Sign ${this.first(toSign.payee)}'s ${dollars(toSign.amount)}`));
      btns.push(h("button.btn.ghost", { type: "button", "data-focus": "ask", onclick: () => void this.ask() }, "Ask to be paid"));
      return h("div.actionbar", btns);
    }
    btns.push(h("button.btn.primary", { type: "button", "data-focus": "ask", onclick: () => void this.ask() }, "Ask to be paid"));
    if (this.isCurator()) {
      btns.push(h("button.btn.ghost", { type: "button", onclick: () => void this.topUp() }, "Add CASH"));
      if (f.info.referendum === null) btns.push(h("button.btn.ghost", { type: "button", onclick: () => void this.noteRef() }, "Note the referendum"));
    }
    return h("div.actionbar", btns);
  }

  // ------------------------------------------------------------------ actions

  /** Outside the app there's no account to sign with: say how to get one. */
  private needAccount(): boolean {
    if (this.me) return false;
    if (this.o.demo) { toast("Pick someone under \"Viewing as\" first: a voter can't ask or sign.", "info"); return true; }
    if (!this.ctx.inHost) {
      void openSheet({
        title: "Open this fund in the Polkadot app",
        lede: "Asking for money and signing happen with your Polkadot app account, so the fund can check who you are. Open this page in the Polkadot app to continue.",
        rows: [{ label: "Link", value: h("code", `${this.ctx.appUrl}#f=${this.f!.info.address}`) }],
        confirm: "Copy the link",
        run: async () => { await navigator.clipboard?.writeText(`${this.ctx.appUrl}#f=${this.f!.info.address}`).catch(() => undefined); },
      });
      return true;
    }
    toast("Sign in with the Polkadot app button in the browser bar, then try again.", "info", 5000);
    return true;
  }

  private send = async (call: Call, status: (s: string) => void) => {
    const p = await this.b.prepare(call);
    await this.b.send(p, status);
    await this.refresh();
  };

  private async ask() {
    if (this.needAccount()) return;
    const f = this.f!;
    const me = this.me!;
    const isCurator = f.info.curators.includes(me);
    const firstLine = isCurator && f.info.curatorLine !== NO_LINE ? f.info.curatorLine : f.lines.findIndex((l) => left(l) > 0n);
    let preview: Preview = { line: Math.max(0, firstLine), amount: 0n };
    const sheetHost = h("div.ask-lines");
    const amount = h("input#ask-amount", { type: "text", inputmode: "decimal", autocomplete: "off", placeholder: "400", "aria-describedby": "ask-hint" }) as HTMLInputElement;
    const purpose = h("textarea#ask-purpose", { rows: 2, maxlength: 160, placeholder: "Two validator workshops in Lagos, 24 and 31 January" }) as HTMLTextAreaElement;
    const link = h("input#ask-link", { type: "url", inputmode: "url", autocomplete: "off", placeholder: "https://…  (optional)" }) as HTMLInputElement;
    const hint = h("p#ask-hint.hint");
    const purposeHint = h("p#purpose-hint.hint");
    let setReady: (ok: boolean) => void = () => undefined;
    const can = this.available(f);
    const count = h("span.count", "0/160");
    const needs = neededFor(f.info.threshold, f.info.curators.length, this.person, isCurator);
    const signers = h("p.signers",
      isCurator ? `You're a curator, so this comes from ${f.lines[f.info.curatorLine]?.name ?? "the curators' line"} and ${needs} of the other ${f.info.curators.length - 1} curators sign.`
        : verified(this.person) ? `The Polkadot app has verified you, so ${needs} of ${f.info.curators.length} curators sign.`
          : this.person === 255 ? `Usually ${f.info.threshold} of ${f.info.curators.length} curators sign. If the Polkadot app hasn't verified you, all ${f.info.curators.length} do.`
            : `The Polkadot app hasn't verified you, so all ${f.info.curators.length} curators sign.`);
    const draw = () => {
      replace(sheetHost, h("ol.budget.compact", f.lines.map((l, i) => (isCurator && i !== f.info.curatorLine) ? null : lineRow(l, i, { preview, curatorLine: f.info.curatorLine, onPick: (j) => { preview = { ...preview, line: j }; draw(); } }))));
      const units = parseDollars(amount.value);
      const l = f.lines[preview.line];
      hint.textContent = !amount.value.trim() ? `Up to ${dollars(left(l))} is left on ${l.name}.`
        : units === null ? "Type an amount in dollars, like 400 or 1,250.50."
          : units > left(l) ? `That's ${dollars(units - left(l))} more than ${l.name} has left.`
            : units > can ? `${l.name} would have ${dollars(left(l) - units)} left, but the fund holds only ${dollars(can)} it can pay right now, so curators can't pay this until more arrives.`
              : `${l.name} would have ${dollars(left(l) - units)} left.`;
      hint.classList.toggle("bad", units !== null && units > left(l) || (!!amount.value.trim() && units === null));
      check();
    };
    const check = () => {
      const units = parseDollars(amount.value);
      const text = purpose.value.trim();
      const why = units === null || units === 0n ? "amount" : askProblem(f, preview.line, units, text, link.value.trim(), isCurator);
      purposeHint.textContent = !text && units ? "Say what it's for, in a line voters can read." : "";
      setReady(!why);
    };
    amount.addEventListener("input", () => { preview = { ...preview, amount: parseDollars(amount.value) ?? 0n }; draw(); });
    purpose.addEventListener("input", () => { count.textContent = `${new TextEncoder().encode(purpose.value).length}/160`; check(); });
    link.addEventListener("input", check);
    draw();
    const body = h("div.ask-form",
      h("div.field", h("label", { for: "ask-amount" }, "How much, in dollars (CASH)"), h("div.money-input", h("span", { "aria-hidden": "true" }, "$"), amount), hint),
      h("div.field", h("label", { for: "ask-purpose" }, "What it's for ", count), purpose, purposeHint),
      h("fieldset.field", h("legend", "From which line"), sheetHost),
      h("div.field", h("label", { for: "ask-link" }, "A link voters can read (optional)"), link),
      signers,
    );
    const sent = await openSheet({
      title: "Ask to be paid",
      lede: "Curators see your request in the Polkadot app and sign it there or here. The amount is held on the line until they do, or for 30 days.",
      body, confirm: "Ask", demo: !!this.o.demo,
      ready: (set) => { setReady = set; check(); },
      run: async (status) => {
        const units = parseDollars(amount.value);
        if (units === null) throw new ChainError("Type the amount in dollars, like 400.", "BadRequest");
        const why = askProblem(f, preview.line, units, purpose.value.trim(), link.value.trim(), isCurator);
        if (why) throw new ChainError(why === "BadRequest" && !purpose.value.trim() ? "Say what the money is for, in a line voters can read." : ERROR_WORDS[why] ?? why, why);
        await this.send({ fn: "ask", line: preview.line, amount: units, purpose: purpose.value.trim(), link: link.value.trim() }, status);
        toast(`Asked for ${dollars(units)} from ${f.lines[preview.line].name}. The curators get it in the fund's room in Chats.`, "ok");
      },
    });
    this.tab = "open";
    this.render();
    if (!sent) return;
    if (this.o.demo) this.o.demo.note = `You asked as ${this.viewerName()}. Pick a curator under "Viewing as" to sign it.`;
    this.render();
    const mine = this.f!.requests.filter((r) => r.payee === me).at(-1);
    if (mine) requestAnimationFrame(() => document.getElementById(`req-${mine.id}`)?.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }));
  }

  private async sign(r: Request) {
    if (this.needAccount()) return;
    const f = this.f!;
    const l = f.lines[r.line];
    const last = r.signatures + 1 >= r.needed;
    const rows: SheetRow[] = [
      { label: last ? "Pays" : "For", value: `${dollars(r.amount)} to ${this.name(r.payee, true)}`, strong: true },
      { label: "From", value: `${l.name}, which has ${dollars(left(l))} left after the requests waiting` },
      { label: "What for", value: r.purpose },
      { label: "Signatures", value: last ? `${r.signatures + 1} of ${r.needed}, with yours: this pays it` : `${r.signatures + 1} of ${r.needed}, with yours` },
    ];
    if (last) rows.push({ label: "Moves", value: `${cash(r.amount)} from the fund to ${this.first(r.payee)}` });
    if (last && f.info.balance < r.amount) rows.push({ label: "Not yet", value: `The fund holds ${dollars(f.info.balance)}, so this signature would be refused until more money arrives. Nothing would be sent.`, strong: true });
    await openSheet({
      title: last ? `Sign and pay ${dollars(r.amount)}?` : `Sign ${this.first(r.payee)}'s request?`,
      lede: last ? "Yours is the last signature needed, so the money moves as soon as Paseo confirms it. It can't be undone." : `After yours, ${r.needed - r.signatures - 1} more signature${r.needed - r.signatures - 1 === 1 ? "" : "s"} will pay it.`,
      rows, confirm: last ? `Sign and pay ${dollars(r.amount)}` : "Sign", demo: !!this.o.demo,
      run: async (status) => {
        await this.send({ fn: "sign", id: r.id }, status);
        toast(last ? `Paid ${dollars(r.amount)} to ${this.first(r.payee)}` : "Signed", "ok");
        announce(last ? "Paid." : "Signed.");
      },
    }).then((done) => {
      if (!done || !this.o.demo) return;
      this.o.demo.note = last ? `You signed as ${this.viewerName()}, and it paid ${this.first(r.payee)}.` : `You signed as ${this.viewerName()}. Pick another curator under "Viewing as" to add the signature that pays.`;
      this.render();
    });
  }

  private refuse(r: Request) {
    return this.simple({ fn: "refuse", id: r.id }, `Say no to ${this.first(r.payee)}'s request?`, `Other curators can still sign it unless too many say no. If it closes, ${dollars(r.amount)} goes back on ${this.f!.lines[r.line].name}.`, "Say no", "danger");
  }

  private async simple(call: Call, title: string, lede: string, confirm: string, tone: "primary" | "danger" = "primary") {
    if (this.needAccount()) return;
    await openSheet({ title, lede, confirm, tone, demo: !!this.o.demo, run: (status) => this.send(call, status) });
  }

  private async topUp() {
    if (this.needAccount()) return;
    const amount = h("input#top-amount", { type: "text", inputmode: "decimal", autocomplete: "off", placeholder: "1,000" }) as HTMLInputElement;
    const held = await this.b.balance().catch(() => null);
    await openSheet({
      title: "Add CASH to the fund",
      lede: "For a test fund, or while a treasury spend is on its way. The page labels this money as topped up by hand, apart from money that came from OpenGov.",
      body: h("div.field", h("label", { for: "top-amount" }, "How much, in dollars (CASH)"), h("div.money-input", h("span", { "aria-hidden": "true" }, "$"), amount), held !== null ? h("p.hint", `You hold ${dollars(held)}.`) : null),
      note: this.o.demo ? undefined : "Two approvals in the Polkadot app: one lets the fund take the CASH, the second adds it.",
      confirm: "Add it", demo: !!this.o.demo,
      run: async (status) => {
        const units = parseDollars(amount.value);
        if (units === null) throw new ChainError("Type the amount in dollars, like 1000.", "BadRequest");
        await this.send({ fn: "topUp", amount: units }, status);
        toast(`Added ${dollars(units)}`, "ok");
      },
    });
  }

  private async noteRef() {
    if (this.needAccount()) return;
    const idx = h("input#ref-index", { type: "text", inputmode: "numeric", autocomplete: "off", placeholder: "2318" }) as HTMLInputElement;
    await openSheet({
      title: "Note the referendum",
      lede: "The number of the referendum that approved this fund's money. The page then checks it on Paseo for everyone. It can be noted once.",
      body: h("div.field", h("label", { for: "ref-index" }, "Referendum number"), idx),
      confirm: "Note it", demo: !!this.o.demo,
      run: async (status) => {
        const n = Number(idx.value.trim().replace(/^#/, ""));
        if (!Number.isInteger(n) || n < 0 || n > 4_294_967_295) throw new ChainError("Type the referendum's number, like 2318.", "BadRequest");
        await this.send({ fn: "noteReferendum", index: n }, status);
        this.gov = null;
        await this.refresh();
      },
    });
  }
}
