// A bakery, as a regular sees it (#b=<id>, and the sample week as Mira or Sam). The punch card is
// the page: this week's state under it, then the week's rows, spares, your usual and its receipts.
// Without a usual the page is the menu, with steppers, a cadence and how many weeks to allow.

import { h, replace, announce } from "../ui/dom.ts";
import { punchCard } from "../ui/card.ts";
import { photo } from "../ui/photo.ts";
import { reveal, roll, glide, pop } from "../ui/motion.ts";
import {
  card, costOf, currentWeek, cutoff, dateShort, dayName, clockTime, inSentence, isDue, nextBuy, openWeek, orderWords, phaseOf,
  pickupEnd, pickupStart, sparesLeft, usualState, weeksCovered, windowWords, type Bakery, type Result, type Usual, type WeekView,
} from "../domain/club.ts";
import { formatCash } from "../domain/money.ts";
import { write } from "./write.ts";
import type { Ctx, Screen, Where } from "../app.ts";

interface Data {
  b: Bakery;
  v: WeekView;
  now: number;
  me: string | null;
  u: Usual | null;
  hist: Map<number, { skipped: boolean; result: Result; paid: bigint }>;
  allowance: bigint;
}

const WEEKS = [4, 8, 12];

export class BakeryScreen implements Screen {
  private data: Data | null = null;
  private qty: number[] = [];
  private every: 1 | 2 = 1;
  private weeks = 8;
  private stop: (() => void) | null = null;
  private timer = 0;
  private drawn = false;
  private seenReceipts = new Set<number>();

  constructor(private main: HTMLElement, private ctx: Ctx, private where: Where, private id: number) {}

  async start() {
    replace(this.main, h("section.page.loading-page", h("p", "Reading the bakery…")));
    await this.load();
    this.draw(true);
    const onAccount = () => void this.refresh();
    window.addEventListener("usual:account", onAccount);
    if (!this.where.demo) this.timer = window.setInterval(() => void this.refresh(), 20_000);
    this.stop = () => { window.removeEventListener("usual:account", onAccount); clearInterval(this.timer); };
  }

  async refresh() {
    await this.load();
    this.draw(false);
  }

  destroy() { this.stop?.(); }

  private async load() {
    const be = this.where.backend;
    const b = await be.bakery(this.id);
    const now = be.now();
    const w = currentWeek(b, now);
    const me = be.me();
    const [v, mine] = await Promise.all([be.week(this.id, w), me ? be.usualsOf(me) : Promise.resolve([] as Usual[])]);
    const u = mine.filter((x) => x.bakery === this.id && x.active).at(-1) ?? null;
    const from = u ? Math.max(u.startWeek, Math.min(w, u.startWeek + Math.floor(Math.max(0, w - u.startWeek) / 8) * 8) - 4) : 0;
    const weeks = u ? Array.from({ length: Math.max(0, w - from + 8) }, (_, i) => from + i).filter((x) => x <= w + 8) : [];
    const [hist, allowance] = await Promise.all([u ? be.history(u.id, weeks) : Promise.resolve(new Map()), me ? be.allowance(me) : Promise.resolve(0n)]);
    if (!this.qty.length) this.qty = u ? [...u.qty] : b.items.map((_, i) => (i === 0 ? 1 : 0));
    if (u) this.every = u.every;
    this.data = { b, v, now, me, u, hist, allowance };
  }

  private nameOf(who: string) { return this.where.names?.get(who) ?? (who === this.data?.me ? "You" : `${who.slice(0, 6)}…`); }

