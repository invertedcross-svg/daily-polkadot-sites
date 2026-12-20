// One restaurant, read from Paseo (or the sample). A guest picks how many people, a day and a
// time, leaves a name, and books; their booking then lives in a chat in the Polkadot app, and also
// here, where they can say they’re running late, cancel, or write to the restaurant. The owner gets
// three tabs instead: tonight’s plan, adding bookings that came by phone, and sharing and rules.
// Every write goes through the review sheet.

import { h, s, replace, toast, announce, reduceMotion } from "../ui/dom.ts";
import { photo, type PhotoName } from "../ui/photo.ts";
import { glide, pop, roll } from "../ui/motion.ts";
import { sealMark as seal } from "../ui/seal.ts";
import { openPanel, openSheet, type PanelAction, type SheetRow } from "../ui/sheet.ts";
import {
  MAX_ENTRIES, MAX_LATE, STATE_WORDS, canArrive, canClaim, canNoShow, canSayLate, depositFor, endOf, freeCancel, holdsTable, isEntry, isLive,
  noShowFrom, seatingsOn, staysOf, tableName, type Booking, type Restaurant,
} from "../domain/booking.ts";
import { addDays, clock, dayKey, dayLabel, encodeWeek, hoursText, zoneName, type DayKey } from "../domain/schedule.ts";
import { bestTable, openStarts, planAll } from "../domain/tables.ts";
import { dollars, parseDollars, UNIT } from "../domain/money.ts";
import { isZero } from "../domain/seal.ts";
import { guestPosts, emptyMemory } from "../worker/logic.ts";
import { ChainError, ERROR_WORDS, NOT_SIGNED_IN, type Backend, type Call } from "../chain/types.ts";
import { rememberChat, type Ctx } from "../app.ts";
import { STAGES, STAGE_NAMES, STAGE_WORDS, type Demo } from "../demo.ts";
import { demoOpener, liveOpener, type Opener } from "./sealed.ts";
import { planCount, planList, spanOf, timeline, type PlanRow } from "./plan.ts";

export interface RestaurantOpts { id: number; demo?: Demo }

type Tab = "plan" | "add" | "share";
const DAYS_AHEAD = 14;
const ENTRANCE_MS = 1800; // the longest entrance: the last plan bar finishing its wipe
const DAY = 86_400;

interface EntryRow { start: number; party: number; name: string; phone: string }

export class RestaurantScreen {
  private b!: Backend;
  private r: Restaurant | null = null;
  private me: string | null = null;
  private mine: Booking[] = [];
  private dayList: Booking[] = [];
  private rows: PlanRow[] = [];
  private notes = new Map<number, string[]>();
  private opener: Opener = liveOpener(null, () => null, (n) => crypto.getRandomValues(new Uint8Array(n)));
  private owed = 0n;
  private balance: bigint | null = null;
  private stop = false;
  private timer = 0;
  private tick = 0;
  private stale = false;
  private planX: number | null = null;
  private cover: HTMLElement | null = null; // built once, so the photo never reloads on a re-render
  private entered = false; // the entrance plays from the first render
  private enterAt = 0;
  private passPhoto: HTMLElement | null = null;
  private another = false; // once booked, the form for another table opens only when asked // when it started: a render inside the entrance carries it on where it was
  private freshId: number | null = null; // the booking just made: it lands as a reservation card
  private tapped: string | null = null; // the chip just pressed, for a small pop after the re-render
  private peek = new Set<number>(); // bookings whose "What the chat sent you" is open, kept across refreshes // where the owner left tonight’s plan scrolled sideways
  // The booking form.
  private party = 2;
  private stayAt: string | null = null;
  private day: DayKey | null = null;
  private chosen: number | null = null;
  private name = "";
  private phone = "";
  private request = "";
  // The owner’s side.
  private tab: Tab = "plan";
  private entries: EntryRow[] = [];

  constructor(private main: HTMLElement, private ctx: Ctx, private o: RestaurantOpts) {}

  destroy() { this.stop = true; clearInterval(this.timer); clearInterval(this.tick); window.removeEventListener("reserved:account", this.onAccount); }
  private onAccount = () => { void this.refresh(); };

  async start() {
    replace(this.main, h("section.page.loading-page", h("p", this.o.demo ? "Opening Cevichería Marisol…" : "Opening the restaurant…")));
    const d = this.o.demo;
    if (d) {
      this.b = d.chain;
      this.opener = demoOpener(d);
      if (d.prefill) { this.party = d.prefill.party; this.chosen = d.prefill.start; this.name = "Daniel Ruiz"; }
      if (d.tab) this.tab = d.tab;
      if (d.stage === "phone") this.entries = [
        { start: 0, party: 4, name: "Mrs Álvarez", phone: "+1 305 555 0172" },
        { start: 0, party: 2, name: "Jorge", phone: "" },
      ];
    } else {
      try { this.b = await this.ctx.reader(); } catch (e) { return this.failed(e); }
      window.addEventListener("reserved:account", this.onAccount);
      if (this.ctx.inHost) {
        // Signing and the key for sealed messages, only on a restaurant’s page.
        void this.ctx.paseo().then(async (p) => {
          this.b = p;
          const { sealSeed } = await import("../chain/host.ts");
          const { keyPair } = await import("../domain/seal.ts");
          const random = (n: number) => crypto.getRandomValues(new Uint8Array(n));
          const keys = keyPair(await sealSeed(this.ctx.store, random));
          this.opener = liveOpener(keys, () => this.b.me(), random);
          await this.refresh();
        }).catch(() => undefined);
      }
      const kept = await this.ctx.store.get<string>("guest-name").catch(() => null);
      if (kept) this.name = kept;
    }
    await this.refresh();
    if (d) {
      if (d.stage === "phone") {
        const r = this.r!;
        const seat = seatingsOn(r, this.day!);
        this.entries[0].start = seat.find((t) => clock(t, r.timeZone) === "8:30 PM") ?? seat[0];
        this.entries[1].start = seat.find((t) => clock(t, r.timeZone) === "7:30 PM") ?? seat[0];
        this.render();
      }
      if (d.stage === "booked" && this.mine.length) { const last = this.mine[this.mine.length - 1].id; this.peek.add(last); this.freshId = last; this.render(); }
      this.tick = window.setInterval(() => { d.chain.advance(1); }, 1000);
      this.timer = window.setInterval(() => { if (!document.hidden) void this.refresh(true); }, 15_000);
    } else {
      this.timer = window.setInterval(() => { if (!document.hidden) void this.refresh(true); }, 20_000);
    }
  }

  private failed(e: unknown) {
    const missing = e instanceof ChainError && e.code === "NotFound";
    const msg = e instanceof ChainError ? (ERROR_WORDS[e.code] ?? e.message) : "Paseo didn’t answer. Check your connection and try again.";
    replace(this.main, h("section.page.error-page",
      h("h1", missing ? "There’s no restaurant with that number" : "This restaurant didn’t open"),
      h("p", missing ? "The link may be from another site, or the number was typed wrong. Ask the restaurant to send it again." : msg),
      h("div.row",
        missing ? h("a.btn.primary", { href: "#r=0" }, "Open the test restaurant") : h("button.btn.primary", { type: "button", onclick: () => void this.start() }, "Try again"),
        h("a.btn.quiet", { href: "#demo" }, "See the sample restaurant")),
    ));
  }

  private async refresh(quiet = false): Promise<void> {
    if (this.stop) return;
    try {
      const r = await this.b.restaurant(this.o.id);
      const now = this.b.now();
      this.r = r;
      this.me = this.b.me();
      const all = this.me ? await this.b.myBookings(this.me).catch(() => [] as Booking[]) : [];
      this.mine = all.filter((x) => x.restaurant === r.id);
      if (!this.day) this.day = this.firstDay(r, now);
      if (this.chosen && dayKey(this.chosen, r.timeZone) !== this.day) this.day = dayKey(this.chosen, r.timeZone);
      await this.loadDay(r);
      if (this.stop) return;
      this.stale = false;
      this.render();
      if (this.me) {
        const me = this.me;
        void this.b.owed(me).then((x) => { if (x !== this.owed) { this.owed = x; this.render(); } }).catch(() => undefined);
        void this.b.balance().then((x) => { this.balance = x; }).catch(() => undefined);
      }
      if (!this.name && this.ctx.session?.username) this.name = this.ctx.session.username;
      if (this.isOwner()) void this.loadNotes(r);
      else if (this.mine.length) void this.loadMyNotes(r);
    } catch (e) {
      if (!this.r) { if (!quiet) this.failed(e); return; }
      if (!this.stale) { this.stale = true; this.render(); }
    }
  }

