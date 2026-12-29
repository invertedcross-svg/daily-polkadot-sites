// Setting up a giveaway: every word on the first floor can be changed, and the other two show what
// comes of it, for the line and for whoever opens the link.

import { giveCall } from "../chain/gives.ts";
import { DEALS, EXAMPLES, type Example } from "../demo/sample.ts";
import { DAY, LONGEST, MOST, FROM_MAX, PLACE_MAX, WEEK, WHAT_MAX, type Offer, type Who } from "../domain/give.ts";
import { REPEATS, crowdOf, every, hour, many, nextTime, placed, rhythm, shapeFor, spotOf, tidy } from "../domain/say.ts";
import { clock, daysTo, hourOf, monthDay, setDay, weekday } from "../domain/when.ts";
import { el, said, type Kid } from "./el.ts";
import { alone, cap, chip, crowd, go, note, promise, queue, quiet, say, single, world, type Ctx, type Shown } from "./parts.ts";
import { COLORS, THINGS } from "./solid.ts";

type Key = "from" | "what" | "when" | "where" | "who";
const HOURS = [8, 10, 12, 15, 18];
const FORTNIGHT = 14;
const MONTHS = new Intl.DateTimeFormat("en-US", { month: "long" });
export const WHO_WORDS: Record<Who, { short: string; long: string }> = {
  person: { short: "one per person", long: "The Polkadot app checks that each one is a real person. Nobody sees a name." },
  scanned: { short: "one per person met", long: "The Polkadot app has checked them face to face. Few people have this yet." },
  account: { short: "one per account", long: "Someone may hold several accounts." },
};

/** The same hour on the same day of the week, still to come. */
const coming = (at: number, now: number): number => { let days = daysTo(at, now); while (setDay(now, days, hourOf(at)) <= now) days += 7; return setDay(now, days, hourOf(at)); };
/** "Saturdays, 10 am": a weekly draw in two words, when the first one is within the week. */
const brief = (o: Offer, now: number): string => (o.every === WEEK && o.closesAt - now < WEEK ? `${weekday(o.closesAt)}s, ${clock(o.closesAt)}` : rhythm(o, now));

export class Writer {
  o: Offer;
  private open: Key | null = null;
  private page = 0;
  /** Sent as a code, instead of handed over somewhere. */
  private byCode = false;
  /** Whether a shape was picked by hand. */
  private shaped = false;
  private example: Example | null = null;
  private c: Ctx;

  constructor(c: Ctx) { this.c = c; this.o = { from: "", what: "", place: "", count: 12, who: "person", closesAt: 0, every: 0, shape: 3, color: 0 }; }

  start(example: Example | null, now: number): void {
    [this.example, this.open, this.page] = [example, null, 0];
    const d = example ? DEALS[example] : null;
    [this.byCode, this.shaped] = [d?.place === "", false];
    this.o = d ? { ...d, closesAt: coming(d.closesAt, now) } : { from: this.o.from, what: "", place: "", count: 12, who: "person", closesAt: setDay(now, 1, 10), every: 0, shape: 3, color: 0 };
  }
  private set(o: Partial<Offer>) { this.o = { ...this.o, ...o }; this.c.draw(); }
  private tap(k: Key) { this.open = this.open === k ? null : k; this.page = 0; this.c.draw(); const box = document.getElementById("edit"); box?.focus(); if (box instanceof HTMLInputElement) box.select(); }
  private shut = (e?: Event) => { e?.preventDefault(); const k = this.open; this.open = null; this.c.draw(); document.querySelector<HTMLElement>(`[data-key="live-${k}"]`)?.focus({ preventScroll: true }); };

  private live(k: Key, label: string, text: string, blank = false, data = true, before = "", after = ""): HTMLElement {
    return el("button", { type: "button", class: `live${blank ? " blank" : ""}${before || after ? " part" : ""}`, "data-content": data && !blank && !before && !after, "data-key": `live-${k}`, "aria-label": `${label}: ${text}. Change it`, "aria-expanded": this.open === k ? "true" : "false", onclick: () => this.tap(k) }, before || after ? [before, el("span", { "data-content": data && !blank }, text), after] : text);
  }
  private step(by: number, name: string, sign: string): HTMLElement {
    const to = this.o.count + by;
    return el("button", { type: "button", class: "step", "data-key": name, "aria-label": name, disabled: to < 1 || to > MOST, onclick: () => this.set({ count: to }) }, sign);
  }