  private draw(first: boolean) {
    const d = this.data!;
    const { b } = d;
    const c = this.where.clock;
    const w = d.v.week.index;
    const meta = h("p.b-meta",
      `Pickup ${dayName(pickupStart(b, w), c)}s, ${windowWords(pickupStart(b, w), pickupEnd(b, w), c)}. `,
      `Orders close ${dayName(cutoff(b, w), c)} at ${clockTime(cutoff(b, w), c)}.`,
    );
    // The page head follows the week's time of day: daylight until the cutoff, the night of the
    // run after it, morning light for pickup.
    const phase = phaseOf(b, w, d.now);
    const night = phase === "closed";
    const head = h("header.b-head.b-band", { "data-enter": "1", class: night ? "night" : "day" },
      photo(night ? "crumb" : "loaf-angle", { decorative: true, eager: true, sizes: "100vw", className: "band-photo", focus: night ? "70% 60%" : "58% 40%" }),
      h("div.band-in", h("h1.b-name", b.name), meta),
    );
    const body = d.u ? this.regular(d, first) : this.joinForm(d);
    replace(this.main,
      h("section.page.bakery", { class: d.u ? "has-usual" : "no-usual" },
        this.where.demo ? this.where.demo.bar() : null,
        h("div.b-grid", head, ...body),
        !d.u ? this.joinBar(d) : null,
      ),
    );
    reveal(this.main);
    glide(this.main.querySelector<HTMLElement>("[data-glide-key=every]"));
    glide(this.main.querySelector<HTMLElement>("[data-glide-key=weeks]"));
    this.drawn = true;
  }

  // ------------------------------------------------------------ with a usual

  private regular(d: Data, first: boolean): HTMLElement[] {
    const { b, v, u, now } = d as Data & { u: Usual };
    const c = this.where.clock;
    const w = v.week.index;
    const slots = card(b, u, d.hist, now);
    const skipped = new Set([...d.hist].filter(([, r]) => r.skipped).map(([k]) => k));
    const nb = nextBuy(b, u, skipped, now);
    const who = this.where.names?.get(d.me ?? "");
    const pc = punchCard({
      key: `usual:${u.id}`, bakery: who ? `${who}'s usual` : "Your usual", line: `${orderWords(b.items, u.qty)} · up to ${formatCash(u.weeklyCap)} a week`,
      slots, cutoffAt: nb === null ? null : cutoff(b, nb), clock: c, eager: true, enter: first,
    });
    const status = this.status(d);
    const words = h("p.status-words", { "aria-live": "polite" });
    roll(words, `status:${u.id}`, status.words);
    if (pc.punched !== null) announce(`Bought: ${orderWords(b.items, u.qty)} for Saturday ${dateShort(pickupStart(b, pc.punched), c)}.`);
    const ticket = h("div.ticket", { class: `tone-${status.tone}${pc.punched !== null ? " printing" : ""}` },
      words,
      h("p.status-sub", status.sub),
      status.actions.length ? h("div.status-actions", status.actions) : null,
    );
    const cardBlock = h("div.card-block", { "data-enter": "2" }, pc.el, ticket, this.receipts(d, pc.punched));
    return [cardBlock, h("div.b-rows", this.spares(d), this.usualRows(d), this.chats(d))];
  }

