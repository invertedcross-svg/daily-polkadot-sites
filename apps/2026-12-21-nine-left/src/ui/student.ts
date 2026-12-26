// The student's side: how many classes are left, and the door.

import { buyCall, hereCall, takeBackCall, walkInCall } from "../chain/nineleft.ts";
import { door, DOOR, left, MOST, nextPart, quote, still, until, type Class, type Pack, type Teacher } from "../domain/pack.ts";
import { date, day, time, when, word } from "../domain/words.ts";
import type { Desk } from "./desk.ts";
import { el, put, said } from "./el.ts";
import { Flock, Room } from "./flock.ts";
import { each, leftWords, many, trouble, usd } from "./lines.ts";
import type { Ask } from "./slip.ts";

export interface Ways { ask(a: Ask): void; to(place: "pack" | "dates" | "prices" | "home"): void }
interface Bar { act: string; to?: string; tap?: () => void; is?: "off" | "done" }

/** What everyone sees at the door, in the words of the review slips. */
const PUBLIC = "This name, your account, and which classes you came to";

export class Student {
  readonly el = el("main", { class: "side student" });
  private desk: Desk;
  private ways: Ways;
  private name: { value: string };
  private flock = new Flock();
  private room = new Room();
  private top = el("header", { class: "top" });
  private count = el("h1", { class: "count" });
  private under = el("div", { class: "under" });
  private bar = el("div", { class: "door" });
  private head = el("div", { class: "pair" });
  private late = el("div", { class: "late" });
  private foot = el("nav", { class: "foot", "aria-label": "More" });
  private asking = false;
  private told: number | null = null;
  /** Said once, right after a pack was bought. */
  private bought = false;
  private was: { pack: number; taken: number } | null = null;

  constructor(desk: Desk, ways: Ways, name: { value: string }) {
    this.desk = desk;
    this.ways = ways;
    this.name = name;
    const scene = el("div", { class: "scene" }, this.flock.el);
    this.el.append(el("div", { class: "mine" }, this.top, this.count, this.under, scene, this.bar), el("section", { class: "theirs", "aria-label": "The teacher’s side" }, this.head, this.room.el, this.late, this.foot));
    this.drag(scene);
  }

  /** The front bird can be carried over the line by hand. */
  private drag(scene: HTMLElement): void {
    let from: number | null = null, bird: HTMLElement | null = null, by = 0;
    const end = () => { if (bird) bird.style.translate = ""; bird = null; from = null; };
    scene.addEventListener("pointerdown", (e) => { if (this.canEnter()) { from = e.clientY; bird = this.flock.next(); by = 0; } });
    scene.addEventListener("pointermove", (e) => {
      if (from === null || !bird) return;
      by = Math.max(0, e.clientY - from);
      if (by > 8 && !scene.hasPointerCapture(e.pointerId)) scene.setPointerCapture(e.pointerId);
      bird.style.translate = `0 ${by}px`;
    });
    scene.addEventListener("pointerup", () => { const far = by > 90; end(); if (far) this.enter(); });
    scene.addEventListener("pointercancel", end);
  }

  private get now(): number { return this.desk.now(); }
  private open(p: Pack | null): p is Pack { return p !== null && p.state === "open"; }
  private isIn(): boolean { const me = this.desk.me(); return this.desk.state.get().guests.some((g) => g.who === me); }
  private canEnter(): boolean {
    const { teacher: t, next: c, pack: p } = this.desk.state.get();
    return !!t && !!c && this.open(p) && !this.isIn() && door(c, t, this.now) === "open" && !quote(p, t, this.now).full;
  }

  // ------------------------------------------------------------ what each tap does

  private enter(): void {
    const { teacher: t, next: c, pack: p } = this.desk.state.get();
    if (!t || !c || !p) return;
    const part = nextPart(p), after = left(p) - 1;
    this.ways.ask({
      title: `In ${when(t.zone, c.start, this.now)}’s class?`,
      rows: [[`${t.name} gets`, usd(part)], ["You keep", after === 0 ? "None: this is your last one" : `${many(after, "class", "classes")}, ${usd(still(p) - part)}`], ["Undo", `No. ${t.name} is paid at once`]],
      yes: "Yes, I’m in",
      call: () => hereCall(c.id),
      done: () => this.desk.moved(),
    });
  }
  private buy(): void {
    const { teacher: t } = this.desk.state.get();
    if (!t) return;
    const { count, price, single } = t.terms;
    this.ways.ask({
      title: `${word(count)} with ${t.name}`,
      name: { value: this.name.value, keep: (v) => { this.name.value = v; } },
      rows: [
        ["You pay", `${usd(price)}, in test money`],
        ["Where it waits", `On Polkadot, not with ${t.name}`],
        ["If classes stop", "What’s left comes back"],
        ["If you leave", `You get back all but ${usd(single)} a class taken`],
        ["Good for", `20 weeks, longer if ${t.name} goes away`],
        ["Everyone can see", PUBLIC],
      ],
      yes: `Pay ${usd(price)}`,
      call: () => buyCall(t, this.name.value),
      done: async () => { this.bought = true; await this.desk.keepName(this.name.value); await this.desk.moved(); },
    });
  }
  private once(): void {
    const { teacher: t, next: c } = this.desk.state.get();
    if (!t || !c) return;
    this.ways.ask({
      title: `One class, ${when(t.zone, c.start, this.now)}`,
      name: { value: this.name.value, keep: (v) => { this.name.value = v; } },
      rows: [[`${t.name} gets`, `${usd(t.terms.single)} now, in test money`], ["After this", "You’re in"], ["Undo", "No"], ["Everyone can see", PUBLIC]],
      yes: `Pay ${usd(t.terms.single)}`,
      call: () => walkInCall(c.id, this.name.value, t.terms.single),
      done: async () => { await this.desk.keepName(this.name.value); await this.desk.moved(); },
    });
  }
  private back(): void {
    const { teacher: t, pack: p } = this.desk.state.get();
    if (t && p) this.ways.ask(takeBack(t, p, this.now, () => this.desk.moved()));
  }

