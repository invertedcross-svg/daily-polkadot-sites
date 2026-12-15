// The draw page. Everything on it is worked out from the chain plus the invite key: who's in,
// what each person has done, and what you can do next. It refreshes on its own and never
// throws away a bid you are in the middle of editing.

import { h, replace, toast, announce, withSkeleton } from "../ui/dom.ts";
import { plan, type Stamp } from "../ui/plan.ts";
import { Ribbon } from "../ui/ribbon.ts";
import { openSheet, pas } from "../ui/sheet.ts";
import * as money from "../domain/money.ts";
import { evenSplit } from "../domain/fair.ts";
import { deriveKeys, openMeta, openName, packName, packBid, openBid, packPresence, openPresence, toHex, fromHex, b64url, fromB64url, LIMITS, type DrawKeys, type Meta, type Bid, type PresenceState } from "../domain/codec.ts";
import { settle, type Settlement } from "../domain/settle.ts";
import { deriveView, until, type View } from "../state/view.ts";
import { keccak256 } from "../chain/hash.ts";
import { signInvite } from "../chain/gate.ts";
import { ChainError, type Backend, type Call, type DrawView, type Hex, type MemberView } from "../chain/types.ts";
import { SITE_URL, openSite, openLive, canNotify, remind, type Live, type Store } from "../chain/host.ts";
import { ARRIVALS_LABEL } from "../chain/arrivals.ts";
import type { FakeChain } from "../chain/fake.ts";
import type { Ctx } from "../app.ts";
import { when, stepper, initials, copy } from "./common.ts";

export interface DrawOpts {
  backend: Backend | null;
  id: number;
  key: Uint8Array;
  store: Store;
  me: string | null;
  demo: boolean;
  canSign: boolean;
}

interface LocalBid { ct: Hex; values: number[]; cap: number | null }
const ZERO = /^0x0*$/;
const PERIOD = { month: "a month", week: "a week", stay: "in total" } as const;
const DEADLINES = [{ label: "1 more day", secs: 86400 }, { label: "3 more days", secs: 3 * 86400 }, { label: "A week", secs: 7 * 86400 }];

export class DrawScreen {
  private b!: Backend;
  private keys!: DrawKeys;
  private me: string | null;
  private d: DrawView | null = null;
  private members: MemberView[] = [];
  private meta: Meta | null = null;
  private names = new Map<string, string>();
  private bids: (Bid | null)[] | null = null;
  private result: Settlement | null = null;
  private resultHash: Hex | null = null;
  private resultRound = -1;
  private local: LocalBid[] = [];
  private presence = new Map<string, { state: PresenceState; at: number }>();
  private live: Live | null = null;
  private ribbon: Ribbon | null = null;
  private ribbonKey = "";
  private draftValues: number[] | null = null;
  private editing = false;
  private focusRoom: number | null = null;
  private sig = "";
  private view: View | null = null;
  private alive = true;
  private timers: number[] = [];
  private offs: (() => void)[] = [];
  private notify = false;
  private shell: { head: HTMLElement; plan: HTMLElement; panel: HTMLElement; people: HTMLElement; result: HTMLElement; invite: HTMLElement } | null = null;

  constructor(private main: HTMLElement, private ctx: Ctx, private o: DrawOpts) {
    this.me = o.me;
  }

  destroy() {
    this.alive = false;
    for (const t of this.timers) clearInterval(t);
    for (const f of this.offs) f();
    this.live?.close();
  }

  // ------------------------------------------------------------ loading

  async start() {
    await withSkeleton(this.open(), () => replace(this.main, skeleton()));
  }

