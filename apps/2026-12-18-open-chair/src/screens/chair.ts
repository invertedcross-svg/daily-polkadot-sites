// One chair, read from Paseo (or from the demo). Top to bottom: a time that just opened up for you
// with your turn counting down (the signature); the chair and its rules; your bookings with what
// cancelling or checking in does right now; the day's times; the waitlist; and, for the barber,
// the day at the chair. Every change goes through the review sheet.

import { h, replace, toast, announce } from "../ui/dom.ts";
import deployments from "../../contracts/deployments.json";
import { openSheet, type SheetRow } from "../ui/sheet.ts";
import {
  CHECK_IN_EARLY, MAX_HELD, STATE_WORDS, barberActions, clientActions, cutoffAt, isLive, myTurn, phase, recordLine, slotEnd, turnAt,
  type Booking, type Chair, type ClientRecord, type Offer, type Waiter,
} from "../domain/chair.ts";
import { addDays, clock, dayKey, dayLabel, decodeWeek, hoursText, mmss, slotsOn, span, zoneName, type DayKey } from "../domain/schedule.ts";
import { dollars } from "../domain/money.ts";
import { firstName, nameOf, type Names } from "../domain/names.ts";
import { ChainError, ERROR_WORDS, NOT_SIGNED_IN, type Backend, type Call, type ChairView } from "../chain/types.ts";
import { rememberChair, type Ctx } from "../app.ts";
import { NAMES, STAGES, STAGE_NAMES, STAGE_WORDS, type Demo } from "../demo.ts";

export interface ChairOpts { id: number; demo?: Demo }

const DAYS_AHEAD = 14;
/** A booking this close is not worth moving: no "earlier time" offer for it. */
const MOVE_LEAD = 3600;

export class ChairScreen {
  private b!: Backend;
  private v: ChairView | null = null;
  private me: string | null = null;
  private mine: Booking[] = [];
  private day: DayKey | null = null;
  private dayChosen = false;
  private names: Names = {};
  private records = new Map<string, ClientRecord>();
  private owed = 0n;
  private balance: bigint | null = null;
  private person = 255;
  private stop = false;
  private timer = 0;
  private tick = 0;
  private readAt = 0;
  private stale = false;
  private nextChange = Infinity;

  constructor(private main: HTMLElement, private ctx: Ctx, private o: ChairOpts) {}

  destroy() { this.stop = true; clearInterval(this.timer); clearInterval(this.tick); window.removeEventListener("open-chair:account", this.onAccount); }

  private onAccount = () => { void this.refresh(); };

  async start() {
    replace(this.main, h("section.page.loading-page", h("p", this.o.demo ? "Opening Andre's chair…" : "Opening the chair…")));
    if (this.o.demo) {
      this.b = this.o.demo.chain;
      this.names = NAMES;
    } else {
      try {
        this.b = await this.ctx.reader();
      } catch (e) {
        return this.failed(e);
      }
      window.addEventListener("open-chair:account", this.onAccount);
      // Signing is connected only on a chair's page, never on the home page.
      if (this.ctx.inHost) void this.ctx.paseo().then((p) => { this.b = p; void this.refresh(); }).catch(() => undefined);
      void rememberChair(this.ctx, this.o.id);
    }
    await this.refresh();
    if (!this.o.demo) this.timer = window.setInterval(() => { if (!document.hidden) void this.refresh(true); }, 20_000);
    // Countdowns move every second; in the sample, the sample's clock moves with them.
    this.tick = window.setInterval(() => {
      if (this.o.demo) this.o.demo.chain.advance(1);
      this.updateClocks();
    }, 1000);
  }

  private failed(e: unknown) {
    const missing = e instanceof ChainError && e.code === "NotFound";
    const msg = e instanceof ChainError ? (ERROR_WORDS[e.code] ?? e.message) : "Paseo didn't answer. Check your connection and try again.";
    replace(this.main, h("section.page.error-page",
      h("p.eyebrow", `Chair ${this.o.id}`),
      h("h1", missing ? "There's no chair with that number" : "This chair didn't open"),
      h("p", missing ? "The link may be from another site, or the number was typed wrong. Ask your barber to send the link again." : msg),
      h("div.row",
        missing ? h("a.btn.primary", { href: "#c=0" }, "Open the test chair") : h("button.btn.primary", { type: "button", onclick: () => void this.start() }, "Try again"),
        h("a.btn.quiet", { href: "#demo" }, "See Andre's chair")),
    ));
  }

  private async refresh(quiet = false): Promise<void> {
    if (this.stop) return;
    try {
      const chair = await this.b.chair(this.o.id);
      const tz = chair.timeZone;
      const now = this.b.now();
      this.me = this.b.me();
      const mineAll = this.me ? await this.b.myBookings(this.me).catch(() => [] as Booking[]) : [];
      this.mine = mineAll.filter((x) => x.chair === this.o.id);
      if (!this.dayChosen) this.day = this.firstDay(chair, now);
      const day = this.day ?? dayKey(now, tz);
      const slots = slotsOn(day, decodeWeek(chair.terms.week), tz, chair.terms.slotMins);
      const step = chair.terms.slotMins * 60;
      const from = slots[0] ?? Math.floor(now / step) * step;
      const count = slots.length ? Math.min(200, Math.round((slots[slots.length - 1] - from) / step) + 1) : 1;
      const v = await this.b.view(this.o.id, from, count);
      if (this.stop) return;
      this.v = v;
      this.readAt = Date.now();
      this.stale = false;
      // First visit: open on the day of a time offered to you, or your next booking.
      if (!this.dayChosen) {
        const better = this.firstDay(chair, now, v);
        if (better !== this.day) { this.day = better; this.dayChosen = true; return this.refresh(quiet); }
      }
      this.dayChosen = true;
      this.render();
      if (this.me) {
        const me = this.me;
        void this.b.owed(me).then((x) => { this.owed = x; }).catch(() => undefined);
        void this.b.balance().then((x) => { this.balance = x; }).catch(() => undefined);
        if (chair.terms.peopleOnly) void this.b.personOf(me).then((p) => { this.person = p; if (!this.stop) this.render(); });
        if (this.ctx.session?.username && !this.o.demo) void this.ctx.store.set("names", { [me]: this.ctx.session.username }).catch(() => undefined);
      }
      if (this.isBarber()) void this.loadRecords();
    } catch (e) {
      if (!this.v) { if (!quiet) this.failed(e); return; }
      if (!this.stale) { this.stale = true; this.render(); }
    }
  }