  // ------------------------------------------------------------ drawing

  private door(t: Teacher, c: Class | null, p: Pack | null): Bar {
    const mine = this.open(p) ? p : null;
    if (mine && (quote(mine, t, this.now).full || quote(mine, t, this.now).why === "ended")) return { act: `Take ${usd(quote(mine, t, this.now).back)} back`, tap: () => this.back() };
    if (p?.state === "back" && !c) return { act: "Paid back", to: usd(p.back), is: "done" };
    if (t.stoppedAt) return { act: "Stopped", to: `${t.name} teaches no more`, is: "off" };
    if (this.isIn()) return { act: "You’re in", to: c ? `until ${time(t.zone, until(c))}` : "", is: "done" };
    if (!mine && !c) return { act: `Buy ${word(t.terms.count).toLowerCase()}`, to: "once there’s a date", is: "off" };
    if (!mine) return { act: `Buy ${word(t.terms.count).toLowerCase()}`, to: usd(t.terms.price), tap: () => this.buy() };
    if (!c) return { act: "I’m here", to: "once there’s a date", is: "off" };
    const d = door(c, t, this.now);
    if (d === "full") return { act: "Full", to: "you keep your class", is: "off" };
    if (d === "soon") return { act: "I’m here", to: `from ${day(t.zone, c.start) === day(t.zone, this.now) ? time(t.zone, c.start - DOOR) : date(t.zone, c.start)}`, is: "off" };
    return { act: "I’m here", to: `${usd(nextPart(mine))} to ${t.name}`, tap: () => this.enter() };
  }

  /** The line under the count: whose the money is, or why it can come back. */
  private still(t: Teacher, p: Pack | null): string {
    if (p?.state === "back" && !this.desk.state.get().next) return `${usd(p.back)} came back to you.`;
    if (!this.open(p)) return `${word(t.terms.count)} classes. ${t.name} is paid for each one when you’re there.`;
    const q = quote(p, t, this.now);
    if (q.why === "stopped") return `${usd(q.back)} still yours. ${t.name} has stopped.`;
    if (q.why === "quiet") return `${usd(q.back)}, all still yours. No class since ${date(t.zone, Math.max(t.lastTaught, p.boughtAt))}.`;
    if (q.why === "ended") return `The 20 weeks are over. ${usd(q.back)} is yours.`;
    return `${usd(still(p))}, yours until you come`;
  }

  update(): void {
    const { teacher: t, next: c, pack: p, trouble: bad } = this.desk.state.get();
    this.el.dataset.trouble = bad ? "yes" : "";
    if (!t) return;
    const now = this.now, mine = this.open(p) ? p : null, n = mine ? left(mine) : 0;
    put(this.top, el("p", {}, said(mine ? `Your ${t.what.toLowerCase()} with ${t.name}` : `${t.what} with ${t.name}`)), el("p", {}, said(c ? `${when(t.zone, c.start, now)}, ${time(t.zone, c.start)}` : t.awayTo > now ? `back ${date(t.zone, t.awayTo)}` : "no date set")));
    this.count.textContent = mine ? leftWords(n) : p?.state === "used" || (p && !c) ? "None left" : each(t.terms);
    put(this.under, el("p", {}, this.still(t, p)), mine || p?.state === "back" ? null : el("p", {}, said(t.place)));
    // the bird leaves only when this pack paid for a class just now
    const paidNow = this.was !== null && mine !== null && this.was.pack === mine.id && mine.taken === this.was.taken + 1;
    this.was = mine ? { pack: mine.id, taken: mine.taken } : null;
    this.flock.show(n, mine ? 0 : Math.min(MOST, t.terms.count));

    const b = this.door(t, c, p);
    put(this.bar, bad ? el("button", { type: "button", class: "bar", "data-key": "act", onclick: () => this.desk.again() }, el("b", {}, "Try again"), el("span", {}, "no answer"))
      : b.tap ? el("button", { type: "button", class: "bar", "data-key": "act", onclick: b.tap }, el("b", {}, b.act), b.to ? el("span", {}, b.to) : null)
      : b.is === "done" ? el("p", { class: "bar done", role: "status" }, el("b", {}, b.act), el("span", {}, b.to ?? ""))
      : el("button", { type: "button", class: "bar", disabled: true, "data-key": "act" }, el("b", {}, b.act), el("span", {}, b.to ?? "")));

    this.hers(t, c, paidNow, bad ? trouble(bad) : null);
  }