  private async open() {
    try {
      this.keys = await deriveKeys(this.o.key);
      this.b = this.o.backend ?? (await this.ctx.paseo());
    } catch (e) {
      return this.fail("Paseo can't be reached right now", e instanceof Error ? e.message : "Check your connection.", true);
    }
    this.me = this.o.me ?? this.b.me();
    try {
      this.d = await this.b.getDraw(this.o.id);
    } catch (e) {
      return this.fail("Paseo can't be reached right now", e instanceof Error ? e.message : "", true);
    }
    if (!this.d) return this.fail("There's no draw with this number", "The link points to a draw that doesn't exist on Paseo. Ask for a fresh link.");
    this.meta = await openMeta(this.keys, this.d.meta);
    if (!this.meta) return this.fail("This link's key doesn't open this draw", "The draw exists, but the key in your link can't read it. Ask for the link again, copied whole.");
    if (!this.o.demo) await this.ctx.save({ id: this.o.id, k: b64url(this.o.key), title: this.meta.title, at: Date.now() });
    await this.refresh(true);

    if (this.o.demo) {
      const fake = this.b as FakeChain;
      this.offs.push(fake.onChange(() => void this.refresh()));
      this.demoPresence();
    } else {
      this.timers.push(window.setInterval(() => { if (document.visibilityState === "visible") void this.refresh(); }, 7000));
      const onAcct = () => { this.me = this.b.me(); this.sig = ""; void this.refresh(); };
      window.addEventListener("room-draw:account", onAcct);
      this.offs.push(() => window.removeEventListener("room-draw:account", onAcct));
      if (this.ctx.inHost) {
        this.notify = await canNotify();
        void this.startLive();
      }
    }
    this.timers.push(window.setInterval(() => this.tickClock(), 20_000));
  }

  private fail(title: string, detail: string, retry = false) {
    replace(this.main, h("section.page.error-page",
      h("p.eyebrow", `Draw ${this.o.id}`),
      h("h1", title),
      detail ? h("p", detail) : null,
      h("div.row",
        retry ? h("button.btn.primary", { type: "button", onclick: () => void this.start() }, "Try again") : null,
        h("a.btn.quiet", { href: "#" }, "Go to the start")),
    ));
  }

  private async refresh(first = false) {
    if (!this.alive) return;
    try {
      const [d, members] = await Promise.all([this.b.getDraw(this.o.id), this.b.getMembers(this.o.id)]);
      if (!d) return;
      this.d = d;
      this.members = members;
      if (this.o.backend == null) this.me = this.b.me();
      await Promise.all(members.map(async (m) => {
        const k = m.who + toHex(m.name);
        if (!this.names.has(k)) this.names.set(k, (await openName(this.keys, m.who, m.name)) ?? "Someone");
      }));
      this.local = this.me ? (await this.o.store.get<LocalBid[]>(this.localKey())) ?? [] : [];
      if (d.revealedCount === d.rooms && members.length === d.rooms && this.resultRound !== d.round) {
        this.bids = await Promise.all(members.map((m) => openBid(this.keys, this.o.id, d.round, m.who, m.bid)));
        this.result = settle({ drawId: this.o.id, round: d.round, meta: this.meta!, members: members.map((m, i) => ({ who: m.who, bid: this.bids![i] ?? null })) });
        this.resultHash = keccak256(new TextEncoder().encode(this.result.text));
        this.resultRound = d.round;
      } else if (d.revealedCount < d.rooms) {
        this.result = null; this.bids = null; this.resultRound = -1;
      }
    } catch (e) {
      if (first) throw e;
      return; // keep showing the last good state; the next poll tries again
    }
    const sig = JSON.stringify([this.d!.phase, this.d!.round, this.d!.sealBy, this.d!.revealBy, this.me, this.local.length, this.members.map((m) => [m.who, m.hasSealed, m.revealed, m.agreed, toHex(m.name)]), this.editing]);
    if (sig === this.sig) { this.paintPeople(); return; }
    const was = this.view?.action;
    this.sig = sig;
    this.paint();
    if (!first && this.view && was !== this.view.action) announce(this.view.headline);
  }

  private localKey() { return `bid:${this.o.id}:${this.d?.round ?? 0}:${this.me}`; }
  private name(m: MemberView) { return this.names.get(m.who + toHex(m.name)) ?? "Someone"; }
  private mine() { return this.me ? this.members.find((m) => m.who === this.me) ?? null : null; }

  // ------------------------------------------------------------ painting