  /** Bookings holding a table that could overlap the chosen day. */
  private async loadDay(r: Restaurant) {
    const seat = seatingsOn(r, this.day!);
    const from = (seat[0] ?? this.b.now()) - r.rules.tableMins * 60;
    this.dayList = await this.b.plan(r.id, from, DAY + r.rules.tableMins * 60);
    const key = this.day!;
    this.rows = this.dayList.filter((b) => dayKey(b.start, r.timeZone) === key).map((b) => {
      const d = this.isOwner() ? this.opener.details(r, b) : null;
      return { b, name: d?.name || (isEntry(b) ? "Phone booking" : "Guest"), note: d?.note, phone: d?.phone, messages: this.notes.get(b.id)?.length ?? 0 } as PlanRow & { phone?: string };
    });
  }

  private async loadNotes(r: Restaurant) {
    const todo = this.dayList.filter((b) => !isEntry(b)).slice(0, 30);
    let changed = false;
    await Promise.all(todo.map(async (b) => {
      try {
        const list = await this.b.notes(b.id);
        const text = list.map((n, i) => `${n.fromRestaurant ? "You" : "Guest"}: ${this.opener.note(r, b, i, n.body) ?? "(sealed)"}`);
        if ((this.notes.get(b.id)?.length ?? -1) !== text.length) changed = true;
        this.notes.set(b.id, text);
      } catch { /* left out */ }
    }));
    if (changed && !this.stop) { for (const x of this.rows) x.messages = this.notes.get(x.b.id)?.length ?? 0; this.render(); }
  }

  private async loadMyNotes(r: Restaurant) {
    let changed = false;
    await Promise.all(this.mine.filter(isLive).map(async (b) => {
      try {
        const list = await this.b.notes(b.id);
        const text = list.map((n, i) => `${n.fromRestaurant ? r.name : "You"}: ${this.opener.note(r, b, i, n.body) ?? "(sealed)"}`);
        if ((this.notes.get(b.id)?.length ?? -1) !== text.length) changed = true;
        this.notes.set(b.id, text);
      } catch { /* left out */ }
    }));
    if (changed && !this.stop) this.render();
  }

  /** The first day to show: the day of your next booking, else today or the next open day. */
  private firstDay(r: Restaurant, now: number): DayKey {
    const next = this.mine.filter((b) => isLive(b) && endOf(b) > now).sort((a, b) => a.start - b.start)[0];
    if (next && !this.isOwner()) return dayKey(next.start, r.timeZone);
    if (this.isOwner()) return dayKey(now, r.timeZone);
    return this.openDays(r, now)[0] ?? dayKey(now, r.timeZone);
  }

  private openDays(r: Restaurant, now: number): DayKey[] {
    const out: DayKey[] = [];
    let d = dayKey(now, r.timeZone);
    for (let i = 0; i < DAYS_AHEAD; i++, d = addDays(d, 1)) if (seatingsOn(r, d).some((t) => t > now)) out.push(d);
    return out;
  }

  // ------------------------------------------------------------------ words

  private isOwner() { return !!this.me && !!this.r && this.r.owner === this.me; }
  private canAct() { return !!this.o.demo || this.ctx.inHost; }
  private when(ts: number, long = false) { return `${dayLabel(dayKey(ts, this.r!.timeZone), long)}, ${clock(ts, this.r!.timeZone)}`; }
  private zone() {
    const here = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return here === this.r!.timeZone ? "" : ` (${zoneName(this.r!.timeZone, this.b.now())})`;
  }
  /** The day's count as two unbroken lines, the first led by the time where it is given. */
  private countLines(lead: string): (string | HTMLElement)[] {
    if (!this.rows.length) return [`${lead}No bookings yet`];
    const [a, b] = planCount(this.rows);
    return b ? [`${lead}${a}`, h("br"), b] : [`${lead}${a}`];
  }

  private people(n: number) { return `${n} ${n === 1 ? "person" : "people"}`; }

  // ------------------------------------------------------------------ render

  private render() {
    if (!this.r) return;
    const had = document.activeElement instanceof HTMLElement && this.main.contains(document.activeElement) ? focusKey(document.activeElement) : null;
    const scroller = this.main.querySelector<HTMLElement>(".plan-scroll");
    if (scroller) this.planX = scroller.scrollLeft;
    const now = this.b.now();
    const owner = this.isOwner();
    replace(this.main,
      this.o.demo ? this.demoBar() : null,
      this.coverBlock(owner),
      h("article.page.restaurant", { class: [owner ? "is-owner" : "", this.entering() ? "enter" : ""].join(" ").trim() || undefined, style: this.entering() ? `--elapsed:${Math.round(performance.now() - (this.enterAt || performance.now()))}ms` : undefined },
        this.stale ? h("p.stale", { role: "status" }, "Couldn’t reach Paseo just now, so this may be out of date. ",
          h("button.linkish", { type: "button", onclick: () => void this.refresh() }, "Try again")) : null,
        this.head(),
        this.owed > 0n ? this.owedCard() : null,
        owner ? this.ownerSide(now) : this.guestSide(now),
      ),
    );
    if (had) refocus(this.main, had);
    this.afterRender();
    const plan = this.main.querySelector<HTMLElement>(".plan-scroll");
    if (plan) plan.scrollLeft = this.planX ?? Number(plan.dataset.focusX ?? 0) * plan.scrollWidth;
    // Names stay readable: a bar that starts under the sticky table column shifts its name to the
    // first visible pixel of the bar, as the page scrolls sideways.
    if (plan) {
      const pin = () => {
        const label = plan.querySelector<HTMLElement>(".lane-label");
        const edge = (label?.getBoundingClientRect().right ?? plan.getBoundingClientRect().left) + 8;
        for (const bar of plan.querySelectorAll<HTMLElement>(".bar")) {
          const r = bar.getBoundingClientRect();
          bar.style.setProperty("--pin", `${Math.max(0, Math.min(edge - r.left, r.width - 72))}px`);
        }
      };
      plan.addEventListener("scroll", pin, { passive: true });
      requestAnimationFrame(pin);
    }
    // On phone bookings, keep the newest booking being typed in view as it lands in the lanes.
    const ghosts = plan?.querySelectorAll<HTMLElement>(".bar.ghost");
    const g = ghosts?.[ghosts.length - 1];
    if (plan && g) {
      const pr = plan.getBoundingClientRect(), gr = g.getBoundingClientRect();
      if (gr.right > pr.right - 24 || gr.left < pr.left + 72) plan.scrollLeft += gr.left - pr.left - 96;
    }
    const stage = this.main.querySelector<HTMLElement>(".stage[aria-current]");
    const strip = stage?.parentElement;
    if (stage && strip && strip.scrollWidth > strip.clientWidth) strip.scrollLeft += stage.getBoundingClientRect().left - strip.getBoundingClientRect().left - 28;
    document.body.classList.toggle("night", owner);
  }

  /** The entrance runs for ENTRANCE_MS from the first render. The page re-renders on every change
   *  (a clock tick, data arriving), so a render inside that window keeps the class and sets
   *  --elapsed, which style.css subtracts from each delay: the animation carries on, not restarts. */
  private entering() { return !this.entered || performance.now() - this.enterAt < ENTRANCE_MS; }