  /** The day to open on: an offered time's, else your next booking's, else today or the next open day. */
  private firstDay(chair: Chair, now: number, v?: ChairView): DayKey {
    const tz = chair.timeZone;
    if (v && this.me) {
      for (const o of this.openOffers(v, now)) if (myTurn(o, this.me, now)) return dayKey(o.start, tz);
    }
    const next = this.mine.filter((b) => isLive(b) && slotEnd(b) > now).sort((a, b) => a.start - b.start)[0];
    if (next) return dayKey(next.start, tz);
    const week = decodeWeek(chair.terms.week);
    let d = dayKey(now, tz);
    for (let i = 0; i < DAYS_AHEAD; i++, d = addDays(d, 1)) {
      if (slotsOn(d, week, tz, chair.terms.slotMins).some((t) => t > now)) return d;
    }
    return dayKey(now, tz);
  }

  private async loadRecords() {
    const v = this.v;
    if (!v) return;
    const who = new Set([...v.bookings.values()].map((b) => b.client));
    const todo = [...who].filter((w) => !this.records.has(w)).slice(0, 20);
    if (!todo.length) return;
    await Promise.all(todo.map(async (w) => { try { this.records.set(w, await this.b.clientRecord(this.o.id, w)); } catch { /* left out */ } }));
    if (!this.stop) this.render();
  }

  // ------------------------------------------------------------------ words

  private get c() { return this.v!.chair; }
  private name(a: string, cap = false) { return nameOf(a, this.me, this.names, cap); }
  private barberName() { return this.isBarber() ? "you" : this.names[this.c.barber] ?? "the barber"; }
  private BarberName() { return this.isBarber() ? "You" : this.names[this.c.barber] ?? "The barber"; }
  private isBarber() { return !!this.me && !!this.v && this.v.chair.barber === this.me; }
  private canAct() { return !!this.o.demo || this.ctx.inHost; }
  private when(ts: number, long = false) { return `${dayLabel(dayKey(ts, this.c.timeZone), long)}, ${clock(ts, this.c.timeZone)}`; }
  private zone() {
    const here = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return here === this.c.timeZone ? "" : ` (${zoneName(this.c.timeZone, this.b.now())})`;
  }
  private bookingAt(start: number): Booking | undefined {
    const id = this.v!.taken.get(start);
    return id ? this.v!.bookings.get(id) ?? this.mine.find((b) => b.id === id) : undefined;
  }
  /** An offered time still up for grabs: nobody has booked it since it was freed. */
  private openOffers(v: ChairView, now: number): Offer[] {
    const held = new Set([...v.bookings.values()].filter((b) => b.state === "booked" || b.state === "checked-in").map((b) => b.start));
    return [...v.offers.values()].filter((o) => o.start > now && !held.has(o.start) && !v.taken.get(o.start));
  }
  private myWaiter(): Waiter | undefined { return this.me ? this.v?.waitlist.find((w) => w.who === this.me) : undefined; }

  // ------------------------------------------------------------------ render

  private render() {
    if (!this.v) return;
    const now = this.b.now();
    const c = this.c;
    const offers = this.openOffers(this.v, now);
    const myOffers = this.me ? offers.filter((o) => myTurn(o, this.me!, now)) : [];
    const live = this.mine.filter((b) => isLive(b) && slotEnd(b) + 3600 > now).sort((a, b) => a.start - b.start);
    const justIn = this.mine.filter((b) => b.state === "checked-in" && slotEnd(b) + 3600 > now);
    // A refresh redraws the page: put keyboard focus back on the same control if it is still there.
    const had = document.activeElement instanceof HTMLElement && this.main.contains(document.activeElement) ? focusKey(document.activeElement) : null;
    replace(this.main,
      this.o.demo ? this.demoBar() : null,
      h("article.page.chair", { class: this.isBarber() ? "is-barber" : undefined },
        // The DOM is the phone's one column. On a desktop the two wrappers become columns: the
        // chair and your own bookings on the right, the day and the waitlist on the left.
        myOffers.map((o) => this.offerCard(o, now)),
        this.stale ? h("p.stale", { role: "status" },
          `Couldn't reach Paseo just now. This is the chair as of ${new Date(this.readAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}. `,
          h("button.linkish", { type: "button", onclick: () => void this.refresh() }, "Try again")) : null,
        h("div.chair-b",
          this.head(c),
          this.owed > 0n ? this.owedCard() : null,
          this.isBarber() ? this.barberPanel(now) : null,
          live.length || justIn.length ? this.myBookings([...live, ...justIn].sort((a, b) => a.start - b.start), now) : null,
        ),
        h("div.chair-a",
          this.daySection(now),
          this.isBarber() ? null : this.waitlistSection(now, live),
          this.rules(c),
        ),
      ),
    );
    if (had) refocus(this.main, had);
    this.updateClocks();
  }