  private paint() {
    const d = this.d!, meta = this.meta!;
    this.view = deriveView({
      phase: d.phase, rooms: d.rooms, round: d.round, host: d.host, sealBy: d.sealBy, revealBy: d.revealBy, now: this.b.now(), me: this.me,
      people: this.members.map((m) => ({
        who: m.who, name: this.name(m), hasSealed: m.hasSealed, revealed: m.revealed, agreed: !ZERO.test(m.agreed),
        disagreed: !ZERO.test(m.agreed) && !!this.resultHash && m.agreed !== this.resultHash,
      })),
      hasLocalBid: this.local.length > 0,
      canSign: this.o.canSign && !!this.me,
    });
    if (!this.shell) this.layout();
    const s = this.shell!;
    const v = this.view;

    const tripLink = meta.arrivals
      ? h("button.link", { type: "button", onclick: () => void openSite(ARRIVALS_LABEL, `#b=${meta.arrivals}`) }, "Trip board on Arrivals")
      : null;
    replace(s.head,
      h("p.eyebrow", this.o.demo ? "Demo draw" : `Draw ${this.o.id}${d.round ? ` · round ${d.round + 1}` : ""}`),
      h("h1.display.small.draw-title", meta.title),
      h("p.draw-meta",
        h("span", h("strong", money.fmt(meta.rent, meta.currency)), ` ${PERIOD[meta.period]}`),
        h("span", `${meta.rooms.length} rooms`),
        h("span", `${this.members.length} of ${d.rooms} in`),
        tripLink),
      stepper(v.steps),
    );
    this.paintPlan();
    this.paintPanel();
    this.paintPeople();
    this.paintResult();
    this.paintInvite();
  }

  private layout() {
    const head = h("header.draw-head");
    const planBox = h("div.plan-box");
    const panel = h("section.panel", { "aria-labelledby": "panel-h" });
    const people = h("section.people", { "aria-labelledby": "people-h" });
    const result = h("section.result-box");
    const invite = h("div.invite-box");
    replace(this.main, h("div.page.draw",
      head,
      h("div.draw-grid",
        h("div.draw-main", planBox, result, people),
        h("div.draw-side", invite, panel)),
    ));
    this.shell = { head, plan: planBox, panel, people, result, invite };
  }

  private paintPlan() {
    const meta = this.meta!;
    let stamps: (Stamp | null)[] | undefined;
    let values: string[] | undefined;
    if (this.result) {
      stamps = meta.rooms.map((_, room) => {
        const i = this.result!.placements.findIndex((p) => p.room === room);
        const m = this.members[i];
        return m ? { person: this.name(m), price: money.fmt(this.result!.prices[room]!, meta.currency, { whole: true }), mine: m.who === this.me } : null;
      });
    } else {
      const vals = this.draftValues ?? this.local.at(-1)?.values ?? null;
      if (vals && this.mine()) values = vals.map((x) => money.fmt(x, meta.currency, { whole: true }));
    }
    const label = this.result
      ? `Floor plan with the result: ${meta.rooms.map((r, i) => `${r.name}, ${stamps?.[i]?.person ?? "nobody"}, ${stamps?.[i]?.price ?? ""}`).join("; ")}`
      : `Floor plan of ${meta.title}: ${meta.rooms.map((r) => r.name).join(", ")}`;
    replace(this.shell!.plan, plan({ rooms: meta.rooms, stamps, values, focus: this.focusRoom, label, animate: !!this.result && !this.shell!.plan.dataset.revealed }));
    if (this.result) this.shell!.plan.dataset.revealed = "1";
    else delete this.shell!.plan.dataset.revealed;
  }

  private paintPanel() {
    const v = this.view!;
    const d = this.d!;
    const panel = this.shell!.panel;
    const deadline = v.deadline
      ? h("p.deadline", { dataset: { at: String(v.deadline.at) } }, h("span.deadline-label", `${v.deadline.label} ${until(v.deadline.at, this.b.now())}`), h("span.deadline-when", when(v.deadline.at)))
      : null;
    const body: (Node | null)[] = [];
    switch (v.action) {
      case "join": body.push(this.joinForm()); break;
      case "open-in-app": body.push(h("div.callout", h("p", "Joining and bidding happen in the Polkadot app, where you sign with your own account. Open this same link there."),
        h("div.row", h("button.btn.ghost", { type: "button", onclick: async () => toast((await copy(location.href)) ? "Link copied" : "Couldn't copy. Copy it from the address bar.", "info") }, "Copy the link"), h("a.btn.quiet", { href: "#demo" }, "See the demo")))); break;
      case "bid": body.push(this.bidEditor()); break;
      case "change-bid": body.push(this.editing ? this.bidEditor() : this.sealedSummary()); break;
      case "reveal": body.push(h("button.btn.primary.big.wide", { type: "button", "data-act": "reveal", onclick: () => void this.reveal() }, "Reveal my bid")); break;
      case "agree": body.push(h("div.row.wrap",
        h("button.btn.primary.big", { type: "button", "data-act": "agree", onclick: () => void this.agree() }, "Sign the result"),
        h("button.btn.quiet", { type: "button", "data-act": "object", onclick: () => void this.object() }, "Object"))); break;
      case "reopen": case "extend": body.push(this.deadlinePicker(v.action)); break;
      case "wait": if (v.waitingOn.length) body.push(h("p.hint", "This page updates by itself.")); break;
      default: break;
    }
    const m = this.mine();
    if (m && d.phase === "sealing" && m.who !== d.host) body.push(h("button.link.subtle", { type: "button", onclick: () => void this.leave() }, "Leave this draw"));
    if (m && d.phase === "sealing" && this.notify && !this.o.demo) body.push(h("button.link", { type: "button", onclick: () => void this.remindMe() }, "Remind me before bids close"));
    if (m?.who === d.host && d.phase === "sealing") body.push(this.hostTools());

    replace(panel,
      h("h2#panel-h.panel-title", v.headline),
      h("p.panel-detail", v.detail),
      deadline,
      ...body,
    );
  }