  private status(d: Data): { words: string; sub: string; actions: HTMLElement[]; tone: string } {
    const r = this.status0(d);
    const t = /^(Bought|Picked|Out of)/.test(r.words) ? "bought" : /^(Not|This week's bake is cancelled)/.test(r.words) ? "missed" : /^(Skipping|Off|Waiting)/.test(r.words) ? "waiting" : "on";
    return { ...r, tone: t };
  }

  private status0(d: Data): { words: string; sub: string; actions: HTMLElement[] } {
    const { b, v, now } = d;
    const u = d.u!;
    const c = this.where.clock;
    const w = v.week.index;
    const uw = v.usuals.find((x) => x.usual.id === u.id) ?? { usual: u, skipped: d.hist.get(w)?.skipped ?? false, result: d.hist.get(w)?.result ?? "none", paid: 0n };
    const st = usualState(uw, w);
    const phase = phaseOf(b, w, now);
    const order = orderWords(b.items, u.qty);
    const price = formatCash(costOf(b.items, u.qty));
    const pickup = `${dayName(pickupStart(b, w), c)} ${dateShort(pickupStart(b, w), c)}, ${windowWords(pickupStart(b, w), pickupEnd(b, w), c)}`;
    const cut = `${dayName(cutoff(b, w), c)} at ${clockTime(cutoff(b, w), c)}`;
    const open = openWeek(b, now);
    const actions: HTMLElement[] = [];
    const skipBtn = (week: number, on: boolean, label: string) => h("button.btn.ghost", {
      type: "button", "data-act": on ? "skip" : "unskip",
      onclick: (e: Event) => void this.skip(week, on, e.currentTarget as HTMLElement),
    }, label);
    if (v.week.cancelled) return { words: "This week's bake is cancelled.", sub: uw.paid > 0n ? `Your ${formatCash(uw.paid)} is yours to take back.` : "Nothing was bought.", actions: uw.paid > 0n ? [this.refundBtn(d)] : [] };
    if (st === "skipped") {
      if (phase === "open") actions.push(skipBtn(w, false, "Buy it this week after all"));
      return { words: `Skipping ${dayName(pickupStart(b, w), c)} ${dateShort(pickupStart(b, w), c)}.`, sub: "Nothing will be bought this week. Your card keeps the paper.", actions };
    }
    if (st === "on" && phase === "open") {
      actions.push(skipBtn(w, true, "Skip this week"));
      return { words: `On for ${dayName(pickupStart(b, w), c)}.`, sub: `${cap(order)}, ${price}. It buys itself ${cut}, then pick it up ${pickup}.`, actions };
    }
    if (st === "on") return { words: "Waiting for this week's run.", sub: `The cutoff has passed. ${b.name} runs the usuals before pickup, ${pickup}.`, actions };
    if (st === "bought") {
      const handed = v.handedOver.includes(u.regular);
      if (handed) return { words: "Picked up.", sub: `${cap(order)}, ${formatCash(uw.paid)}. See you next week.`, actions: this.nextWeekSkip(d, skipBtn) };
      if (v.week.baked && (phase === "pickup" || phase === "closed")) {
        if (phase === "pickup" && !this.where.viewOnly) actions.push(h("button.btn.primary", { type: "button", "data-act": "here", onclick: () => void this.here(d) }, "I'm at the door"));
        return { words: "Out of the oven.", sub: `${cap(order)} is ready. Pickup ${pickup}.`, actions };
      }
      if (!v.week.baked && phase === "over") return { words: "Not baked in time.", sub: `Pickup ended before ${b.name} marked the bake as out, so your ${formatCash(uw.paid)} is yours to take back.`, actions: [this.refundBtn(d)] };
      return { words: `Bought for ${dayName(pickupStart(b, w), c)}.`, sub: `${cap(order)}, ${formatCash(uw.paid)}, at the cutoff. Pickup ${pickup}.`, actions: this.nextWeekSkip(d, skipBtn) };
    }
    if (st === "over-cap") return { words: "Not bought this week.", sub: `${price} is over your ${formatCash(u.weeklyCap)} limit since the prices changed. Change your usual to carry on.`, actions };
    if (st === "could-not-pay") return { words: "Not bought this week.", sub: `Your allowance or your CASH couldn't cover ${price}. Top up to keep your usual.`, actions: [h("button.btn.primary", { type: "button", onclick: () => void this.topUp(d) }, "Top up")] };
    // An off week of an every-other-week usual.
    const nb = nextBuy(b, u, new Set(), now);
    return { words: "Off this week.", sub: nb === null ? "Your usual has ended." : `Every other week: your next is ${dayName(pickupStart(b, nb), c)} ${dateShort(pickupStart(b, nb), c)}.`, actions: nb !== null && nb === open && isDue(u, open) ? [skipBtn(open, true, "Skip that week")] : [] };
  }

  /** After this week is settled, the next week can be skipped from here. */
  private nextWeekSkip(d: Data, skipBtn: (w: number, on: boolean, label: string) => HTMLElement): HTMLElement[] {
    const open = openWeek(d.b, d.now);
    if (open === d.v.week.index || !isDue(d.u!, open)) return [];
    const r = d.hist.get(open);
    return [r?.skipped ? skipBtn(open, false, "Buy next week after all") : skipBtn(open, true, "Skip next week")];
  }

  private refundBtn(d: Data) {
    return h("button.btn.primary", { type: "button", onclick: () => void write(this.where, {
      title: "Take your money back", lede: `Pays you back what you paid ${d.b.name} for this week.`, confirm: "Take it back",
      call: () => ({ fn: "refund", bakery: d.b.id, week: d.v.week.index }), done: "Paid back.",
    }).then((ok) => { if (ok) void this.refresh(); }) }, "Take my money back");
  }

  private async skip(week: number, on: boolean, btn: HTMLElement) {
    const d = this.data!;
    const c = this.where.clock;
    const day = `${dayName(pickupStart(d.b, week), c)} ${dateShort(pickupStart(d.b, week), c)}`;
    pop(btn);
    const ok = await write(this.where, {
      title: on ? `Skip ${day}` : `Buy ${day} after all`,
      lede: on ? `Nothing is bought for ${day}, and ${d.b.name} bakes one less. You can undo it until ${dayName(cutoff(d.b, week), c)} at ${clockTime(cutoff(d.b, week), c)}.` : `Your usual buys itself again at ${dayName(cutoff(d.b, week), c)} ${clockTime(cutoff(d.b, week), c)}.`,
      rows: [{ label: "Week", value: day }, { label: "Usual", value: orderWords(d.b.items, d.u!.qty) }],
      confirm: on ? "Skip this week" : "Buy it after all",
      call: () => ({ fn: "skip", usual: d.u!.id, week, on }),
      done: on ? `Skipped ${day}.` : `Back on for ${day}.`,
    });
    if (ok) await this.refresh();
  }

  private async here(d: Data) {
    const ok = await this.where.backend.signal({ kind: "here", bakery: d.b.id, week: d.v.week.index, who: d.me ?? "", name: this.where.names?.get(d.me ?? "") ?? "" }).catch(() => false);
    announce(ok ? "The baker knows you're at the door." : "Couldn't reach the baker. Knock.");
    const { toast } = await import("../ui/dom.ts");
    toast(ok ? "The baker knows you're at the door." : "Couldn't reach the baker just now. Knock.", ok ? "ok" : "info");
  }

  // ------------------------------------------------------------ rows

  private spares(d: Data): HTMLElement {
    const { b, v } = d;
    const w = v.week.index;
    const phase = phaseOf(b, w, d.now);
    const mine = v.spares.find((s) => s.buyer === d.me);
    const left = b.items.map((it, i) => ({ it, i, n: sparesLeft(v.week, i) }));
    const open = !v.week.cancelled && phase !== "over";
    return h("section.shelf", { "data-reveal": "", "aria-labelledby": "spares-h" },
      h("h2#spares-h", "Spares this week"),
      mine ? h("p.rows-note", `Yours: ${orderWords(b.items, mine.qty)}, ${formatCash(mine.paid)}, paid.`) : null,
      h("ul.shelf-list", left.map(({ it, i, n }) => h("li.shelf-row", { class: n ? undefined : "gone" },
        h("span.shelf-name", it.name),
        h("span.shelf-meta.num", n ? `${n} left · ${formatCash(it.price)}` : "sold out"),
        open && n > 0 ? h("button.btn.chip.small", { type: "button", "aria-label": `Add one ${inSentence(it.name)}, ${formatCash(it.price)}`, onclick: () => void this.buySpare(i) }, "+ Add") : null,
      ))),
      h("p.rows-note", "Paid now, picked up with your usual."),
    );
  }

  private async buySpare(i: number) {
    const d = this.data!;
    const it = d.b.items[i];
    const qty = d.b.items.map((_, j) => (j === i ? 1 : 0));
    const ok = await write(this.where, {
      title: `Add one ${inSentence(it.name)}`,
      lede: `One ${inSentence(it.name)} for ${dayName(pickupStart(d.b, d.v.week.index), this.where.clock)}, paid now. ${d.b.name} gets it when the bake is out.`,
      pay: it.price,
      confirm: `Pay ${formatCash(it.price)}`,
      call: () => ({ fn: "buySpares", bakery: d.b.id, week: d.v.week.index, qty }),
      done: `Added one ${inSentence(it.name)}.`,
    });
    if (ok) await this.refresh();
  }

  private usualRows(d: Data): HTMLElement {
    const u = d.u!;
    const weekly = costOf(d.b.items, u.qty);
    const covers = weeksCovered(d.allowance, weekly);
    return h("section.usual-line", { "data-reveal": "", "aria-labelledby": "usual-h" },
      h("h2#usual-h.sr-only", "Your usual"),
      h("p.usual-sentence",
        `${cap(orderWords(d.b.items, u.qty))} ${u.every === 2 ? "every other week" : "every week"}, never more than ${formatCash(u.weeklyCap)}. `,
        h("span", { class: covers <= 1 ? "warn" : undefined }, covers === 0 ? "Your allowance is used up." : `Your allowance covers ${covers === 1 ? "one more week" : `${covers} more weeks`} (${formatCash(d.allowance)}).`),
      ),
      h("div.row-actions",
        h("button.btn.ghost", { type: "button", onclick: () => void this.topUp(d) }, "Top up"),
        h("button.btn.quiet", { type: "button", onclick: () => void this.leave(d) }, "End my usual"),
      ),
    );
  }

  private async topUp(d: Data) {
    const weekly = costOf(d.b.items, d.u!.qty);
    const add = weekly * 8n;
    const ok = await write(this.where, {
      title: "Top up your allowance",
      lede: `Lets your usual buy itself for 8 more weeks at ${formatCash(weekly)} a week. Nothing is paid now; each week is paid at its cutoff.`,
      allow: add,
      confirm: `Allow ${formatCash(add)} more`,
      call: () => ({ fn: "topUp", allowance: add }),
      done: "Topped up for 8 weeks.",
    });
    if (ok) await this.refresh();
  }

  private async leave(d: Data) {
    const ok = await write(this.where, {
      title: "End your usual",
      lede: `Nothing more is bought from ${d.b.name}. Weeks already bought still stand. Your allowance stays with your account; you can lower it in the Polkadot app.`,
      confirm: "End my usual", tone: "danger",
      call: () => ({ fn: "leave", usual: d.u!.id }),
      done: "Your usual has ended.",
    });
    if (ok) { this.qty = []; await this.refresh(); }
  }

  private receipts(d: Data, punched: number | null): HTMLElement {
    const c = this.where.clock;
    const rows = [...d.hist].filter(([w, r]) => w <= d.v.week.index && (r.result !== "none" || r.skipped)).sort((a, b) => b[0] - a[0]).slice(0, 8);
    const fresh = rows.filter(([w]) => !this.seenReceipts.has(w)).map(([w]) => w);
    rows.forEach(([w]) => this.seenReceipts.add(w));
    return h("section.receipts", { "data-reveal": "", "aria-labelledby": "receipts-h" },
      h("h2#receipts-h", "Receipts"),
      rows.length ? h("ol.receipt-list", rows.map(([w, r]) => h("li.receipt", { class: (punched === w || (this.drawn && fresh.includes(w))) ? "printing" : undefined },
        h("span.r-date", `Sat ${dateShort(pickupStart(d.b, w), c)}`),
        h("span.r-what", r.result === "bought" ? orderWords(d.b.items, d.u!.qty) : r.skipped ? "skipped" : "not bought"),
        h("span.r-amt", r.result === "bought" ? formatCash(r.paid) : "$0"),
      ))) : h("p.rows-note", "Your first receipt prints here after the first cutoff."),
    );
  }

  private chats(d: Data): HTMLElement {
    return h("aside.chats-aside", { "data-reveal": "", "aria-labelledby": "chats-h" },
      h("h2#chats-h.room-name", `Your room in Chats: ${d.b.name}, your usual`),
      h("p", "In the Polkadot app, each receipt lands in this room. Reply 1 to skip a week, or write spare 1 rye."),
      this.where.demo ? null : h("p.rows-note.on-char", "A room called The Usual says whether the bot is running and what it can see."),
    );
  }

  // ------------------------------------------------------------ without a usual: the menu

  private joinForm(d: Data): HTMLElement[] {
    const { b } = d;
    const cost = costOf(b.items, this.qty);
    const stepper = (i: number) => {
      const n = this.qty[i] ?? 0;
      const set = (x: number) => { this.qty[i] = Math.max(0, Math.min(12, x)); this.draw(false); this.main.querySelector<HTMLElement>(`[data-step="${i}"]`)?.focus(); };
      return h("div.stepper", {
        role: "spinbutton", tabindex: "0", "data-step": String(i), "aria-label": `${b.items[i].name}, how many`,
        "aria-valuenow": String(n), "aria-valuemin": "0", "aria-valuemax": "12", "aria-valuetext": `${n}`,
        onkeydown: (e: KeyboardEvent) => { if (e.key === "ArrowUp" || e.key === "ArrowRight") { e.preventDefault(); set(n + 1); } if (e.key === "ArrowDown" || e.key === "ArrowLeft") { e.preventDefault(); set(n - 1); } },
      },
        h("button.step", { type: "button", tabindex: "-1", "aria-label": `One less ${inSentence(b.items[i].name)}`, disabled: n === 0, onclick: () => set(n - 1) }, "−"),
        h("span.step-n.num", String(n)),
        h("button.step", { type: "button", tabindex: "-1", "aria-label": `One more ${inSentence(b.items[i].name)}`, disabled: n >= 12, onclick: () => set(n + 1) }, "+"),
      );
    };
    const seg = (key: string, label: string, opts: { v: number; t: string }[], cur: number, set: (v: number) => void) =>
      h("div.seg", { role: "radiogroup", "aria-label": label, "data-glide-key": key },
        opts.map((o) => h("button.seg-opt", { type: "button", role: "radio", "aria-checked": String(o.v === cur), onclick: () => { set(o.v); this.draw(false); } }, o.t)));
    const first = openWeek(b, d.now);
    const ahead: Usual = { id: 0, regular: d.me ?? "", bakery: b.id, qty: this.qty, every: this.every, startWeek: first, weeklyCap: cost, active: true };
    const blank = punchCard({
      key: "join", bakery: "Your usual", line: cost > 0n ? `${orderWords(b.items, this.qty)} · up to ${formatCash(cost)} a week` : "pick what you'd like below",
      slots: card(b, ahead, new Map(), d.now), cutoffAt: cutoff(b, first), clock: this.where.clock, enter: !this.drawn,
    });
    const intro = h("div.join-intro", { "data-enter": "2" },
      blank.el,
      h("p.join-lede", `A blank card. Pick what you'd like each week; at each cutoff ${b.name} buys it for you, never above the price you see here, and a hole is punched.`),
    );
    return [
      intro,
      h("div.b-rows",
        h("section.price-sheet.menu", { "data-reveal": "", "aria-labelledby": "menu-h" },
          h("h2#menu-h", "Pick your usual"),
          h("ul.rows", b.items.map((it, i) => h("li.row.menu-row", h("span.row-label", it.name, h("span.row-price.num", formatCash(it.price))), stepper(i)))),
        ),
        h("section.rows-block", { "data-reveal": "", "aria-labelledby": "often-h" },
          h("h2#often-h", "How often"),
          seg("every", "How often", [{ v: 1, t: "Every week" }, { v: 2, t: "Every other week" }], this.every, (v) => { this.every = v as 1 | 2; }),
          h("h2.sub-h", "Allow it for"),
          seg("weeks", "How many weeks to allow", WEEKS.map((n) => ({ v: n, t: `${n} weeks` })), this.weeks, (v) => { this.weeks = v; }),
          h("p.rows-note.num", cost > 0n ? `${formatCash(cost)} a week, at most ${formatCash(cost * BigInt(this.weeks))} over ${this.weeks} buys. Nothing is paid until the first cutoff.` : "Pick at least one thing."),
        ),
        this.spares(d),
        this.chats(d),
      ),
    ];
  }

  private joinBar(d: Data): HTMLElement {
    const cost = costOf(d.b.items, this.qty);
    return h("div.action-bar",
      h("p.action-sum.num", cost > 0n ? `${cap(orderWords(d.b.items, this.qty))}, ${formatCash(cost)} a week` : "Nothing picked yet"),
      h("button.btn.primary", { type: "button", disabled: cost === 0n, "data-act": "join", onclick: () => void this.join() }, "Start my usual"),
    );
  }

  private async join() {
    const d = this.data!;
    const cost = costOf(d.b.items, this.qty);
    const allow = cost * BigInt(this.weeks);
    const c = this.where.clock;
    const first = openWeek(d.b, d.now);
    const ok = await write(this.where, {
      title: "Start your usual",
      lede: `Every ${this.every === 2 ? "other " : ""}week at ${dayName(cutoff(d.b, first), c)} ${clockTime(cutoff(d.b, first), c)}, The Usual's contract buys ${orderWords(d.b.items, this.qty)} from ${d.b.name} for you, never more than ${formatCash(cost)}. Skip or end it any time before a cutoff.`,
      rows: [
        { label: "First pickup", value: `${dayName(pickupStart(d.b, first), c)} ${dateShort(pickupStart(d.b, first), c)}` },
        { label: "Limit", value: `${formatCash(cost)} a week` },
      ],
      allow,
      confirm: "Start my usual",
      call: () => ({ fn: "join", bakery: d.b.id, qty: [...this.qty], every: this.every, weeklyCap: cost, allowance: allow }),
      done: "Your usual has started. Its room is in Chats.",
    });
    if (ok) await this.refresh();
  }
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