  /** Motion after each render: selections glide, the Book label rolls, a new booking lands. */
  private afterRender() {
    for (const g of this.main.querySelectorAll<HTMLElement>("[data-glide-key]")) glide(g);
    // the stay on the evening lane slides from the last time to the new one
    const stay = this.main.querySelector<HTMLElement>(".ev-stay");
    const at = stay?.style.left ?? null;
    if (stay && at && this.stayAt && this.stayAt !== at && !reduceMotion()) {
      stay.animate([{ left: this.stayAt }, { left: at }], { duration: 380, easing: "cubic-bezier(0.16, 1, 0.3, 1)" });
    } else if (stay && !this.stayAt && !reduceMotion()) stay.classList.add("draw");
    this.stayAt = at;
    const label = this.main.querySelector<HTMLElement>(".book-bar .btn-label");
    if (label) roll(label, "book", label.dataset.text ?? "");
    if (this.tapped) { pop(this.main.querySelector(`[data-focus="${CSS.escape(this.tapped)}"], [data-day="${CSS.escape(this.tapped)}"]`)); this.tapped = null; }
    if (!this.entered) {
      this.entered = true;
      this.enterAt = performance.now();
      window.setTimeout(() => this.main.querySelector(".restaurant.enter")?.classList.remove("enter"), ENTRANCE_MS);
    }
    const fresh = this.freshId !== null ? this.main.querySelector<HTMLElement>(`#b-${this.freshId}`) : null;
    if (fresh) {
      // After a real booking the card may be below the fold: bring it up. In the sample it’s already in view.
      if (fresh.getBoundingClientRect().top > window.innerHeight * 0.85) fresh.scrollIntoView({ behavior: reduceMotion() ? "auto" : "smooth", block: "center" });
      window.setTimeout(() => { this.freshId = null; }, 2400);
    }
  }

  private demoBar() {
    const d = this.o.demo!;
    return h("aside.demo-bar", { "aria-label": "Sample controls" },
      h("p.demo-words", STAGE_WORDS[d.stage]),
      h("nav.stages", { "aria-label": "Moments in the sample" },
        STAGES.map((s, i) => h("a.stage", { href: s === "guest" ? "#demo" : `#demo=${s}`, "aria-current": s === d.stage ? "step" : undefined },
          h("span.stage-n", { "aria-hidden": "true" }, `${i + 1}`), STAGE_NAMES[s]))),
    );
  }

  private head() {
    const r = this.r!;
    const rules = r.rules;
    return h("div.r-head",
      rules.paused ? h("p.note.warn", this.isOwner() ? "You’ve paused online bookings. Bookings already made still stand." : "Online bookings are paused right now. Bookings already made still stand.") : null,
      !this.canAct() ? h("p.note", `Booking happens in the Polkadot app. Open this same link there on your phone to book a table at ${r.name}. Here you can see their hours and free times.`) : null,
      this.canAct() && !this.me && !this.o.demo ? h("p.note", "Waiting for the Polkadot app to sign you in. If it shows an approval prompt, approve it. ",
        h("button.linkish", { type: "button", onclick: () => void this.ctx.session?.retry().then(() => this.refresh()) }, "Ask again")) : null,
    );
  }

  /** The restaurant’s name over its photograph, full width, above the page. */
  private coverBlock(owner: boolean) {
    const r = this.r!;
    const open = hoursText(r.week);
    if (owner) {
      // The restaurant’s own side is the room after nine, seen from the kitchen: the pass under its
      // heat lamps, dimmed behind the name and the night’s count in lime.
      const now = this.b.now();
      this.passPhoto ??= photo("kitchen-pass", { eager: true, decorative: true, sizes: "100vw", className: "cover-photo pass" });
      return h("header.r-cover.owner-bar",
        this.passPhoto,
        h("div.r-title",
          h("h1", r.name),
          h("p.owner-now", ...this.countLines(`${clock(now, r.timeZone)} · `))));
    }
    this.cover ??= this.coverPhoto();
    return h("header.r-cover",
      this.cover,
      h("div.r-title",
        h("h1", r.name),
        h("p.r-hours", [r.place, open ? `${open}${this.zone()}` : "No opening hours set yet"].filter(Boolean).join(" · "))));
  }

  /** The house rules in one line: how long a table is kept, when cancelling stops being free, any deposit. */
  private rulesLine() {
    const rules = this.r!.rules;
    const facts: string[] = [`Tables are kept ${hours(rules.tableMins)}`, `free to cancel until ${hours(rules.cutoffMins)} before`];
    if (rules.depositFrom) facts.push(`${dollars(rules.depositPerGuest)} a guest deposit for ${rules.depositFrom} or more, returned when you arrive`);
    return `${facts.join(", ")}.`;
  }

  /** The sample restaurant has its own photographs; a restaurant on Paseo has none yet, so it
   *  gets a candlelit table, softened and dimmed, as a ground for its name rather than a picture
   *  pretending to be its food. */
  private coverPhoto(): HTMLElement {
    if (this.o.demo) return photo("marisol-ceviche", { eager: true, narrow: "marisol-ceviche-tall", sizes: "100vw", className: "cover-photo" });
    const name: PhotoName = "table-candle";
    return photo(name, { eager: true, decorative: true, sizes: "100vw", className: "cover-photo generic" });
  }

  private owedCard() {
    return h("section.note-card",
      h("p", `Paseo couldn’t send you ${dollars(this.owed)} earlier, so Reserved is keeping it for you.`),
      this.canAct() ? h("button.btn.small", { type: "button", onclick: () => void this.simple({ fn: "withdraw" }, "Withdraw what you’re owed", `${dollars(this.owed)} comes to your account.`, `Withdraw ${dollars(this.owed)}`) }, `Withdraw ${dollars(this.owed)}`) : null,
    );
  }

  // ------------------------------------------------------------------ guest

  private guestSide(now: number) {
    const live = this.mine.filter((b) => holdsTable(b) && endOf(b) + 3600 > now).sort((a, b) => a.start - b.start);
    const ended = this.mine.filter((b) => canClaim(b, now));
    // Once booked, the ticket owns the screen; booking a second table is one tap away.
    const closed = live.length > 0 && !this.another;
    return h("div.guest-cols", { class: closed ? "ticket-only" : undefined },
      live.length || ended.length ? h("section.mine", { "aria-labelledby": "mine-h" },
        h("h2#mine-h", live.length + ended.length === 1 ? "Your booking" : "Your bookings"),
        h("ul.booking-list", [...live, ...ended].map((b) => this.bookingCard(b, now))),
        closed ? h("p.book-another", h("button.text-link", { type: "button", "data-focus": "another", onclick: () => { this.another = true; this.render(); } }, "Book another table", h("span.arrow", { "aria-hidden": "true" }, "→"))) : null,
      ) : this.afterBook(),
      closed ? null : this.bookForm(now),
    );
  }

  /** Beside the form on wide screens, before the guest has a booking: what happens once they book. */
  private afterBook() {
    const r = this.r!;
    return h("aside.after-book", { "aria-labelledby": "after-h" },
      h("h2#after-h", "After you book"),
      h("p", `A chat with ${r.name} opens in the Polkadot app, starting with your booking. Write there to change the time or the number of people, and it checks for a free table first. If you’re running late, say so and they hold your table a little longer. Cancelling in the chat is free until ${hours(r.rules.cutoffMins)} before.`),
    );
  }