  private tickClock() {
    const el = this.shell?.panel.querySelector<HTMLElement>(".deadline");
    if (!el || !this.view?.deadline) return;
    const at = Number(el.dataset.at);
    const label = el.querySelector(".deadline-label");
    if (label) label.textContent = `${this.view.deadline.label} ${until(at, this.b.now())}`;
    if (at <= this.b.now()) { this.sig = ""; void this.refresh(); }
  }

  // ------------------------------------------------------------ people

  private paintPeople() {
    if (!this.shell || !this.d) return;
    const d = this.d;
    const now = Date.now() / 1000;
    const rows = this.members.map((m, i) => {
      const room = this.result?.placements[i]?.room;
      const p = this.presence.get(m.who);
      const here = !!p && now - p.at < 75;
      const status = !ZERO.test(m.agreed) ? "Signed" : m.revealed ? "Revealed" : m.hasSealed ? "Sealed" : here && p!.state === "bidding" ? "Bidding now" : "Joined";
      const you = m.who === this.me;
      return h("li.person", { class: room != null ? `t${room % 8}` : undefined },
        h("span.avatar", { "aria-hidden": "true" }, initials(this.name(m)), here ? h("span.here") : null),
        h("span.person-name", this.name(m), you ? h("span.badge", "you") : null, m.who === d.host ? h("span.badge.host", "host") : null),
        h("span.person-status", { dataset: { s: status.toLowerCase().replace(/\s/g, "-") } }, status, here ? h("span.sr-only", ", here now") : null),
        this.mine()?.who === d.host && !you && d.phase === "sealing"
          ? h("button.icon-btn.remove", { type: "button", "aria-label": `Remove ${this.name(m)} from the draw`, onclick: () => void this.remove(m) }, "×") : null,
      );
    });
    const empty = Array.from({ length: Math.max(0, d.rooms - this.members.length) }, () =>
      h("li.person.empty", h("span.avatar", { "aria-hidden": "true" }, "?"), h("span.person-name", "Free room"), h("span.person-status", "Waiting for someone to join")));
    replace(this.shell.people, h("h2#people-h.section-title.small", "Who's in"), h("ul.people-list", rows, empty));
  }

  // ------------------------------------------------------------ the result