  private hers(t: Teacher, c: Class | null, slides: boolean, bad: string | null): void {
    const coming = this.desk.coming(), here = c?.came ?? 0;
    const started = c !== null && door(c, t, this.now) !== "soon";
    const room = c ? c.mats - here - coming.length : 0, last = Math.max(t.lastTaught, 0);
    put(this.head,
      el("p", {}, t.awayFrom <= this.now && t.awayTo > this.now ? `${t.name} is away` : !c ? (last ? "Last class" : "No class yet") : here || coming.length ? [here ? `${here} here` : "", coming.length ? `${coming.length} on the way` : ""].filter(Boolean).join(", ") : started ? "Nobody here yet" : "Nobody on the way yet"),
      el("p", {}, t.awayFrom <= this.now && t.awayTo > this.now ? `back ${date(t.zone, t.awayTo)}` : !c ? (last ? day(t.zone, last) : "") : room > 0 ? `room for ${room}` : "full"));
    this.room.show(here, coming.length, c?.mats ?? t.open, slides);
    const me = this.desk.me(), said = coming.find((x) => x.who === me), inside = this.isIn(), pack = this.desk.state.get().pack;
    const near = c !== null && c.start - this.now < 12 * 3600 && here < c.mats && !inside && this.open(pack);
    if (!near) this.asking = false;
    put(this.late,
      bad ? el("p", { role: "alert" }, bad)
      : this.asking ? [el("p", {}, `Tell ${t.name}:`), ...[["On time", 0], ["5 min late", 5], ["10 min late", 10], ["15 min late", 15]].map(([text, late]) => el("button", { type: "button", onclick: () => this.tell(late as number) }, text as string))]
      : inside ? el("p", {}, "Next time, text “here” to Nine Left in Chats.")
      : this.bought && pack?.taken === 0 && !said ? el("p", { role: "status" }, `Paid. ${t.name} gets ${usd(nextPart(pack))} each time you come.`)
      : said && near ? el("p", { role: "status" }, said.late ? `${t.name} knows: ${said.late} minutes late.` : `${t.name} knows you’re coming.`)
      : this.told === -1 ? el("p", { role: "alert" }, "That didn’t reach them. Try again.") : null);
    this.late.classList.toggle("ask", this.asking);
    const link = (key: string, text: string, tap: () => void) => el("button", { type: "button", "data-key": key, onclick: tap }, text);
    put(this.foot,
      pack ? link("pack", this.open(pack) ? `Your ${usd(still(pack))}` : "Your last pack", () => this.ways.to("pack")) : null,
      near && !said && !this.asking ? link("late", "Running late?", () => { this.asking = true; this.update(); }) : null,
      !this.open(pack) && c && !inside && !t.stoppedAt && door(c, t, this.now) === "open" ? link("once", `Just this class, ${usd(t.terms.single)}`, () => this.once()) : null,
      this.desk.sample ? el("small", {}, "A sample, no real money.", inside ? link("skip", "Skip to the next class", () => void this.desk.skip()) : link("swap", `See ${t.name}’s screen`, () => void this.desk.swap())) : null);
  }
  private tell(late: number): void {
    this.asking = false;
    void this.desk.say(late, this.name.value || "Someone").then((ok) => { this.told = ok ? late : -1; this.update(); });
  }
  ready(): Promise<unknown> { return this.flock.ready(); }
}

/** Closing a pack, from here and from its own page. */
export function takeBack(t: Teacher, p: Pack, now: number, done: () => Promise<void>): Ask {
  const q = quote(p, t, now);
  return {
    title: q.full ? `Take ${usd(q.back)} back` : `Leave ${t.name}’s classes?`,
    rows: [
      ["Comes back to you", usd(q.back)],
      q.full ? ["Why all of it", q.why === "stopped" ? `${t.name} has stopped` : `No class since ${day(t.zone, Math.max(t.lastTaught, p.boughtAt))}`]
        : [`${t.name} gets`, q.toTeacher === 0n ? "Nothing more" : `${usd(q.toTeacher)} more: ${p.taken === 1 ? "the class you took counts" : `the ${p.taken} you took count`} at ${usd(p.single)}`],
      ["After this", "Your pack ends"],
    ],
    yes: `Take ${usd(q.back)}`,
    call: () => takeBackCall(p.id),
    done,
  };
}