  /** The guest’s times as a page of the book: the evening drawn as a lane, where the chosen time’s
   *  stay draws in as the dashed lime mark the owner sees for a new booking, and under it the
   *  times written out hour by hour. */
  private evening(seat: number[], free: Set<number>, tableMins: number) {
    const r = this.r!;
    const tz = r.timeZone;
    const first = seat[0], end = seat[seat.length - 1] + tableMins * 60, span = Math.max(1, end - first);
    const pos = (t: number) => `${(((t - first) / span) * 100).toFixed(3)}%`;
    const byHour = new Map<string, number[]>();
    for (const t of seat) {
      const [hm, ap] = clock(t, tz).split(" ");
      const key = `${hm.split(":")[0]} ${ap ?? ""}`.trim();
      byHour.set(key, [...(byHour.get(key) ?? []), t]);
    }
    const ticks: number[] = [];
    const firstHour = seat.find((t) => clock(t, tz).includes(":00"));
    if (firstHour !== undefined) for (let t = firstHour; t < end; t += 3600) ticks.push(t);
    const c = this.chosen;
    return h("div.evening",
      h("div.ev-lane", { "aria-hidden": "true" },
        ticks.map((t) => h("span.ev-tick", { style: `left:${pos(t)}` }, h("b", clock(t, tz).split(":")[0]))),
        c ? h("span.ev-stay", { style: `left:${pos(c)};width:${((tableMins * 60 / span) * 100).toFixed(3)}%` },
          h("span", `${clock(c, tz).split(" ")[0]} to ${clock(c + tableMins * 60, tz).split(" ")[0]}`)) : h("span.ev-empty", "Pick a time to see your table’s evening")),
      h("div.ledger", { "data-glide-key": "time" },
        [...byHour].map(([hour, ts]) => h("div.ledger-row",
          h("span.ledger-h", { "aria-hidden": "true" }, h("b", hour.split(" ")[0]), h("small", hour.split(" ")[1] ?? "")),
          ts.map((t) => h("button.chip.time", {
            type: "button", "aria-pressed": String(t === c), disabled: !free.has(t), "data-focus": `t-${t}`,
            "aria-label": `${clock(t, tz)}${free.has(t) ? "" : ", full"}`,
            onclick: () => { this.chosen = t; this.tapped = `t-${t}`; this.render(); },
          }, `:${clock(t, tz).split(" ")[0].split(":")[1]}`))))),
    );
  }

  private bookForm(now: number) {
    const r = this.r!;
    const rules = r.rules;
    const days = this.openDays(r, now);
    if (this.day && !days.includes(this.day)) days.unshift(this.day);
    const seat = seatingsOn(r, this.day!).filter((t) => t > now + 15 * 60);
    const held = staysOf(this.dayList);
    const free = new Set(openStarts(r.tables, held, seat, this.party, rules.tableMins));
    if (this.chosen && !free.has(this.chosen)) this.chosen = null;
    const maxParty = Math.min(rules.maxParty, 12);
    const deposit = depositFor(rules, this.party);
    const ready = !!this.chosen && this.name.trim().length > 0 && this.canAct() && !rules.paused && !!this.me;
    const pickDay = (k: string) => { this.day = k; this.chosen = null; void this.refresh(); };
    const dayKeys = (e: KeyboardEvent) => {
      const at = days.indexOf(this.day!);
      const to = e.key === "ArrowRight" ? at + 1 : e.key === "ArrowLeft" ? at - 1 : -2;
      if (to === -2) return;
      e.preventDefault();
      const k = days[Math.max(0, Math.min(days.length - 1, to))];
      if (k !== this.day) pickDay(k);
    };
    const nameIn = h("input#g-name", { type: "text", autocomplete: "name", maxlength: "60", value: this.name, placeholder: "The name for the table" });
    nameIn.addEventListener("input", () => { this.name = nameIn.value; go.disabled = !(this.chosen && this.name.trim() && this.canAct() && !rules.paused && this.me); });
    const phoneIn = h("input#g-phone", { type: "tel", autocomplete: "tel", maxlength: "30", value: this.phone, placeholder: "Optional" });
    phoneIn.addEventListener("input", () => { this.phone = phoneIn.value; });
    const reqIn = h("textarea#g-req", { rows: "2", maxlength: "160", placeholder: "Optional. A birthday, a high chair, an allergy…" }, this.request);
    reqIn.addEventListener("input", () => { this.request = reqIn.value; });
    const label = this.chosen ? `Book ${this.when(this.chosen)} for ${this.party}` : "Pick a time";
    const go = h("button.btn.primary.big", { type: "button", "data-focus": "book", "aria-label": label, disabled: !ready, onclick: () => void this.book() }, h("span.btn-label", { "data-text": label }, label));
    return h("section.book", { "aria-labelledby": "book-h" },
      h("h2#book-h", this.mine.some(isLive) ? "Book another table" : "Book a table"),
      h("fieldset.field",
        h("legend", "How many people"),
        h("div.party-row",
          tableSketch(this.party, Math.min(maxParty, 8), this.tapped === `party-${this.party}`),
          h("div.chips.party", { "data-glide-key": "party" }, maxParty > 0 ? Array.from({ length: maxParty }, (_, i) => i + 1).map((n) =>
            h("button.chip", { type: "button", "aria-pressed": String(n === this.party), "data-focus": `party-${n}`, onclick: () => { this.party = n; this.tapped = `party-${n}`; this.render(); } }, `${n}`)) : null)),
        rules.maxParty < 40 ? h("p.hint", `For more than ${rules.maxParty}, call the restaurant.`) : null,
      ),
      h("fieldset.field",
        h("legend", "Day"),
        days.length ? h("div.days", { role: "radiogroup", "aria-label": "Day", onkeydown: dayKeys, "data-glide-key": "day" },
          days.map((k) => {
            const [wd, num, mon] = dayLabel(k).split(" ");
            return h("button.day", { type: "button", role: "radio", "aria-checked": String(k === this.day), "data-day": k, tabindex: k === this.day ? "0" : "-1", onclick: () => pickDay(k) },
              h("span.day-wd", wd), h("span.day-n.num", num), h("span.day-mon", mon));
          })) : h("p.empty", "There are no open days in the next two weeks."),
      ),
      h("fieldset.field",
        h("legend", `Time${this.zone()}`),
        !seat.length ? h("p.empty", "No more times this day.")
          : !free.size ? h("p.empty", `No table for ${this.party} left this day. Try another day, or fewer people.`)
          : this.evening(seat, free, rules.tableMins),
      ),
      h("div.form",
        h("div.field", h("label", { for: "g-name" }, "Name"), nameIn),
        h("div.field", h("label", { for: "g-phone" }, "Phone"), phoneIn),
        h("div.field", h("label", { for: "g-req" }, "Anything the restaurant should know"), reqIn),
        h("p.hint", isZero(r.sealKey)
          ? "Only this restaurant can see what you write here, but they haven’t turned on messages yet, so it isn’t sent with the booking."
          : "Only you and the restaurant can read your name, phone and note. They’re sealed before they leave your phone."),
      ),
      deposit > 0n ? h("p.deposit", `A ${dollars(deposit)} deposit is held while you’re booked. It comes back when you arrive, or if you cancel at least ${hours(r.rules.cutoffMins)} before.`) : null,
      h("div.book-bar", go),
      h("p.hint", "After you book, a chat with the restaurant opens in the Polkadot app. Use it to change the time, say you’re running late, or ask them anything."),
      h("p.house", h("strong", "House rules. "), this.rulesLine()),
    );
  }