  private paintResult() {
    const box = this.shell!.result;
    const r = this.result, meta = this.meta!;
    if (!r) { replace(box); box.hidden = true; return; }
    box.hidden = false;
    const f = (x: number, sign = false) => money.fmt(x, meta.currency, { sign });
    const i = this.members.findIndex((m) => m.who === this.me);
    const mine = i >= 0 ? r.placements[i]! : null;
    const signed = this.members.filter((m) => !ZERO.test(m.agreed)).length;
    const odd = this.members.filter((m) => !ZERO.test(m.agreed) && m.agreed !== this.resultHash).map((m) => this.name(m));

    const you = mine ? h("div.you-card",
      h("p.you-line", "You get the ", h("strong", meta.rooms[mine.room]!.name), " for ", h("strong.price", f(mine.price)), ` ${PERIOD[meta.period]}.`),
      h("p", mine.surplus >= 0
        ? `You said it was worth ${f(mine.value)} to you, so you come out ${f(mine.surplus)} ahead of your own valuation.`
        : `You said it was worth ${f(mine.value)} to you. Your budget limit or an unreadable bid moved the price above that.`),
      h("h3.small-title", "Every other room, at its price"),
      h("ul.compare", meta.rooms.map((room, k) => k === mine.room ? null : h("li",
        h("span", room.name, " at ", f(r.prices[k]!)),
        h("span.compare-v", { dataset: { tone: mine.margin[k]! > 0 ? "good" : "even" } }, mine.margin[k]! > 0 ? `${f(mine.margin[k]!)} worse for you` : "the same for you")))),
      h("p.hint", "By your own numbers, no room is a better deal for you than yours. That holds for everyone."),
    ) : null;

    const total = r.prices.reduce((a, b) => a + b, 0);
    replace(box,
      h("h2.section-title.small", "The result"),
      you ?? h("p", "Each room's person and price is on the plan above."),
      h("table.prices",
        h("caption.sr-only", "Rooms, who gets them and what they pay"),
        h("thead", h("tr", h("th", { scope: "col" }, "Room"), h("th", { scope: "col" }, "Who"), h("th.num", { scope: "col" }, "Pays"))),
        h("tbody", meta.rooms.map((room, k) => {
          const pi = r.placements.findIndex((p) => p.room === k);
          const m = this.members[pi];
          return h("tr", { class: `t${k % 8}` }, h("td", room.name), h("td", m ? this.name(m) : "—"), h("td.num", f(r.prices[k]!)));
        })),
        h("tfoot", h("tr", h("th", { scope: "row", colSpan: 2 }, "Total"), h("td.num", f(total), total === meta.rent ? h("span.ok", " ✓ the rent") : null))),
      ),
      r.capsIgnored ? h("p.notice", "Not every budget limit could be met at fair prices, so limits were set aside for everyone. Anyone can object instead of signing.") : null,
      ...r.placements.filter((p) => p.bidCounted === "even").map((p) => h("p.notice", `${this.name(this.members.find((m) => m.who === p.who)!)}'s bid couldn't be read, so it counted as an even split.`)),
      h("div.proof",
        h("p", `Each phone works this out on its own from the revealed bids. ${signed} of ${this.d!.rooms} ${signed === 1 ? "has" : "have"} signed the same result.`),
        h("p.mono", { title: this.resultHash ?? "" }, `This phone's fingerprint: ${this.resultHash?.slice(0, 10)}…${this.resultHash?.slice(-6)}`),
        odd.length ? h("p.notice.err", `${odd.join(" and ")} signed a different result.`) : null,
      ),
    );
  }

  // ------------------------------------------------------------ invite

  private paintInvite() {
    const box = this.shell!.invite;
    const d = this.d!;
    const m = this.mine();
    if (!m || d.phase !== "sealing" || this.members.length >= d.rooms) { box.replaceChildren(); box.hidden = true; return; }
    box.hidden = false;
    const link = this.o.demo ? `${SITE_URL}#demo` : `${SITE_URL}#d=${this.o.id}&k=${b64url(this.o.key)}`;
    const input = h("input.invite-link", { type: "text", readonly: true, value: link, "aria-label": "Invite link", onfocus: (e: Event) => (e.target as HTMLInputElement).select() });
    const share = typeof navigator.share === "function"
      ? h("button.btn.ghost", { type: "button", onclick: () => void navigator.share({ title: this.meta!.title, text: `Join the room draw for ${this.meta!.title}`, url: link }).catch(() => {}) }, "Share")
      : null;
    replace(box, h("div.invite",
      h("h2.small-title", `Invite ${d.rooms - this.members.length === 1 ? "one more person" : `${d.rooms - this.members.length} more people`}`),
      h("div.row.tight", input, h("button.btn.primary", { type: "button", onclick: async () => toast((await copy(link)) ? "Invite link copied" : "Couldn't copy. Select the link and copy it.", "ok") }, "Copy"), share),
      h("p.hint", "Send it privately. Anyone with the link can read the draw and take a free room."),
    ));
  }

  // ------------------------------------------------------------ forms