  write(): Shown {
    const { o, c } = this, { now } = c.w.state.get();
    const want = o.count + Math.max(1, Math.ceil(o.count / 3)), pic = crowdOf(want, o.count, 16), look = { shape: o.shape, color: o.color };
    const by = o.count >= 100 ? 10 : 1;
    return {
      a: [
        el("div", { class: "count" }, say("Give away"), this.step(-by, "fewer", "−"), el("input", { class: "big", id: "count", "data-key": "count", "data-content": true, inputmode: "numeric", "aria-label": "How many", style: `width:${0.6 * String(o.count).length}em`, maxlength: 6, value: String(o.count), onchange: (e) => { const n = Math.round(Number((e.target as HTMLInputElement).value)); this.set({ count: n >= 1 && n <= MOST ? n : o.count }); } }), this.step(by, "more", "+"),
          el("span", { class: "say" }, this.live("what", "What", o.what || "things", !o.what))),
        el("div", { class: "how" }, this.live("when", "When the draw is", brief(o, now), false, true, "", ","), this.live("where", "Where", this.byCode ? "sent as a code" : spotOf(o.place).spot || "somewhere", !this.byCode && !o.place, !this.byCode, this.byCode ? "" : "at ", ","), this.live("who", "Who", o.who === "person" ? "one each" : WHO_WORDS[o.who].short, false, false, "", ".")),
        world("crowd"),
        el("p", { class: "say foot" }, said(String(want)), " want one? A draw picks ", said(String(o.count)), "."),
      ],
      b: this.open ? [this.editor(now)] : [el("div", { class: "over" }, world("line"), promise(nextTime(o.every)))],
      bar: [go(!o.what ? "Say what it is" : !this.byCode && !o.place.trim() ? "Say where" : "Get the link", () => this.next(now))],
      c: [el("div", { class: "side" }, el("div", {}, say("They see"), go("One for me", c.w.sample ? () => c.go({ at: "take", id: 1 }) : null, true), note("From ", this.live("from", "Who it’s from", o.from || "your name", !o.from))), world("they"))],
      worlds: { crowd: crowd(pic.people, pic.miss, look), line: queue(pic.miss, 12, look, o.count), they: alone("#f6f4ee", look), ...Object.fromEntries(THINGS.map((_, i) => [`thing${i}`, single({ shape: i, color: o.color }, 1.15, 0.58)])) },
    };
  }
  examples(): Kid {
    if (!this.c.w.sample) return null;
    const { now } = this.c.w.state.get();
    return el("div", { class: "switch", role: "group", "aria-label": "Sample" }, el("span", {}, "Sample"), EXAMPLES.map((e) => el("button", { type: "button", "data-content": true, "data-key": `ex-${e}`, "aria-pressed": this.example === e ? "true" : "false", onclick: () => { this.start(e, now); this.c.draw(); } }, DEALS[e].tab)));
  }

  private next(now: number): void {
    const { o, c } = this;
    if (!o.what) { this.open = null; this.tap("what"); return; }
    if (!this.byCode && !o.place.trim()) { this.open = null; this.tap("where"); return; }
    if (o.closesAt <= now) { this.open = null; this.tap("when"); return; }
    if (!o.from) { void c.w.name().then((n) => { if (!this.o.from) this.o = { ...this.o, from: tidy(n, FROM_MAX) }; this.open = null; this.tap("from"); }); return; }
    this.open = null;
    c.draw();
    const offer = { ...o, what: o.what.trim(), place: this.byCode ? "" : o.place.trim() };
    c.sheet.open({
      title: `Give away ${many(o.count, o.what)}?`, yes: "Give them away",
      rows: [["From", o.from], ["The draw", rhythm(o, now)], ["Who", `${cap(WHO_WORDS[o.who].short)}${o.who === "account" ? "" : ", checked by the Polkadot app"}`], ["Where", this.byCode ? "Sent as a code after the draw" : cap(o.place)], ["Anyone sees", "Who from, what, where and how many"], ["For now", "A test, on the Paseo network"], ["Fee", "Covered by the app"]],
      call: async () => { await c.w.account(); return giveCall(offer); },
      done: async () => { await c.w.look(); const all = c.w.state.get().all ?? []; c.go(all[0] ? { at: "give", id: all[0].id } : { at: "all" }); },
    });
  }

  // ---------------------------------------------------------------- changing a word