  private bookingCard(b: Booking, now: number) {
    const r = this.r!;
    const acts: { id: string; label: string; tone?: string; run: () => void }[] = [];
    if (this.canAct()) {
      if (canSayLate(b, now)) acts.push({ id: "late", label: "I’m running late", run: () => void this.late(b) });
      if (isLive(b) && now < b.start) acts.push({ id: "change", label: "Change", tone: "fill", run: () => void this.change(b) });
      if (isLive(b) && !isZero(r.sealKey) && !isZero(b.guestKey)) acts.push({ id: "msg", label: "Message", run: () => void this.message(b) });
      if (isLive(b) && now < b.start + 15 * 60) acts.push({ id: "cancel", label: "Cancel", tone: "quiet", run: () => void this.cancel(b) });
      if (canClaim(b, now)) acts.push({ id: "claim", label: `Get my ${dollars(b.deposit)} back`, run: () => void this.claim(b) });
    }
    const state = b.state === "arrived" ? "You’re seated. Enjoy your meal."
      : canClaim(b, now) ? `The restaurant never marked this booking, so your ${dollars(b.deposit)} deposit can come back to you.`
      : b.late ? `You said you’re running ${b.late} minutes late. Your table is held until ${clock(noShowFrom(b), r.timeZone)}.`
      : b.deposit > 0n ? (freeCancel(b, now) ? `Your ${dollars(b.deposit)} deposit comes back when you arrive, or if you cancel before ${this.when(b.start - b.cutoffMins * 60)}.` : `Your ${dollars(b.deposit)} deposit comes back when you arrive. It’s too late to cancel and get it back.`)
      : "";
    const chat = isLive(b) && b.start > now ? guestPosts(emptyMemory(), r, [{ ...b, bookedAt: now }], new Map(), now, "en").posts[0] : undefined;
    const msgs = this.notes.get(b.id) ?? [];
    return h("li.booking.night-scope", { id: `b-${b.id}`, class: `s-${b.state}${b.id === this.freshId ? " fresh" : ""}` },
      isLive(b) ? seal(b.state === "arrived" ? "Seated" : "Held for you", `seal-${b.id}`) : null,
      h("div.booking-main",
        h("p.booking-when", this.when(b.start, true)),
        h("p.booking-sub", `${r.name} · ${this.people(b.party)} · ${tableName(b.table)}${b.state !== "booked" ? ` · ${STATE_WORDS[b.state]}` : b.coming ? " · confirmed" : ""}`),
        state ? h("p.booking-words", state) : null,
      ),
      msgs.length ? h("ul.msgs", { "aria-label": "Messages" }, msgs.slice(-4).map((m) => h("li", m))) : null,
      acts.length ? h("div.booking-acts", acts.map((a) => h("button.btn.small", { type: "button", class: a.tone ?? "ghost", "data-focus": `${a.id}-${b.id}`, onclick: a.run }, a.label))) : null,
      chat ? h("details.chat-peek", {
        open: this.peek.has(b.id),
        ontoggle: (e: Event) => { const d = e.currentTarget as HTMLDetailsElement; if (d.open) this.peek.add(b.id); else this.peek.delete(b.id); },
      },
        h("summary", `Your chat with ${r.name}`),
        // The chat’s first messages, set like the transcript on the home page and arriving one
        // after another. Its buttons stay in the chat; the ticket above already offers them.
        h("ol.chat-thread", { "aria-label": `Messages from ${r.name}` },
          chat.text.split("\n\n").map((p, i) => h("li.bubble", { style: `--i:${i}` }, i === 0 ? h("span.bubble-from", r.name) : null, h("p", p)))),
      ) : null,
    );
  }

  // ------------------------------------------------------------------ owner

  private ownerSide(now: number) {
    const tabs: [Tab, string][] = [["plan", "Bookings"], ["add", "Add phone bookings"], ["share", "Settings"]];
    const onKey = (e: KeyboardEvent) => {
      const at = tabs.findIndex(([t]) => t === this.tab);
      const to = e.key === "ArrowRight" ? at + 1 : e.key === "ArrowLeft" ? at - 1 : -2;
      if (to === -2) return;
      e.preventDefault();
      this.tab = tabs[(to + tabs.length) % tabs.length][0];
      this.render();
      (this.main.querySelector(`[data-tab="${this.tab}"]`) as HTMLElement | null)?.focus();
    };
    return h("div.owner",
      h("div.tabs", { role: "tablist", "aria-label": "Your restaurant", onkeydown: onKey },
        tabs.map(([t, label]) => h("button.tab", { type: "button", role: "tab", id: `tab-${t}`, "data-tab": t, "aria-selected": String(t === this.tab), "aria-controls": "tab-panel", tabindex: t === this.tab ? "0" : "-1", onclick: () => { this.tab = t; this.render(); } }, label))),
      h("div#tab-panel", { role: "tabpanel", "aria-labelledby": `tab-${this.tab}` },
        this.tab === "plan" ? this.planTab(now) : this.tab === "add" ? this.addTab(now) : this.shareTab()),
    );
  }

  private ownerDays(now: number) {
    const r = this.r!;
    const days: DayKey[] = [];
    let d = dayKey(now, r.timeZone);
    for (let i = 0; i < DAYS_AHEAD; i++, d = addDays(d, 1)) if (seatingsOn(r, d).length) days.push(d);
    if (this.day && !days.includes(this.day)) days.unshift(this.day);
    const go = (k: string | undefined) => { if (!k || k === this.day) return; this.day = k; void this.refresh(); };
    const pick = h("select#day-pick", { "aria-label": "Day", onchange: (e: Event) => go((e.target as HTMLSelectElement).value) },
      days.map((k) => h("option", { value: k, selected: k === this.day }, k === dayKey(now, r.timeZone) ? `Today, ${dayLabel(k)}` : dayLabel(k, true))));
    const at = days.indexOf(this.day!);
    return h("div.day-step",
      h("button.icon-btn.step-btn", { type: "button", "aria-label": "Day before", disabled: at <= 0, onclick: () => go(days[at - 1]) }, "‹"),
      pick,
      h("button.icon-btn.step-btn", { type: "button", "aria-label": "Next day", disabled: at < 0 || at >= days.length - 1, onclick: () => go(days[at + 1]) }, "›"));
  }

  private planTab(now: number) {
    const r = this.r!;
    const seat = seatingsOn(r, this.day!);
    const span = spanOf(r, seat, this.rows);
    const pick = (x: PlanRow) => void this.detail(x as PlanRow & { phone?: string });
    const due = this.rows.filter((x) => x.b.state === "booked" && now >= noShowFrom(x.b) && now < endOf(x.b));
    return h("section.plan-tab",
      h("header.section-head",
        h("div.field.inline", h("label", { for: "day-pick" }, "Day"), this.ownerDays(now)),
        h("p.section-sub", ...this.countLines("")),
      ),
      due.length ? h("p.note.warn", `${due.map((x) => x.name).join(", ")} ${due.length === 1 ? "isn’t" : "aren’t"} marked as seated yet. Tap to mark them seated or a no-show.`) : null,
      span && this.rows.length ? h("div.by-table", h("h3.list-h.table-h", "By table"), timeline(r, this.rows, span, now, pick)) : null,
      h("div.by-time", h("h3.list-h", "By time"), planList(r, this.rows, now, pick)),
      h("p.hint", "New bookings also come into your bookings chat in the Polkadot app, with a summary each morning."),
    );
  }

  private async detail(x: PlanRow & { phone?: string }) {
    const r = this.r!;
    const b = x.b;
    const now = this.b.now();
    const msgs = this.notes.get(b.id) ?? [];
    const rows: SheetRow[] = [
      { label: "When", value: this.when(b.start, true) },
      { label: "Party", value: `${this.people(b.party)}, at a table for ${r.tables[b.table]}` },
      { label: "Status", value: b.late && isLive(b) ? `Running ${b.late} min late, held to ${clock(noShowFrom(b), r.timeZone)}` : b.coming && isLive(b) ? "Booked, and they confirmed they’re coming" : STATE_WORDS[b.state] },
    ];
    if (x.phone) rows.push({ label: "Phone", value: h("a", { href: `tel:${x.phone.replace(/[^+\d]/g, "")}` }, x.phone) });
    if (x.note) rows.push({ label: "Their note", value: x.note });
    if (b.deposit > 0n) rows.push({ label: "Deposit", value: `${dollars(b.deposit)}, returned when you mark them seated` });
    if (!isEntry(b)) rows.push({ label: "Booked", value: `${this.when(b.bookedAt)} in the Polkadot app` });
    const actions: PanelAction[] = [];
    if (canArrive(b, now)) actions.push({ id: "arrived", label: "Seated", tone: "primary" });
    if (canNoShow(b, now)) actions.push({ id: "noshow", label: "No-show", tone: "ghost" });
    if (!isEntry(b) && isLive(b) && !isZero(b.guestKey) && !isZero(r.sealKey)) actions.push({ id: "msg", label: "Message", tone: "ghost" });
    if (isLive(b) && now < endOf(b)) actions.push({ id: "cancel", label: "Cancel booking", tone: "quiet" });
    const body = msgs.length ? h("div.panel-msgs", h("h3", "Messages"), h("ul.msgs", msgs.map((m) => h("li", m)))) : undefined;
    const pick = await openPanel({
      title: `${x.name}, ${tableName(b.table)}`,
      lede: !canArrive(b, now) && isLive(b) && now < b.start ? `You can mark them seated from ${clock(b.start - 3600, r.timeZone)}, and a no-show from ${clock(noShowFrom(b), r.timeZone)}.` : undefined,
      rows, body, actions,
    });
    if (pick === "arrived") await this.simple({ fn: "arrived", id: b.id }, `${x.name} is seated`, b.deposit > 0n ? `Their ${dollars(b.deposit)} deposit goes back to them.` : "Their booking is marked as seated.", "Mark seated", false);
    if (pick === "noshow") await this.simple({ fn: "noShow", id: b.id }, `${x.name} didn’t come?`, b.deposit > 0n ? `The ${dollars(b.deposit)} deposit comes to you, and the table is free again.` : "The table is free again.", "Mark as no-show", false, "danger");
    if (pick === "cancel") await this.simple({ fn: "restaurantCancel", id: b.id }, `Cancel ${x.name}'s booking?`, `${isEntry(b) ? "The table is free again." : `They get a message in their chat${b.deposit > 0n ? ` and their ${dollars(b.deposit)} deposit back` : ""}.`} This can’t be undone.`, "Cancel booking", false, "danger");
    if (pick === "msg") await this.message(b, x.name);
  }