  private joinForm() {
    const input = h("input#join-name", { type: "text", maxLength: LIMITS.name, autocomplete: "nickname", required: true, value: this.o.demo ? "Alex" : this.ctx.session?.username ?? "" });
    void this.ctx.store.get<string>("name").then((n) => { if (n && !input.value) input.value = n; });
    const form = h("form.join", { onsubmit: (e: Event) => { e.preventDefault(); void this.join(input.value); } },
      h("label", { htmlFor: "join-name" }, "Your name in this draw"),
      input,
      h("button.btn.primary.big.wide", { type: "submit", "data-act": "join" }, "Join the draw"),
      h("p.hint", "Joining gives you a place in the bidding. Which room you get is decided at the end."));
    return form;
  }

  private bidEditor() {
    const meta = this.meta!, d = this.d!;
    const key = `${d.round}`;
    if (!this.ribbon || this.ribbonKey !== key) {
      const last = this.local.at(-1);
      const start = this.draftValues ?? last?.values ?? evenSplit(meta.rent, meta.rooms.length);
      this.draftValues = start.slice();
      this.ribbon = new Ribbon({
        rooms: meta.rooms, rent: meta.rent, currency: meta.currency, values: start, cap: last?.cap ?? null,
        onChange: (values) => { this.draftValues = values; this.paintPlan(); this.ping("bidding"); },
        onFocusRoom: (room) => { this.focusRoom = room; this.paintPlan(); },
      });
      this.ribbonKey = key;
    }
    return h("div.bid",
      this.ribbon.el,
      h("div.row.wrap.bid-actions",
        h("button.btn.primary.big", { type: "button", "data-act": "review", onclick: () => void this.reviewBid() }, this.view?.action === "change-bid" ? "Review and seal again" : "Review and seal"),
        this.editing ? h("button.btn.quiet", { type: "button", onclick: () => { this.editing = false; this.sig = ""; void this.refresh(); } }, "Keep my sealed bid") : null),
      h("details.explain", h("summary", "How should I bid?"),
        h("p", "Split the rent the way that feels right to you, as if you didn't know who would get which room. Bid honestly: the result is always fair by your own numbers, so shading your amounts rarely helps and can land you a room you like less."),
        h("p", "If you'd be equally happy in any room at these amounts, you've got it right.")),
    );
  }

  private sealedSummary() {
    const meta = this.meta!;
    const last = this.local.at(-1);
    return h("div.sealed",
      h("div.seal-mark", { "aria-hidden": "true" }, "封"),
      last
        ? h("ul.sealed-list", meta.rooms.map((r, i) => h("li", h("span", r.name), h("span.num", money.fmt(last.values[i]!, meta.currency)))), last.cap != null ? h("li", h("span", "Budget limit"), h("span.num", money.fmt(last.cap, meta.currency))) : null)
        : h("p", "Your bid was sealed on another device."),
      h("p.hint", "Only you can see these amounts, on this device, until everyone reveals."),
      h("button.btn.ghost", { type: "button", onclick: () => { this.editing = true; this.sig = ""; void this.refresh(); } }, "Change my bid"),
    );
  }

  private deadlinePicker(kind: "reopen" | "extend") {
    return h("div.row.wrap", DEADLINES.map((x) => h("button.btn.ghost", { type: "button", onclick: () => void this.moveDeadline(kind, x.secs) }, kind === "reopen" ? `New round, ${x.label.toLowerCase()}` : x.label)));
  }

  private hostTools() {
    return h("details.host-tools", h("summary", "Host tools"),
      h("p.hint", "Give everyone more time to bid:"),
      this.deadlinePicker("extend"),
      h("p.hint", "To remove someone, use × next to their name. You can't change rooms or the rent once a bid is sealed."));
  }

  // ------------------------------------------------------------ actions

  /** Dry-run first so the sheet can show the real deposit, and refusals arrive in words. */
  private async prep(call: Call) {
    try { return await this.b.prepare(call); }
    catch (e) { toast(e instanceof ChainError ? e.message : "Paseo turned that down.", "err", 6000); return null; }
  }

  private async send(title: string, call: Call, opts: { lede?: string; rows?: { label: string; value: string }[]; note?: string; confirm: string; tone?: "primary" | "danger" }, after?: () => Promise<void>) {
    const p = await this.prep(call);
    if (!p) return false;
    const ok = await openSheet({
      title, lede: opts.lede, note: opts.note, confirm: opts.confirm, tone: opts.tone, demo: this.o.demo,
      rows: [...(opts.rows ?? []), { label: "Storage deposit", value: `up to ${pas(p.deposit)}${this.o.demo ? " (demo, nothing is sent)" : " (test tokens)"}` }],
      run: async (status) => { await this.b.send(p, status); await after?.(); },
    });
    if (ok) { this.sig = ""; await this.refresh(); }
    return ok;
  }