  private editor(now: number): HTMLElement {
    const { o } = this;
    const field = (label: string, value: string, max: number, hint: string, on: (v: string) => void, more: Kid = null) => el("form", { class: "edit", onsubmit: this.shut },
      el("label", { for: "edit" }, label),
      el("div", { class: "field" }, el("input", { id: "edit", "data-key": "edit", autocomplete: "off", maxlength: max, placeholder: hint, value, oninput: (e) => on((e.target as HTMLInputElement).value) }), el("button", { type: "submit", class: "chip ok", "data-key": "ok" }, "OK")), more);
    switch (this.open) {
      case "what": return field("What are you giving?", o.what, WHAT_MAX, "loaves, seats, bikes", (v) => { const what = tidy(v, WHAT_MAX); this.set({ what, ...(this.shaped ? {} : { shape: shapeFor(what) }) }); }, [
        el("div", { class: "things", role: "group", "aria-label": "Its shape" }, THINGS.map((t, i) => el("button", { type: "button", class: "thing", "data-content": true, "data-key": `shape${i}`, "data-world": `thing${i}`, "aria-pressed": o.shape === i ? "true" : "false", onclick: () => { this.shaped = true; this.set({ shape: i }); } }, t.name))),
        el("div", { class: "dots", role: "group", "aria-label": "Its color" }, COLORS.map((hex, i) => el("button", { type: "button", class: "dot", "data-key": `color${i}`, style: `background:${hex}`, "aria-label": `Color ${i + 1}`, "aria-pressed": o.color === i ? "true" : "false", onclick: () => this.set({ color: i }) }))),
      ]);
      case "from": return field("Who’s it from?", o.from, FROM_MAX, "Corner Bakery", (v) => this.set({ from: tidy(v, FROM_MAX) }), note("People see this on the link."));
      case "where": {
        const { spot, until } = spotOf(o.place), from = hourOf(o.closesAt);
        return field("Where do they get it?", spot, PLACE_MAX - 16, "the side door", (v) => { this.byCode = false; this.set({ place: placed(tidy(v, PLACE_MAX - 16), until) }); }, [
          spot ? el("div", { class: "chips times", role: "group", "aria-label": "Until when" }, el("span", {}, "Until"), [null, 1, 2, 4, 8].map((n) => { const h = n === null ? null : (from + n) % 24; return chip(h === null ? "any time" : hour(h), h === until, () => this.set({ place: placed(spot, h) }), `until${n}`, h !== null); })) : null,
          el("div", { class: "chips" }, chip("Send a code instead", this.byCode, () => { this.byCode = !this.byCode; this.set({ place: "" }); }, "by-code")),
        ]);
      }
      case "who": return el("div", { class: "edit" }, el("p", { class: "ask" }, "Who can take one?"), el("div", { class: "chips even" }, (["person", "scanned", "account"] as const).map((k) => chip(WHO_WORDS[k].short, o.who === k, () => this.set({ who: k }), `who-${k}`))), note(WHO_WORDS[o.who].long), el("div", { class: "row2" }, this.ok()));
      default: return this.when(now);
    }
  }
  private ok = (): HTMLElement => el("button", { type: "button", class: "chip ok", "data-key": "ok", onclick: () => this.shut() }, "OK");
  private when(now: number): HTMLElement {
    const { o } = this, on = daysTo(o.closesAt, now), hour = hourOf(o.closesAt), first = this.page * FORTNIGHT;
    const months = [...new Set([first, first + FORTNIGHT - 1].map((n) => MONTHS.format(new Date(setDay(now, n, 12) * 1000))))].join(" and ");
    return el("div", { class: "edit" },
      el("p", { class: "ask" }, "Draw in ", said(months)),
      el("div", { class: "days", role: "group", "aria-label": "The day of the draw" }, Array.from({ length: FORTNIGHT + 7 }, (_, k) => {
        if (k < 7) return el("span", { class: "wd", "data-content": true, "aria-hidden": "true" }, weekday(setDay(now, first + k, hour)).slice(0, 2));
        const n = first + k - 7, d = setDay(now, n, hour);
        return el("button", { type: "button", class: "day", "data-content": true, "data-key": `d${n}`, "aria-pressed": n === on ? "true" : "false", disabled: setDay(now, n, 18) <= now, "aria-label": `${weekday(d)}, ${monthDay(d)}`, onclick: () => this.set({ closesAt: d > now ? d : setDay(now, n, HOURS.find((h) => setDay(now, n, h) > now) ?? 18) }) }, monthDay(d).split("\u00a0")[1]!);
      })),
      el("div", { class: "chips even", role: "group", "aria-label": "The time" }, HOURS.map((h) => { const d = setDay(now, on, h); return chip(clock(d), h === hour, () => this.set({ closesAt: d }), `h${h}`, true, d <= now); })),
      el("div", { class: "chips even", role: "group", "aria-label": "How often" }, REPEATS.map((s) => chip(s === DAY ? "daily" : s === WEEK ? "weekly" : every(s), o.every === s, () => this.set({ every: s }), `every${s}`, true))),
      el("div", { class: "row2" }, this.page > 0 ? quiet("Earlier days", () => { this.page--; this.c.draw(); }, "earlier") : null, (first + FORTNIGHT) * DAY < LONGEST - WEEK ? quiet("Later days", () => { this.page++; this.c.draw(); }, "later") : null, this.ok()));
  }
}