  private addTab(now: number) {
    const r = this.r!;
    const key = this.day!;
    const seat = seatingsOn(r, key).filter((t) => t + r.rules.tableMins * 60 > now);
    if (!this.entries.length) this.entries = [{ start: seat[0] ?? 0, party: 2, name: "", phone: "" }];
    for (const e of this.entries) if (!seat.includes(e.start)) e.start = seat[0] ?? 0;
    const ok = this.entries.filter((e) => e.name.trim() && e.start);
    const wants = ok.map((e) => ({ start: e.start, mins: r.rules.tableMins, party: e.party }));
    const fit = wants.length ? planAll(r.tables, staysOf(this.dayList), wants) : null;
    const tableFor = (e: EntryRow) => { const i = ok.indexOf(e); return fit?.ok && i >= 0 ? fit.tables[i] : null; };
    const stuck = fit && !fit.ok ? ok[fit.stuck] : null;
    const row = (e: EntryRow, i: number) => {
      const time = h("select", { "aria-label": `Booking ${i + 1}: time`, onchange: (ev: Event) => { e.start = Number((ev.target as HTMLSelectElement).value); this.render(); } },
        seat.map((t) => h("option", { value: String(t), selected: t === e.start }, clock(t, r.timeZone))));
      const party = h("select", { "aria-label": `Booking ${i + 1}: people`, onchange: (ev: Event) => { e.party = Number((ev.target as HTMLSelectElement).value); this.render(); } },
        Array.from({ length: Math.max(...r.tables) }, (_, n) => n + 1).map((n) => h("option", { value: String(n), selected: n === e.party }, `${n}`)));
      const name = h("input", { type: "text", maxlength: "60", value: e.name, placeholder: "Name", "aria-label": `Booking ${i + 1}: name` });
      name.addEventListener("change", () => { e.name = name.value; this.render(); });
      const phone = h("input", { type: "tel", maxlength: "30", value: e.phone, placeholder: "Phone (optional)", "aria-label": `Booking ${i + 1}: phone` });
      phone.addEventListener("change", () => { e.phone = phone.value; });
      const t = tableFor(e);
      return h("li.entry", { class: e === stuck ? "stuck" : undefined },
        h("div.entry-fields",
          h("label.entry-f", h("span", "Time"), time),
          h("label.entry-f", h("span", "People"), party),
          h("label.entry-f", h("span", "Name"), name),
          h("label.entry-f", h("span", "Phone"), phone)),
        h("p.entry-fit", e === stuck ? "No table free for this one at that time" : t !== null ? `Goes to ${tableName(t)} (${r.tables[t]} seats)` : "Add a name to place it"),
        this.entries.length > 1 ? h("button.icon-btn", { type: "button", "aria-label": `Remove booking ${i + 1}`, onclick: () => { this.entries.splice(i, 1); this.render(); } }, "×") : null,
      );
    };
    const canSave = !!fit?.ok && ok.length > 0;
    // The new bookings appear in the lanes as dashed lime bars on the table each would get, so
    // the owner sees where they land before saving: the plan’s own picture, not a separate form.
    const ghosts: PlanRow[] = ok.flatMap((e, i) => {
      const t = fit?.ok ? fit.tables[i] : null;
      if (t === null || t === undefined) return [];
      const b: Booking = { id: -1 - i, restaurant: r.id, guest: "", start: e.start, party: e.party, table: t, state: "booked", late: 0, coming: false, tableMins: r.rules.tableMins, cutoffMins: 0, deposit: 0n, bookedAt: now, settledAt: 0, alias: "", guestKey: "", details: "0x" };
      return [{ b, name: e.name.trim(), messages: 0, ghost: true }];
    });
    const all = [...this.rows, ...ghosts];
    const span = spanOf(r, seatingsOn(r, key), all);
    const addOne = () => { this.entries.push({ start: this.entries[this.entries.length - 1]?.start ?? seat[0], party: 2, name: "", phone: "" }); this.render(); };
    return h("section.add-tab",
      h("header.section-head",
        h("div.field.inline", h("label", { for: "day-pick" }, "Day"), this.ownerDays(now)),
        h("p.section-sub", "For bookings that come by phone, text or in person. They go in the same book, so nobody gets double-booked."),
      ),
      span ? h("div.add-lanes", timeline(r, all, span, now, () => undefined, "Where the new bookings go")) : null,
      !seat.length ? h("p.empty", "No more times this day.") : h("ol.entries", this.entries.map(row)),
      this.entries.length < MAX_ENTRIES && seat.length ? h("button.text-link.add-one", { type: "button", onclick: addOne }, h("span.plus", { "aria-hidden": "true" }, "+"), "Add another booking") : null,
      stuck ? h("p.note.warn", `There’s no table free for ${stuck.name} (${stuck.party}) at ${clock(stuck.start, r.timeZone)}. Pick another time, or save the others first.`) : null,
      h("button.btn.primary.big", { type: "button", disabled: !canSave || !this.canAct(), "data-focus": "save-entries", onclick: () => void this.saveEntries(ok, fit?.ok ? fit.tables : []) },
        ok.length ? `Save ${ok.length} booking${ok.length === 1 ? "" : "s"}` : "Save"),
      h("p.hint", "Names and phone numbers are sealed so only you can read them."),
    );
  }