  private async join(name: string) {
    name = name.trim();
    if (!name) { toast("Add your name first.", "err"); return; }
    if (!this.me) { toast("Sign in to the Polkadot app to join.", "err"); return; }
    const hash = await this.b.inviteHash(this.o.id, this.me);
    const sig = await signInvite(this.keys.gatePrivateKey, hash);
    const ok = await this.send("Join this draw", { fn: "join", id: this.o.id, name: await packName(this.keys, this.me, name), ...sig }, {
      lede: `You'll join “${this.meta!.title}” as ${name}.`,
      rows: [{ label: "Your name", value: name }],
      note: "Your invite link proves you were invited; nobody else can reuse your signature.",
      confirm: "Join",
    });
    if (ok) { await this.ctx.store.set("name", name); toast("You're in. Now place your bid.", "ok"); this.ping("here"); }
  }

  private async reviewBid() {
    if (!this.ribbon || !this.me) return;
    const { values, cap } = this.ribbon.get();
    const meta = this.meta!;
    const bid: Bid = { values, cap };
    const ct = await packBid(this.keys, this.o.id, this.d!.round, this.me, bid);
    const commitment = keccak256(ct);
    const stored: LocalBid = { ct: toHex(ct), values, cap };
    const ok = await this.send("Seal your bid", { fn: "seal", id: this.o.id, commitment }, {
      lede: "Nobody, not even the host, can see these amounts until everyone has sealed theirs.",
      rows: [
        ...meta.rooms.map((r, i) => ({ label: r.name, value: money.fmt(values[i]!, meta.currency) })),
        { label: "Budget limit", value: cap == null ? "None" : money.fmt(cap, meta.currency) },
      ],
      note: "Paseo stores a fingerprint of your bid. Your amounts stay on this device until you reveal them, so reveal from this phone or computer.",
      confirm: "Seal my bid",
    }, async () => {
      // Keep every sealed version: the chain holds only the last fingerprint, and a failed resend must not lose the one that counts.
      const list = [...this.local.filter((x) => x.ct !== stored.ct), stored].slice(-5);
      await this.o.store.set(this.localKey(), list);
      this.local = list;
    });
    if (ok) { this.editing = false; this.ping("sealed"); toast("Bid sealed", "ok"); }
  }

  private async reveal() {
    if (!this.me) return;
    // Try the newest sealed version first; the chain refuses any that don't match.
    for (const l of [...this.local].reverse()) {
      const bid = fromHex(l.ct);
      let p;
      try { p = await this.b.prepare({ fn: "reveal", id: this.o.id, bid }); }
      catch (e) { if (e instanceof ChainError && e.code === "SealMismatch") continue; toast(e instanceof Error ? e.message : "Paseo turned that down.", "err"); return; }
      const meta = this.meta!;
      const ok = await openSheet({
        title: "Reveal your bid",
        lede: "Your amounts become readable to the group. They match the fingerprint you sealed, so it's clear nobody changed theirs.",
        rows: [...meta.rooms.map((r, i) => ({ label: r.name, value: money.fmt(l.values[i]!, meta.currency) })), { label: "Storage deposit", value: `up to ${pas(p.deposit)}${this.o.demo ? " (demo, nothing is sent)" : " (test tokens)"}` }],
        confirm: "Reveal",
        demo: this.o.demo,
        run: async (status) => { await this.b.send(p!, status); },
      });
      if (ok) { this.ping("revealed"); this.sig = ""; await this.refresh(); }
      return;
    }
    toast("None of the bids saved on this device match the one you sealed.", "err", 6000);
  }

  private async agree() {
    if (!this.resultHash || !this.result) return;
    const i = this.members.findIndex((m) => m.who === this.me);
    const p = this.result.placements[i];
    const meta = this.meta!;
    const ok = await this.send("Sign the result", { fn: "agree", id: this.o.id, resultHash: this.resultHash }, {
      lede: "Signing records that you accept this result. When everyone has signed, it's settled.",
      rows: p ? [{ label: "Your room", value: meta.rooms[p.room]!.name }, { label: "You pay", value: `${money.fmt(p.price, meta.currency)} ${PERIOD[meta.period]}` }, { label: "Fingerprint", value: `${this.resultHash.slice(0, 10)}…` }] : [],
      confirm: "Sign",
    });
    if (ok) { this.ping("signed"); toast("Signed", "ok"); }
  }