  private demoBar() {
    const d = this.o.demo!;
    return h("aside.demo-bar", { "aria-label": "Sample controls" },
      h("p.demo-words", h("b", "Sample. "), STAGE_WORDS[d.stage], " Nothing here touches Paseo."),
      h("nav.stages", { "aria-label": "Moments in the sample" },
        STAGES.map((s, i) => h("a.stage", { href: s === "start" ? "#demo" : `#demo=${s}`, "aria-current": s === d.stage ? "step" : undefined },
          h("span.stage-n", { "aria-hidden": "true" }, `${i + 1}`), STAGE_NAMES[s]))),
    );
  }

  private head(c: Chair) {
    const t = c.terms;
    const week = decodeWeek(t.week);
    const cut = t.cutoffMins >= 60 ? `${t.cutoffMins / 60} hour${t.cutoffMins === 60 ? "" : "s"}` : `${t.cutoffMins} minutes`;
    return h("header.chair-head",
      h("p.eyebrow", `Chair ${c.id}${c.place ? ` · ${c.place}` : ""}`),
      h("h1", c.name),
      h("dl.terms",
        h("div", h("dt", "A cut"), h("dd.num", t.price ? dollars(t.price) : "Ask")),
        h("div", h("dt", "Deposit"), h("dd.num", dollars(t.deposit))),
        h("div", h("dt", "Free to cancel"), h("dd", `until ${cut} before`)),
      ),
      h("p.hours", `${hoursText(week)}${this.zone()} · ${t.slotMins}-minute times`),
      h("p.record", { "data-focus": "record" }, h("span.record-dot", { "aria-hidden": "true" }), recordLine(c.record),
        c.record.bookings ? ` · ${dollars(c.record.cashReturned)} in deposits given back` : ""),
      t.paused ? h("p.note.warn", `${this.BarberName()} paused new bookings. Bookings already made still count.`) : null,
      t.peopleOnly ? h("p.note", "Only people the Polkadot app has verified can book here, so nobody holds several times with several accounts.",
        this.me && !this.isBarber() && this.person === 0 ? h("b", " The app hasn't verified you, so you can't book this chair.") : null) : null,
      !this.canAct() ? h("p.note", "You're looking at this chair in a browser. Booking happens in the Polkadot app: open ", h("b", this.ctx.appUrl.replace(/^https:\/\//, "").replace(/\/$/, "")), ` there, chair ${c.id}.`) : null,
      this.canAct() && !this.me && !this.o.demo ? this.signInNote() : null,
    );
  }

  private signInNote() {
    return h("p.note", "Waiting for the Polkadot app to hand over your Open Chair account. If it shows an approval prompt, approve it. ",
      h("button.linkish", { type: "button", onclick: () => void this.ctx.session?.retry().then(() => this.refresh()) }, "Ask again"));
  }

  /** The signature: a time someone gave up, offered to you, with your 15 minutes running out. */
  private offerCard(o: Offer, now: number) {
    const me = this.me!;
    const t = myTurn(o, me, now)!;
    const w = this.myWaiter();
    const moving = w?.moveFrom ? this.mine.find((b) => b.id === w.moveFrom && isLive(b)) : undefined;
    const open = now >= t.opens;
    return h("section.offer", { "aria-labelledby": `offer-${o.start}`, "data-focus": "offer", class: open ? "on" : "soon" },
      h("p.eyebrow.offer-eyebrow", open ? "It's your turn" : `You're ${ordinal(t.place + 1)} in line`),
      h("h2", { id: `offer-${o.start}` }, `${this.when(o.start, true)} just opened up`),
      h("p.offer-words", open
        ? (moving
          ? `It's yours to take before the next person's turn. Your ${this.when(moving.start)} booking moves here with its ${dollars(moving.deposit)} deposit.`
          : `It's yours to take before the next person's turn. Taking it holds ${dollars(this.c.terms.deposit)} as the deposit.`)
        : `Your 15 minutes start at ${clock(t.opens, this.c.timeZone)}, if nobody ahead of you takes it.`),
      h("div.turn", { "data-from": open ? t.opens : o.freedAt, "data-until": open ? t.closes : t.opens, role: "timer", "aria-label": open ? "Time left to take it" : "Time until your turn" },
        h("span.turn-bar", h("span.turn-fill")),
        h("span.turn-left.num", mmss((open ? t.closes : t.opens) - now))),
      open && this.canAct() ? h("button.btn.primary.big.take", { type: "button", "data-focus": "take", onclick: () => void this.take(o, moving) },
        `Take ${this.when(o.start)}`) : null,
      open ? h("p.small", "If you don't take it, it goes to the next person waiting. Nothing changes for you.") : null,
    );
  }

  private owedCard() {
    return h("section.note-card",
      h("p", `Paseo couldn't send you ${dollars(this.owed)} earlier, so the chair is keeping it for you.`),
      this.canAct() ? h("button.btn.small", { type: "button", onclick: () => void this.simple({ fn: "withdraw" }, "Withdraw what the chair owes you", `${dollars(this.owed)} comes to your account.`, `Withdraw ${dollars(this.owed)}`) }, `Withdraw ${dollars(this.owed)}`) : null,
    );
  }

  private myBookings(list: Booking[], now: number) {
    return h("section.mine", { "aria-labelledby": "mine-h" },
      h("h2#mine-h", list.length === 1 ? "Your booking" : "Your bookings"),
      h("ul.booking-list", list.map((b) => this.bookingCard(b, now))),
    );
  }

  private bookingCard(b: Booking, now: number) {
    if (b.state === "checked-in") {
      return h("li.booking.phase-in", { id: `b-${b.id}` },
        h("div.booking-main",
          h("p.booking-when", this.when(b.start, true)),
          h("p.booking-sub", `${b.slotMins} min · checked in${b.viaWaitlist ? " · from the waitlist" : ""}`),
          h("p.booking-words", `You're checked in, and your ${dollars(b.deposit)} deposit is back with you.`)));
    }
    const p = phase(b, now);
    const acts = this.canAct() ? clientActions(b, now) : [];
    const barber = this.barberName();
    const words = {
      "free-cancel": `Cancel before ${this.when(cutoffAt(b))} and your ${dollars(b.deposit)} comes back.`,
      late: `It's past the free-cancel time. Cancelling now sends your ${dollars(b.deposit)} to ${barber}. Check-in opens ${clock(b.start - CHECK_IN_EARLY, this.c.timeZone)}.`,
      "check-in": `Check in at the chair and your ${dollars(b.deposit)} comes back.`,
      ended: `Your time ended without a check-in, so the ${dollars(b.deposit)} goes to ${barber}.`,
    }[p];
    return h("li.booking", { class: `phase-${p}`, id: `b-${b.id}` },
      h("div.booking-main",
        h("p.booking-when", this.when(b.start, true)),
        h("p.booking-sub", `${b.slotMins} min · ${dollars(b.deposit)} deposit held${b.viaWaitlist ? " · from the waitlist" : ""}`),
        h("p.booking-words", words),
        p === "free-cancel" ? h("p.small", { "data-until": cutoffAt(b), "data-words": "Free to cancel for another" }, "") : null,
      ),
      acts.length ? h("div.booking-acts",
        acts.includes("check-in") && this.c.terms.price > 0n ? h("button.btn.primary", { type: "button", "data-focus": `pay-${b.id}`, onclick: () => void this.checkIn(b, true) }, `Check in and pay ${dollars(this.c.terms.price)}`) : null,
        acts.includes("check-in") ? h("button.btn", { type: "button", "data-focus": `checkin-${b.id}`, class: this.c.terms.price > 0n ? "ghost" : "primary", onclick: () => void this.checkIn(b, false) }, this.c.terms.price > 0n ? "Just check in" : "Check in") : null,
        acts.includes("cancel") ? h("button.btn.quiet", { type: "button", "data-focus": `cancel-${b.id}`, onclick: () => void this.cancel(b) }, p === "free-cancel" ? "Cancel" : "Cancel anyway") : null,
      ) : null,
    );
  }

  private dayStrip(now: number) {
    const c = this.c;
    const week = decodeWeek(c.terms.week);
    const days: DayKey[] = [];
    let d = dayKey(now, c.timeZone);
    for (let i = 0; i < DAYS_AHEAD && days.length < 12; i++, d = addDays(d, 1)) {
      if (slotsOn(d, week, c.timeZone, c.terms.slotMins).some((t) => t > now)) days.push(d);
    }
    if (this.day && !days.includes(this.day)) days.unshift(this.day);
    const marked = new Set(this.mine.filter((b) => isLive(b)).map((b) => dayKey(b.start, c.timeZone)));
    const offered = new Set(this.openOffers(this.v!, now).filter((o) => this.me && myTurn(o, this.me, now)).map((o) => dayKey(o.start, c.timeZone)));
    const pickDay = (k: string) => { this.day = k; this.dayChosen = true; void this.refresh(); };
    const onKey = (e: KeyboardEvent) => {
      const at = days.indexOf(this.day!);
      const to = e.key === "ArrowRight" ? at + 1 : e.key === "ArrowLeft" ? at - 1 : e.key === "Home" ? 0 : e.key === "End" ? days.length - 1 : -2;
      if (to === -2) return;
      e.preventDefault();
      const k = days[Math.max(0, Math.min(days.length - 1, to))];
      (this.main.querySelector(`[data-day="${k}"]`) as HTMLElement | null)?.focus();
      if (k !== this.day) pickDay(k);
    };
    return h("div.days", { role: "tablist", "aria-label": "Days", onkeydown: onKey },
      days.map((k) => {
        const [wd, num, mon] = dayLabel(k).split(" ");
        return h("button.day", {
          type: "button", role: "tab", "aria-selected": String(k === this.day), "data-day": k, tabindex: k === this.day ? "0" : "-1",
          onclick: () => pickDay(k),
        },
        h("span.day-wd", wd), h("span.day-n.num", num), h("span.sr-only", ` ${mon}`),
        offered.has(k) ? h("span.day-dot.offer-dot", { title: "A time opened up for you" }) : marked.has(k) ? h("span.day-dot", { title: "You're booked" }) : null);
      }),
    );
  }

  private daySection(now: number) {
    const c = this.c;
    const day = this.day!;
    const slots = slotsOn(day, decodeWeek(c.terms.week), c.timeZone, c.terms.slotMins);
    const upcoming = slots.filter((t) => t + c.terms.slotMins * 60 > now);
    const barber = this.isBarber();
    const past = barber ? slots.filter((t) => t + c.terms.slotMins * 60 <= now) : [];
    const free = upcoming.filter((t) => this.slotState(t, now).kind === "free").length;
    return h("section.day-section", { "aria-labelledby": "day-h" },
      h("header.section-head",
        h("h2#day-h", barber ? "Your day at the chair" : "Pick a time"),
        h("p.section-sub", `${dayLabel(day, true)}${this.zone()} · ${free} free`),
      ),
      this.dayStrip(now),
      !slots.length ? h("p.empty", "The chair is closed this day.") : null,
      slots.length && !upcoming.length && !past.length ? h("p.empty", "Every time this day has passed.") : null,
      h("ol.slots", [...past, ...upcoming].map((t) => this.slotRow(t, now))),
    );
  }

  private slotState(t: number, now: number):
    | { kind: "free" } | { kind: "past" } | { kind: "closed" }
    | { kind: "taken"; b?: Booking } | { kind: "mine"; b: Booking }
    | { kind: "offer"; o: Offer } {
    const b = this.bookingAt(t);
    if (b && this.me && b.client === this.me) return { kind: "mine", b };
    if (this.v!.taken.get(t)) return { kind: "taken", b };
    if (t <= now) return { kind: "past" };
    if (this.v!.closed.has(t)) return { kind: "closed" };
    const o = this.v!.offers.get(t);
    if (o && turnAt(o, now).kind === "turn") return { kind: "offer", o };
    return { kind: "free" };
  }

  private slotRow(t: number, now: number) {
    const c = this.c;
    const s = this.slotState(t, now);
    const time = h("span.slot-time.num", clock(t, c.timeZone));
    const barber = this.isBarber();
    switch (s.kind) {
      case "free":
        return h("li.slot.free", time, h("span.slot-what", "Free"),
          this.canAct() && !barber && !c.terms.paused ? h("button.btn.small", { type: "button", "data-focus": `book-${t}`, onclick: () => void this.book(t) }, "Book") : null);
      case "past":
        return h("li.slot.past", time, h("span.slot-what", "Passed"));
      case "closed":
        return h("li.slot.closed", time, h("span.slot-what", "Closed by the barber"));
      case "mine":
        return h("li.slot.mine", time, h("span.slot-what", h("b", "You"), ` · ${STATE_WORDS[s.b.state]}`),
          isLive(s.b) ? h("a.btn.small.ghost", { href: `#b-${s.b.id}`, onclick: (e: Event) => { e.preventDefault(); document.getElementById(`b-${s.b.id}`)?.scrollIntoView({ block: "center" }); } }, "See it") : null);
      case "offer": {
        const turn = turnAt(s.o, now);
        const mine = this.me ? myTurn(s.o, this.me, now) : null;
        if (turn.kind !== "turn") return h("li.slot.free", time, h("span.slot-what", "Free"));
        return h("li.slot.offered", { class: mine ? "for-me" : undefined }, time,
          h("span.slot-what",
            mine && now >= mine.opens ? h("b", "Your turn") : barber ? `${firstName(turn.who, this.me, this.names)}'s turn` : `Waitlist's turn (${turn.index + 1} of ${s.o.who.length})`,
            h("span.mini-turn", { "data-from": turn.opens, "data-until": turn.closes, "aria-hidden": "true" }, h("span.turn-fill"))),
          h("span.slot-note.num", { "data-until": turn.closes, "data-words": "" }, mmss(turn.closes - now)));
      }
      case "taken": {
        const b = s.b;
        if (!barber || !b) return h("li.slot.taken", time, h("span.slot-what", "Booked"));
        const rec = this.records.get(b.client);
        const acts = barberActions(b, now);
        return h("li.slot.taken.barber-row", { class: `state-${b.state}` }, time,
          h("span.slot-what",
            h("span", h("b", firstName(b.client, this.me, this.names)), ` · ${isLive(b) ? (now >= slotEnd(b) ? "Didn't check in" : now + CHECK_IN_EARLY >= b.start ? "Check-in open" : "Booked") : STATE_WORDS[b.state]}`,
            b.viaWaitlist ? " · from the waitlist" : ""),
            rec ? h("span.client-rec", clientLine(rec)) : null),
          this.canAct() && acts.length ? h("span.slot-acts",
            acts.includes("settle") ? h("button.btn.small.primary", { type: "button", onclick: () => void this.simple({ fn: "settleNoShow", id: b.id }, `${firstName(b.client, null, this.names)} didn't come`, `The ${dollars(b.deposit)} deposit comes to you, and it counts as a no-show on their record here.`, `Take the ${dollars(b.deposit)}`) }, `Take ${dollars(b.deposit)}`) : null,
            acts.includes("cancel") ? h("button.btn.small.quiet", { type: "button", onclick: () => void this.barberCancel(b) }, "Cancel") : null,
            acts.includes("wasnt-here") ? h("button.btn.small.quiet", { type: "button", onclick: () => void this.wasntHere(b) }, "Wasn't here") : null,
            b.state === "no-show" ? h("button.btn.small.quiet", { type: "button", onclick: () => void this.block(b.client) }, "Stop their bookings") : null,
          ) : null,
        );
      }
    }
  }

  private waitlistSection(now: number, live: Booking[]) {
    const c = this.c;
    const w = this.myWaiter();
    const count = this.v!.waitlist.length;
    if (w) {
      const place = this.v!.waitlist.findIndex((x) => x === w) + 1;
      const moving = w.moveFrom ? this.mine.find((b) => b.id === w.moveFrom) : undefined;
      return h("section.waitlist", { "aria-labelledby": "wait-h" },
        h("h2#wait-h", "You're on the waitlist"),
        h("p", `For any time from ${this.when(Math.max(w.from, now))} to ${this.when(w.until)}${moving && isLive(moving) ? `, earlier than your ${this.when(moving.start)} booking` : ""}. You're ${ordinal(place)} of ${count}.`),
        h("p.small", "When a time opens, each person waiting gets 15 minutes to take it, in the order they joined. The chat in the Polkadot app tells you when it's your turn."),
        this.canAct() ? h("button.btn.quiet", { type: "button", onclick: () => void this.simple({ fn: "leaveWaitlist", chair: c.id }, "Leave the waitlist", "You won't be offered times that open up at this chair.", "Leave") }, "Leave the waitlist") : null,
      );
    }
    const later = live.filter((b) => b.start > now + MOVE_LEAD).sort((a, b) => b.start - a.start)[0];
    return h("section.waitlist", { "aria-labelledby": "wait-h" },
      h("h2#wait-h", later ? "Want an earlier time?" : "Nothing that suits you?"),
      h("p", later
        ? `Join the waitlist and you'll be offered any time that opens up before your ${this.when(later.start)} booking. Taking it moves your booking and its deposit.`
        : `Join the waitlist and you'll be offered times other people give up, in the order you joined. ${count ? `${count} ${count === 1 ? "person is" : "people are"} waiting.` : "Nobody is waiting yet."}`),
      this.canAct() && !c.terms.paused ? h("button.btn", { type: "button", "data-focus": "join", onclick: () => void this.join(later) }, "Join the waitlist") : null,
    );
  }

  private barberPanel(now: number) {
    const c = this.c;
    const v = this.v!;
    const today = [...v.bookings.values()].filter((b) => dayKey(b.start, c.timeZone) === dayKey(now, c.timeZone));
    const coming = today.filter((b) => isLive(b) && slotEnd(b) > now).length;
    const came = today.filter((b) => b.state === "checked-in").length;
    const toSettle = [...v.bookings.values()].filter((b) => isLive(b) && slotEnd(b) <= now);
    const link = `${this.ctx.appUrl}#c=${c.id}`;
    return h("section.barber", { "aria-labelledby": "barber-h" },
      h("h2#barber-h", "Your chair today"),
      h("dl.tally",
        h("div", h("dt", "Still coming"), h("dd.num", String(coming))),
        h("div", h("dt", "Came in"), h("dd.num", String(came))),
        h("div", h("dt", "Waiting for a time"), h("dd.num", String(v.waitlist.length))),
      ),
      toSettle.length ? h("p.note.warn", `${toSettle.length === 1 ? "One booking" : `${toSettle.length} bookings`} ended without a check-in. Take the deposit from the day's list below.`) : null,
      h("div.row",
        h("button.btn.small", { type: "button", onclick: () => void copy(link) }, "Copy the booking link"),
        this.canAct() ? h("button.btn.small.ghost", { type: "button", onclick: () => void this.pause(!c.terms.paused) }, c.terms.paused ? "Take bookings again" : "Pause new bookings") : null,
      ),
      h("p.small", "Clients book from the link, in the Polkadot app. The chat tells you when someone books, cancels or checks in."),
    );
  }

  private rules(c: Chair) {
    const b = this.barberName();
    const cut = c.terms.cutoffMins >= 60 ? `${c.terms.cutoffMins / 60} hour${c.terms.cutoffMins === 60 ? "" : "s"}` : `${c.terms.cutoffMins} minutes`;
    return h("section.rules", { "aria-labelledby": "rules-h" },
      h("h2#rules-h", "The chair's rules"),
      h("ul", this.isBarber()
        ? [
          h("li", `A booking holds a ${dollars(c.terms.deposit)} deposit in the chair's contract, not with you.`),
          h("li", "Clients check in at the chair, from 15 minutes before their time until it ends, and get the deposit back. They can pay you for the cut in the same approval."),
          h("li", `A client who doesn't come, or cancels later than ${cut} before, gives you the deposit. If you cancel, it always goes back to them.`),
          h("li", "A time someone gives up goes to the waitlist first: 15 minutes for each person, in the order they joined. Then anyone can book it."),
          h("li", `Each client can hold ${MAX_HELD} bookings here at once. If someone checks in and wasn't really there, you have two days to mark it, and it goes on their record here.`),
        ]
        : [
          h("li", `Booking holds a ${dollars(c.terms.deposit)} deposit in the chair's contract, not with ${b}.`),
          h("li", "Check in at the chair, from 15 minutes before your time until it ends, and the deposit comes back. You can pay for the cut in the same approval."),
          h("li", `Don't come, or cancel later than ${cut} before, and the deposit goes to ${b}. If ${b} cancels, it always comes back.`),
          h("li", "A time someone gives up goes to the waitlist first: 15 minutes for each person, in the order they joined. Then anyone can book it."),
          h("li", `You can hold ${MAX_HELD} bookings here at once. If you check in and weren't really there, ${b} has two days to mark it, and that goes on your record here.`),
        ]),
      ),
      this.o.demo
        ? h("p.small", "This sample runs on a pretend chain. Real chairs live in a ", h("a", { href: `https://blockscout-passet-hub.parity-testnet.parity.io/address/${deployments.contracts.OpenChair.address}`, target: "_blank", rel: "noopener" }, "public contract"), " on the Paseo test network, so anyone can check a chair's record.")
        : h("p.small", "Paseo test network. The contract is ", h("a", { href: `https://blockscout-passet-hub.parity-testnet.parity.io/address/${this.b.contract()}`, target: "_blank", rel: "noopener" }, "public"), ", so anyone can check a chair's record."),
    );
  }

  /** Moves every countdown on the page, and refreshes when one runs out. */
  private updateClocks() {
    if (!this.v || this.stop) return;
    const now = this.b.now();
    let expired = false;
    for (const el of this.main.querySelectorAll<HTMLElement>("[data-until]")) {
      const until = Number(el.dataset.until);
      const from = Number(el.dataset.from ?? 0);
      const left = until - now;
      if (left <= 0 && left > -2) expired = true;
      const fill = el.querySelector<HTMLElement>(".turn-fill");
      if (fill && from) fill.style.transform = `scaleX(${Math.max(0, Math.min(1, left / Math.max(1, until - from)))})`;
      const text = el.classList.contains("turn") ? el.querySelector<HTMLElement>(".turn-left") : el.dataset.words !== undefined ? el : null;
      if (text) {
        const words = el.dataset.words;
        text.textContent = words ? `${words} ${span(left)}` : mmss(left);
      }
      if (el.classList.contains("turn")) el.classList.toggle("last", left < 120);
    }
    if (expired) void this.refresh(true);
  }

  // ------------------------------------------------------------------ actions

  private needAccount(): boolean {
    if (this.me) return false;
    if (this.o.demo) return true;
    void openSheet({
      title: "Waiting for your account",
      lede: NOT_SIGNED_IN,
      confirm: "Ask the app again",
      run: async () => { await this.ctx.session?.retry(); await this.refresh(); },
    });
    return true;
  }

  private send = async (call: Call, status: (s: string) => void) => {
    const p = await this.b.prepare(call);
    await this.b.send(p, status);
  };

  private async after(ok: boolean, words: string) {
    if (!ok) return;
    toast(words, "ok");
    announce(words);
    await this.refresh();
  }

  private funds(need: bigint): SheetRow | null {
    if (this.balance === null || need === 0n) return null;
    return { label: "Your CASH", value: this.balance >= need ? dollars(this.balance) : h("span.bad", `${dollars(this.balance)}: not enough. Add test CASH in the Polkadot app first.`) };
  }

  private async book(start: number) {
    if (this.needAccount()) return;
    const c = this.c;
    const barber = this.barberName();
    const rows: SheetRow[] = [
      { label: "When", value: `${this.when(start, true)}${this.zone()}`, strong: true },
      { label: "Deposit", value: `${dollars(c.terms.deposit)}, held by the chair` },
      { label: "It comes back", value: `when you check in, or if you cancel before ${this.when(start - c.terms.cutoffMins * 60)}` },
      { label: `It goes to ${barber}`, value: "if you don't come, or cancel after that" },
      { label: "The cut", value: c.terms.price ? `${dollars(c.terms.price)}, paid at the chair` : "paid at the chair" },
    ];
    const f = this.funds(c.terms.deposit);
    if (f) rows.push(f);
    const ok = await openSheet({
      title: `Book ${this.when(start)}`,
      rows,
      note: this.o.demo ? undefined : "The Polkadot app asks twice the first time: once to let the chair hold the deposit, once for the booking.",
      confirm: `Book and hold ${dollars(c.terms.deposit)}`,
      demo: !!this.o.demo,
      run: (status) => this.send({ fn: "book", chair: c.id, start, deposit: c.terms.deposit }, status),
    });
    await this.after(ok, `Booked ${this.when(start)}`);
  }

  private async take(o: Offer, moving: Booking | undefined) {
    if (this.needAccount()) return;
    const c = this.c;
    const rows: SheetRow[] = [{ label: "New time", value: `${this.when(o.start, true)}${this.zone()}`, strong: true }];
    if (moving) rows.push({ label: "Instead of", value: `${this.when(moving.start, true)}, which goes to the next person waiting` }, { label: "Deposit", value: `your ${dollars(moving.deposit)} moves with you` });
    else rows.push({ label: "Deposit", value: `${dollars(c.terms.deposit)}, held by the chair` });
    rows.push({ label: "Free to cancel until", value: this.when(o.start - c.terms.cutoffMins * 60) });
    const ok = await openSheet({
      title: `Take ${this.when(o.start)}`,
      rows,
      confirm: moving ? "Move my booking here" : `Take it and hold ${dollars(c.terms.deposit)}`,
      demo: !!this.o.demo,
      run: (status) => this.send({ fn: "take", chair: c.id, start: o.start, deposit: moving ? 0n : c.terms.deposit }, status),
    });
    await this.after(ok, `${this.when(o.start)} is yours`);
  }

  private async cancel(b: Booking) {
    const now = this.b.now();
    const free = phase(b, now) === "free-cancel";
    const ok = await openSheet({
      title: `Cancel ${this.when(b.start)}?`,
      lede: free
        ? `Your ${dollars(b.deposit)} comes back, and the time goes to the waitlist.`
        : `It's past the free-cancel time, so your ${dollars(b.deposit)} goes to ${this.barberName()}. The time goes to the waitlist.`,
      confirm: free ? "Cancel and get my deposit back" : `Cancel and give up ${dollars(b.deposit)}`,
      tone: free ? "primary" : "danger",
      demo: !!this.o.demo,
      run: (status) => this.send({ fn: "cancel", id: b.id }, status),
    });
    await this.after(ok, free ? `Cancelled. ${dollars(b.deposit)} is on its way back.` : "Cancelled");
  }

  private async checkIn(b: Booking, pay: boolean) {
    const c = this.c;
    const rows: SheetRow[] = [
      { label: "Your deposit", value: `${dollars(b.deposit)} comes back` },
    ];
    if (pay) rows.push({ label: `Pay ${this.barberName()}`, value: `${dollars(c.terms.price)} for the cut`, strong: true });
    const f = this.funds(pay ? c.terms.price : 0n);
    if (f) rows.push(f);
    const ok = await openSheet({
      title: pay ? `Check in and pay ${dollars(c.terms.price)}` : "Check in",
      lede: "Check in when you're at the chair. If you weren't, the barber can mark it within two days.",
      rows,
      note: pay && !this.o.demo ? "One approval in the Polkadot app does both." : undefined,
      confirm: pay ? `Check in and pay ${dollars(c.terms.price)}` : "Check in",
      demo: !!this.o.demo,
      run: (status) => this.send({ fn: "checkIn", id: b.id, pay: pay ? { to: c.barberAccount, amount: c.terms.price } : null }, status),
    });
    await this.after(ok, pay ? `Checked in and paid. ${dollars(b.deposit)} is back.` : `Checked in. ${dollars(b.deposit)} is back.`);
  }

  private async join(later: Booking | undefined) {
    if (this.needAccount()) return;
    const c = this.c;
    const now = this.b.now();
    const week = decodeWeek(c.terms.week);
    const days: DayKey[] = [];
    let d = dayKey(now, c.timeZone);
    for (let i = 0; i < DAYS_AHEAD; i++, d = addDays(d, 1)) if (slotsOn(d, week, c.timeZone, c.terms.slotMins).length) days.push(d);
    if (later) {
      const last = dayKey(later.start, c.timeZone);
      while (days.length && days[days.length - 1] > last) days.pop();
    }
    const lastSlot = (k: DayKey) => { const s = slotsOn(k, week, c.timeZone, c.terms.slotMins); return s[s.length - 1] ?? now; };
    const until = h("select#wait-until", days.map((k, i) => h("option", { value: k, selected: i === days.length - 1 }, dayLabel(k, true))));
    const move = later ? h("input#wait-move", { type: "checkbox", checked: true }) : null;
    const body = h("div.form",
      h("div.field", h("label", { for: "wait-until" }, "Any time up to the end of"), until),
      move ? h("label.check", move, h("span", `Move my ${this.when(later!.start)} booking if I take one. Its deposit moves too, and it goes to the next person waiting.`)) : null,
    );
    const ok = await openSheet({
      title: "Join the waitlist",
      lede: "When someone gives up a time, the first person waiting gets 15 minutes to take it, then the next. The chat in the Polkadot app tells you when it's your turn.",
      body,
      confirm: "Join the waitlist",
      demo: !!this.o.demo,
      run: (status) => {
        const k = (until as HTMLSelectElement).value as DayKey;
        const moving = later && (move as HTMLInputElement).checked;
        const to = moving ? Math.min(lastSlot(k), later!.start - 1) : lastSlot(k);
        return this.send({ fn: "joinWaitlist", chair: c.id, from: now, until: to, moveFrom: moving ? later!.id : 0 }, status);
      },
    });
    await this.after(ok, "You're on the waitlist");
  }

  private async barberCancel(b: Booking) {
    const who = firstName(b.client, null, this.names);
    const ok = await openSheet({
      title: `Cancel ${who}'s ${this.when(b.start)}?`,
      lede: `${who} gets the ${dollars(b.deposit)} deposit back, the time closes, and it counts as a cancel by you on the chair's record.`,
      confirm: "Cancel their booking",
      tone: "danger",
      demo: !!this.o.demo,
      run: (status) => this.send({ fn: "barberCancel", id: b.id }, status),
    });
    await this.after(ok, "Cancelled. Their deposit is on its way back.");
  }

  private async wasntHere(b: Booking) {
    const who = firstName(b.client, null, this.names);
    const ok = await openSheet({
      title: `${who} wasn't here?`,
      lede: `${who} checked in for ${this.when(b.start)}. Mark it if they didn't actually come: it goes on their record at this chair. Their deposit has already gone back.`,
      confirm: "Mark it",
      tone: "danger",
      demo: !!this.o.demo,
      run: (status) => this.send({ fn: "wasntHere", id: b.id }, status),
    });
    await this.after(ok, "Marked on their record");
  }

  private async block(who: string) {
    const name = firstName(who, null, this.names);
    const ok = await openSheet({
      title: `Stop taking bookings from ${name}?`,
      lede: "Bookings they already hold stay. They come off the waitlist and can't book here again until you undo it.",
      confirm: "Stop their bookings",
      tone: "danger",
      demo: !!this.o.demo,
      run: (status) => this.send({ fn: "setBlocked", chair: this.c.id, who, on: true }, status),
    });
    await this.after(ok, `${name} can't book here now`);
  }

  private async pause(on: boolean) {
    const c = this.c;
    await this.simple({ fn: "setTerms", chair: c.id, terms: { ...c.terms, paused: on } },
      on ? "Pause new bookings" : "Take bookings again",
      on ? "Nobody can book or take a time until you switch it back. Bookings already made still count." : "Clients can book free times again.",
      on ? "Pause" : "Take bookings");
  }

  private async simple(call: Call, title: string, lede: string, confirm: string) {
    if (this.needAccount()) return;
    const ok = await openSheet({ title, lede, confirm, demo: !!this.o.demo, run: (status) => this.send(call, status) });
    await this.after(ok, "Done");
  }
}

function ordinal(n: number) {
  const s = n % 100 >= 11 && n % 100 <= 13 ? "th" : ({ 1: "st", 2: "nd", 3: "rd" } as Record<number, string>)[n % 10] ?? "th";
  return `${n}${s}`;
}

function clientLine(r: ClientRecord) {
  if (!r.kept && !r.late && !r.noShows) return "first visit";
  const parts = [`${r.kept} kept`];
  if (r.late) parts.push(`${r.late} late cancel${r.late === 1 ? "" : "s"}`);
  if (r.noShows) parts.push(`${r.noShows} no-show${r.noShows === 1 ? "" : "s"}`);
  if (r.disputes) parts.push(`${r.disputes} marked not here`);
  return parts.join(" · ");
}

async function copy(text: string) {
  try { await navigator.clipboard.writeText(text); toast("Link copied", "ok"); } catch { toast(text, "info", 8000); }
}

/** A stable name for a control, so focus can find it again after the page is redrawn. */
function focusKey(el: HTMLElement): string {
  const f = el.dataset.focus ?? (el.dataset.day ? `day:${el.dataset.day}` : el.id ? `#${el.id}` : null);
  return f ?? `${el.tagName}:${(el.textContent ?? "").trim().slice(0, 60)}`;
}

function refocus(root: HTMLElement, key: string) {
  for (const el of root.querySelectorAll<HTMLElement>("button, a, input, select, textarea, [tabindex]")) {
    if (focusKey(el) === key) { el.focus({ preventScroll: true }); return; }
  }
}