  private shareTab() {
    const r = this.r!;
    const appLink = `${this.ctx.appUrl}#r=${r.id}`;
    const rules = r.rules;
    return h("section.share-tab",
      h("div.share-card",
        h("h3", "Your booking link"),
        h("p", "Put it in your Instagram bio, on Google Maps, or send it to anyone who asks for a table. It opens your page in the Polkadot app."),
        h("p.link-box", h("code", appLink)),
        h("div.row", h("button.btn.small", { type: "button", onclick: () => void copy(appLink) }, "Copy link")),
      ),
      isZero(r.sealKey) ? h("div.share-card",
        h("h3", "Messages with guests are off"),
        h("p", "Turn them on to read guests' names and notes, and to message them about their booking. Only you and each guest can read them."),
        this.canAct() ? h("button.btn.small.primary", { type: "button", onclick: () => void this.turnOnMessages() }, "Turn on messages") : null,
      ) : null,
      h("div.share-card",
        h("h3", "Booking rules"),
        h("dl.facts",
          h("div", h("dt", "Tables"), h("dd", `${r.tables.length} (${groupTables(r.tables)})`)),
          h("div", h("dt", "Each booking keeps a table for"), h("dd", hours(rules.tableMins))),
          h("div", h("dt", "Free to cancel until"), h("dd", `${hours(rules.cutoffMins)} before`)),
          h("div", h("dt", "Largest party online"), h("dd", `${rules.maxParty}`)),
          h("div", h("dt", "Deposit"), h("dd", rules.depositFrom ? `${dollars(rules.depositPerGuest)} a guest, for ${rules.depositFrom} or more` : "None")),
        ),
        this.canAct() ? h("div.row",
          h("button.btn.small.ghost", { type: "button", onclick: () => void this.editRules() }, "Change rules"),
          h("button.btn.small.ghost", { type: "button", onclick: () => void this.pause(!rules.paused) }, rules.paused ? "Take bookings again" : "Pause online bookings")) : null,
      ),
    );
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

  private async book() {
    if (this.needAccount() || !this.chosen) return;
    const r = this.r!;
    const start = this.chosen;
    const party = this.party;
    const deposit = depositFor(r.rules, party);
    const details = { name: this.name.trim(), phone: this.phone.trim() || undefined, note: this.request.trim() || undefined };
    const rows: SheetRow[] = [
      { label: "Name", value: details.name },
    ];
    if (details.note) rows.push({ label: "Note", value: details.note });
    rows.push({ label: "Free to cancel until", value: this.when(start - r.rules.cutoffMins * 60) });
    if (deposit > 0n) rows.push({ label: "Deposit", value: `${dollars(deposit)}, back when you arrive` });
    const f = this.funds(deposit);
    if (f) rows.push(f);
    const ok = await openSheet({
      title: `${this.when(start, true)}${this.zone()}`,
      lede: `At ${r.name}, a table for ${party}.`,
      rows,
      confirm: deposit > 0n ? `Book and hold ${dollars(deposit)}` : "Book",
      demo: !!this.o.demo,
      run: async (status) => {
        // Pick the table on the newest plan, so two people booking at once don’t collide.
        const fresh = await this.b.plan(r.id, start - r.rules.tableMins * 60, 2 * r.rules.tableMins * 60);
        const table = bestTable(r.tables, staysOf(fresh), { start, mins: r.rules.tableMins, party });
        if (table === null) throw new ChainError(`Someone just took the last table for ${party} at ${clock(start, r.timeZone)}. Pick another time.`, "TableTaken");
        await this.send({ fn: "book", restaurant: r.id, start, party, table, guestKey: this.opener.publicKey(), details: this.opener.sealDetails(r, details), deposit }, status);
      },
    });
    if (!ok) { await this.refresh(); return; }
    const before = new Set(this.mine.map((b) => b.id));
    this.chosen = null;
    this.request = "";
    if (!this.o.demo) {
      await rememberChat(this.ctx, r.id);
      void this.ctx.store.set("guest-name", details.name).catch(() => undefined);
    }
    await this.refresh();
    this.freshId = this.mine.find((b) => !before.has(b.id))?.id ?? null;
    this.another = false;
    if (this.freshId !== null) this.render();
    await this.after(true, `Booked: ${this.when(start)} for ${party}. Your confirmation is in the chat.`);
  }

  private async late(b: Booking) {
    const r = this.r!;
    const opts = [5, 10, 15, 20, 30, 45].filter((m) => m <= MAX_LATE);
    const sel = h("select#late-mins", opts.map((m) => h("option", { value: String(m), selected: m === 15 }, `${m} minutes`)));
    const ok = await openSheet({
      title: "Tell them you’re running late",
      lede: `${r.name} holds your table that much longer and sees it in their bookings.`,
      body: h("div.form", h("div.field", h("label", { for: "late-mins" }, "About how late"), sel)),
      confirm: "Send",
      demo: !!this.o.demo,
      run: (status) => this.send({ fn: "late", id: b.id, mins: Number((sel as HTMLSelectElement).value) }, status),
    });
    await this.after(ok, "Sent. Your table is held for you.");
  }

  private async change(b: Booking) {
    const r = this.r!;
    const now = this.b.now();
    const key = dayKey(b.start, r.timeZone);
    const plan = await this.b.plan(r.id, b.start - DAY, 2 * DAY);
    const held = staysOf(plan, b.id);
    const seat = seatingsOn(r, key).filter((t) => t > now + 15 * 60);
    const partySel = h("select#ch-party", Array.from({ length: Math.min(r.rules.maxParty, 12) }, (_, i) => i + 1).map((n) => h("option", { value: String(n), selected: n === b.party }, `${n}`)));
    const timeSel = h("select#ch-time");
    const fill = () => {
      const party = Number((partySel as HTMLSelectElement).value);
      const free = openStarts(r.tables, held, seat, party, b.tableMins);
      const keep = Number((timeSel as HTMLSelectElement).value) || b.start;
      replace(timeSel, free.map((t) => h("option", { value: String(t), selected: t === keep }, clock(t, r.timeZone))));
      if (!free.length) replace(timeSel, h("option", { value: "" }, "No table at any time"));
    };
    partySel.addEventListener("change", fill);
    fill();
    const ok = await openSheet({
      title: `Change ${this.when(b.start)}`,
      lede: `Same day, ${dayLabel(key, true)}. For another day, cancel and book again.`,
      body: h("div.form.two", h("div.field", h("label", { for: "ch-party" }, "People"), partySel), h("div.field", h("label", { for: "ch-time" }, "Time"), timeSel)),
      confirm: "Change it",
      demo: !!this.o.demo,
      run: async (status) => {
        const party = Number((partySel as HTMLSelectElement).value);
        const start = Number((timeSel as HTMLSelectElement).value);
        if (!start) throw new ChainError(`There’s no table for ${party} that day.`, "TableTaken");
        const w = { start, mins: b.tableMins, party };
        const keepTable = r.tables[b.table] >= party && openStarts([r.tables[b.table]], held.filter((s) => s.table === b.table).map((s) => ({ ...s, table: 0 })), [start], party, b.tableMins).length > 0;
        const table = keepTable ? b.table : bestTable(r.tables, held, w);
        if (table === null) throw new ChainError(`There’s no table for ${party} at ${clock(start, r.timeZone)}.`, "TableTaken");
        const due = depositFor(r.rules, party);
        await this.send({ fn: "change", id: b.id, start, party, table, extra: due > b.deposit ? due - b.deposit : 0n }, status);
      },
    });
    await this.after(ok, "Changed. The restaurant can see it.");
  }

  private async cancel(b: Booking) {
    const now = this.b.now();
    const free = freeCancel(b, now) || b.deposit === 0n;
    const ok = await openSheet({
      title: `Cancel ${this.when(b.start)}?`,
      lede: b.deposit === 0n ? "The table goes back to the restaurant." : free ? `Your ${dollars(b.deposit)} deposit comes back.` : `It’s less than ${hours(b.cutoffMins)} before, so the restaurant keeps your ${dollars(b.deposit)} deposit.`,
      confirm: free ? "Cancel booking" : `Cancel and give up ${dollars(b.deposit)}`,
      tone: free ? "primary" : "danger",
      demo: !!this.o.demo,
      run: (status) => this.send({ fn: "cancel", id: b.id }, status),
    });
    await this.after(ok, "Cancelled");
  }

  private async claim(b: Booking) {
    await this.simple({ fn: "claim", id: b.id }, "Get your deposit back", `The restaurant didn’t mark your ${this.when(b.start)} booking within a day, so the ${dollars(b.deposit)} comes back to you.`, `Get ${dollars(b.deposit)} back`);
  }

  private async message(b: Booking, who?: string) {
    const r = this.r!;
    const area = h("textarea#msg-text", { rows: "3", maxlength: "500", placeholder: "Your message" });
    const ok = await openSheet({
      title: who ? `Message ${who}` : `Message ${r.name}`,
      lede: who ? "It arrives in their Reserved chat. Only they can read it." : "It arrives in their bookings chat. Only you and the restaurant can read it.",
      body: h("div.form", h("div.field", h("label.sr-only", { for: "msg-text" }, "Message"), area)),
      confirm: "Send",
      demo: !!this.o.demo,
      ready: (set) => { set(false); area.addEventListener("input", () => set((area as HTMLTextAreaElement).value.trim().length > 0)); },
      run: async (status) => {
        const text = (area as HTMLTextAreaElement).value.trim();
        const body = this.opener.sealNote(r, b, text);
        if (body === "0x") throw new ChainError("Messages aren’t on for this booking.", "NoKey");
        await this.send({ fn: "note", id: b.id, fromRestaurant: who !== undefined, body }, status);
        this.o.demo?.keepNote();
      },
    });
    await this.after(ok, "Sent");
  }

  private async saveEntries(list: EntryRow[], tables: number[]) {
    if (this.needAccount() || !list.length) return;
    const r = this.r!;
    const ok = await openSheet({
      title: `Save ${list.length} booking${list.length === 1 ? "" : "s"}`,
      rows: list.map((e, i) => ({ label: `${clock(e.start, r.timeZone)}, ${e.party}`, value: `${e.name} · ${tableName(tables[i])}` })),
      lede: dayLabel(dayKey(list[0].start, r.timeZone), true),
      confirm: "Save",
      demo: !!this.o.demo,
      run: (status) => this.send({
        fn: "addBookings", restaurant: r.id,
        entries: list.map((e, i) => ({ start: e.start, party: e.party, table: tables[i], details: this.opener.sealEntry(r, { name: e.name.trim(), phone: e.phone.trim() || undefined }) })),
      }, status),
    });
    if (ok) this.entries = [];
    await this.after(ok, "Saved to your book");
  }

  private async turnOnMessages() {
    const r = this.r!;
    const key = this.opener.publicKey();
    if (isZero(key)) { toast("Open this page in the Polkadot app to turn on messages.", "err"); return; }
    await this.simple({ fn: "setDetails", restaurant: r.id, name: r.name, place: r.place, week: encodeWeek(r.week), sealKey: key }, "Turn on messages", "Guests' names and notes on new bookings, and messages about a booking, are sealed so only you and that guest can read them.", "Turn on");
  }

  private async editRules() {
    const r = this.r!;
    const x = r.rules;
    const sel = (id: string, opts: [number, string][], v: number) => h(`select#${id}` as "select", opts.map(([n, l]) => h("option", { value: String(n), selected: n === v }, l)));
    const cutoff = sel("ru-cut", [[60, "1 hour before"], [120, "2 hours before"], [180, "3 hours before"], [360, "6 hours before"], [1440, "a day before"]], x.cutoffMins);
    const keep = sel("ru-keep", [[60, "1 hour"], [90, "1½ hours"], [120, "2 hours"], [150, "2½ hours"], [180, "3 hours"]], x.tableMins);
    const maxP = sel("ru-max", Array.from({ length: 20 }, (_, i): [number, string] => [i + 1, `${i + 1}`]), x.maxParty);
    const depFrom = sel("ru-dep", [[0, "No deposit"], [2, "2 or more"], [4, "4 or more"], [6, "6 or more"], [8, "8 or more"]], x.depositFrom);
    const per = h("input#ru-per", { type: "text", inputmode: "decimal", value: x.depositPerGuest ? (Number(x.depositPerGuest) / Number(UNIT)).toString() : "10" });
    const body = h("div.form",
      h("div.field", h("label", { for: "ru-keep" }, "Each booking keeps a table for"), keep),
      h("div.field", h("label", { for: "ru-cut" }, "Guests can cancel for free until"), cutoff),
      h("div.field", h("label", { for: "ru-max" }, "Largest party that can book online"), maxP),
      h("div.field", h("label", { for: "ru-dep" }, "Ask for a deposit from"), depFrom),
      h("div.field", h("label", { for: "ru-per" }, "Deposit per guest, in dollars"), per),
      h("p.hint", "Changes apply to new bookings. Bookings already made keep the rules they were made with."),
    );
    const ok = await openSheet({
      title: "Booking rules",
      body,
      confirm: "Save rules",
      demo: !!this.o.demo,
      run: (status) => {
        const v = (e: HTMLElement) => Number((e as HTMLSelectElement).value);
        const amt = parseDollars((per as HTMLInputElement).value) ?? 0n;
        if (v(depFrom) && (amt <= 0n || amt > 100n * UNIT)) throw new ChainError("Set a deposit between $1 and $100 a guest, or choose no deposit.", "BadRestaurant");
        return this.send({ fn: "setRules", restaurant: r.id, rules: { ...x, tableMins: v(keep), cutoffMins: v(cutoff), maxParty: v(maxP), depositFrom: v(depFrom), depositPerGuest: v(depFrom) ? amt : 0n } }, status);
      },
    });
    await this.after(ok, "Rules saved");
  }

  private async pause(on: boolean) {
    const r = this.r!;
    await this.simple({ fn: "setRules", restaurant: r.id, rules: { ...r.rules, paused: on } },
      on ? "Pause online bookings" : "Take bookings again",
      on ? "Nobody can book online until you switch it back. Bookings already made still stand, and you can still add phone bookings." : "Guests can book online again.",
      on ? "Pause" : "Take bookings");
  }

  private async simple(call: Call, title: string, lede: string, confirm: string, check = true, tone: "primary" | "danger" = "primary") {
    if (check && this.needAccount()) return;
    const ok = await openSheet({ title, lede, confirm, tone, demo: !!this.o.demo, run: (status) => this.send(call, status) });
    await this.after(ok, "Done");
  }
}

function hours(mins: number) {
  if (mins >= 1440 && mins % 1440 === 0) return mins === 1440 ? "a day" : `${mins / 1440} days`;
  if (mins < 60) return `${mins} minutes`;
  const h2 = mins / 60;
  return h2 === 1 ? "an hour" : `${Number.isInteger(h2) ? h2 : h2.toFixed(1)} hours`;
}

function groupTables(t: number[]) {
  const n = new Map<number, number>();
  for (const s of t) n.set(s, (n.get(s) ?? 0) + 1);
  return [...n].sort((a, b) => a[0] - b[0]).map(([s, c]) => `${c} for ${s}`).join(", ");
}


async function copy(text: string) {
  try { await navigator.clipboard.writeText(text); toast("Link copied", "ok"); } catch { toast(text, "info", 8000); }
}

/** A stable name for a control, so focus can find it again after the page is redrawn. */
function focusKey(el: HTMLElement): string {
  const f = el.dataset.focus ?? (el.dataset.day ? `day:${el.dataset.day}` : el.dataset.tab ? `tab:${el.dataset.tab}` : el.id ? `#${el.id}` : null);
  return f ?? `${el.tagName}:${(el.textContent ?? "").trim().slice(0, 60)}`;
}

function refocus(root: HTMLElement, key: string) {
  for (const el of root.querySelectorAll<HTMLElement>("button, a, input, select, textarea, [tabindex]")) {
    if (focusKey(el) === key) { el.focus({ preventScroll: true }); return; }
  }
}


/** The round seal on a booking that holds a table: a ring of text that draws itself in when the
 *  booking is new. Purely decorative; the state is in the words beside it. */

/** A top-down table with a chair for each guest, drawn in the sign-up’s hand. */
function tableSketch(party: number, max: number, fresh = false) {
  const seats = Math.max(2, Math.min(max, 8));
  const n = Math.min(party, 12);
  const count = Math.max(seats, Math.min(n, 8));
  const on = new Set(Array.from({ length: Math.min(n, count) }, (_, k) => Math.round((k * count) / Math.max(1, Math.min(n, count))) % count));
  const last = Math.round(((Math.min(n, count) - 1) * count) / Math.max(1, Math.min(n, count))) % count;
  const chairs = Array.from({ length: count }, (_, i): SVGRectElement => {
    const a = (i / count) * Math.PI * 2 - Math.PI / 2;
    const x = 40 + Math.cos(a) * 29, y = 40 + Math.sin(a) * 29;
    return s("rect", { class: on.has(i) ? (fresh && i === last ? "chair on new" : "chair on") : "chair", x: (x - 6).toFixed(1), y: (y - 6).toFixed(1), width: "12", height: "12", rx: "4",
      transform: `rotate(${((a * 180) / Math.PI + 90).toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)})`, style: `--i:${i}` });
  });
  return s("svg", { class: "table-sketch", viewBox: "0 0 80 80", width: "80", height: "80", "aria-hidden": "true" },
    ...chairs, s("circle", { class: "top", cx: "40", cy: "40", r: "19" }),
    s("text", { x: "40", y: "40", "text-anchor": "middle", "dominant-baseline": "central" }, `${n}`));
}