  private async object() {
    await this.send("Object to this result", { fn: "object", id: this.o.id }, {
      lede: "The draw stops for everyone and nothing is settled. The host can start a new round, where everyone bids again.",
      confirm: "Object", tone: "danger",
    });
  }

  private async leave() {
    const ok = await this.send("Leave this draw", { fn: "leave", id: this.o.id }, { lede: "Your place opens up for someone else. You can join again with the link while a room is free.", confirm: "Leave", tone: "danger" });
    if (ok) toast("You've left the draw", "info");
  }

  private async remove(m: MemberView) {
    await this.send(`Remove ${this.name(m)}`, { fn: "remove", id: this.o.id, who: m.who }, { lede: "Their place opens up. They can rejoin with the link while a room is free.", confirm: "Remove", tone: "danger" });
  }

  private async moveDeadline(kind: "reopen" | "extend", secs: number) {
    const sealBy = this.b.now() + secs;
    await this.send(kind === "reopen" ? "Start a new round" : "Give more time", { fn: kind, id: this.o.id, sealBy }, {
      lede: kind === "reopen" ? "Everyone keeps their place, every bid is cleared, and bidding opens again." : "Bids will close later.",
      rows: [{ label: "Bids close", value: when(sealBy) }],
      confirm: kind === "reopen" ? "Start round" : "Save",
    });
  }

  private async remindMe() {
    const at = this.d!.sealBy - 2 * 3600;
    if (at < this.b.now() + 300) { toast("Bids close too soon for a reminder.", "info"); return; }
    const id = await remind(`Bids for “${this.meta!.title}” close in two hours.`, at, `${SITE_URL}#d=${this.o.id}&k=${b64url(this.o.key)}`);
    toast(id == null ? "Reminders aren't allowed for Room Draw right now." : `I'll remind you ${when(at)}.`, id == null ? "err" : "ok");
  }

  // ------------------------------------------------------------ presence

  private async startLive() {
    if (!this.me) return;
    this.live = await openLive(this.o.id, this.me, (data) => {
      const bytes = fromB64url(data);
      if (!bytes) return;
      void openPresence(this.keys, this.o.id, bytes).then((p) => {
        if (!p || !this.members.some((m) => m.who === p.who)) return;
        this.presence.set(p.who, { state: p.state, at: Math.min(p.at, Date.now() / 1000) });
        this.paintPeople();
      });
    });
    if (this.live) {
      this.ping("here");
      this.timers.push(window.setInterval(() => { if (document.visibilityState === "visible") this.ping(this.lastPing); }, 30_000));
    }
  }

  private lastPing: PresenceState = "here";
  private lastPingAt = 0;
  private ping(state: PresenceState) {
    this.lastPing = state;
    if (!this.live || !this.me) return;
    if (state === "bidding" && Date.now() - this.lastPingAt < 15_000) return;
    this.lastPingAt = Date.now();
    void packPresence(this.keys, this.o.id, { who: this.me, state, at: Math.floor(Date.now() / 1000) }).then((b) => this.live?.publish(b64url(b)));
  }

  private demoPresence() {
    const mira = "0x3a1a000000000000000000000000000000000004";
    const bea = "0xbea0000000000000000000000000000000000002";
    const beat = () => {
      const now = Date.now() / 1000;
      const m = this.members.find((x) => x.who === mira);
      this.presence.set(mira, { state: m?.hasSealed ? "sealed" : "bidding", at: now });
      this.presence.set(bea, { state: "here", at: now });
      this.paintPeople();
    };
    beat();
    this.timers.push(window.setInterval(beat, 20_000));
  }
}

function skeleton() {
  return h("div.page.draw.skeleton", { "aria-hidden": "true" },
    h("div.sk.sk-title"), h("div.sk.sk-line"),
    h("div.draw-grid", h("div.draw-main", h("div.sk.sk-plan")), h("div.draw-side", h("div.sk.sk-panel"))));
}
