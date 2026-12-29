// The lender's side of starting: the sentence whose words are the form, and the link it becomes.

import { DEALS, EXAMPLES } from "../demo/sample.ts";
import { parseCash } from "../domain/cash.ts";
import { LONGEST } from "../domain/deposit.ts";
import { NAME_MAX, THING_MAX, inviteHash, lendHash, numberOf, tidy } from "../domain/link.ts";
import { capital, money, whose } from "../domain/say.ts";
import { clock, dayTime, daysTo, hourOf, inline, monthDay, setDay, weekday } from "../domain/when.ts";
import type { Judge, Known } from "../state/book.ts";
import type { Terms } from "../state/world.ts";
import { el, said } from "./el.ts";
import { copy, go, mark, marks, quiet, sentence, tied, type Bit, type Ctx, type Shown } from "./parts.ts";
import { photoButton, picture } from "./photo.ts";
import { toChainError } from "../chain/errors.ts";
import { trouble } from "./words.ts";

type Key = "thing" | "to" | "sum" | "day" | "judge" | "from";
const HOURS = [9, 12, 15, 18, 21];
const SUMS = [50, 100, 150, 300];
const FORTNIGHT = 14;
const MONTHS = new Intl.DateTimeFormat("en-US", { month: "long" });

export class Writer {
  t: Terms = { thing: "", to: "", amount: 50_000_000n, backAt: 0, judge: null };
  from = "";
  /** What the last copy made, so the same words are not made into two links. */
  private made: { of: string; k: Known } | null = null;
  private photo: Uint8Array | null = null;
  private open: Key | null = null;
  private page = 0;
  private typing = "";
  private note = "";
  private busy = false;
  private example: string | null = null;
  private c: Ctx;

  constructor(c: Ctx) { this.c = c; }

  /** Starts with one of the sample's deals, or blank. */
  start(example: (typeof EXAMPLES)[number] | null, now: number): void {
    this.reset();
    this.example = example;
    const d = example ? DEALS[example] : null;
    this.t = d ? { thing: d.thing, to: d.to, amount: d.amount, backAt: d.backAt > now ? d.backAt : setDay(now, 5, hourOf(d.backAt)), judge: d.judge ? this.judges()[0] ?? null : null }
      : { thing: "", to: "", amount: 50_000_000n, backAt: setDay(now, 1, 18), judge: this.judges().find((j) => j.address) ?? null };
  }
  /** The same thing for the next person. */
  again(thing: string, amount: bigint, now: number): void { this.start(null, now); this.t = { ...this.t, thing, amount }; this.open = "to"; }
  private reset() { [this.open, this.photo, this.made, this.note, this.page, this.typing] = [null, null, null, "", 0, ""]; }
  pick(j: Judge): void { this.t.judge = j; }
  private judges(): Judge[] { return this.c.w.state.get().book.judges; }
  private set(t: Partial<Terms>) { this.t = { ...this.t, ...t }; this.c.draw(); }
  private tap = (key: string) => {
    this.open = this.open === key ? null : (key as Key);
    this.typing = key === "sum" ? money(this.t.amount).slice(1) : "";
    this.page = 0;
    this.c.draw();
    const box = document.getElementById("edit");
    box?.focus();
    if (box instanceof HTMLInputElement) box.select();
  };
  private shut = (e?: Event) => { e?.preventDefault(); const k = this.open; this.open = null; this.c.draw(); document.querySelector<HTMLElement>(`[data-key="live-${k}"]`)?.focus({ preventScroll: true }); };

  // ---------------------------------------------------------------- the sentence

  private bits(now: number): Bit[] {
    const { t } = this;
    const who = t.to || "they", j = t.judge;
    return ["You lend ", { key: "thing", label: "What", text: t.thing || "something", empty: !t.thing }, " to ", { key: "to", label: "To whom", text: t.to || "someone", empty: !t.to }, ", and the ", { key: "sum", label: "How much", text: money(t.amount) },
      " deposit returns ", { key: "day", label: "When", text: tied(inline(t.backAt, now)) }, ". Damage is paid if ",
      ...(j ? [[{ data: who }, " agrees"], " or ", [{ key: "judge", label: "Who decides if you can’t agree", text: j.name }, " decides."] as Bit[]] : [{ key: "judge", label: "Who agrees", text: t.to ? `${who} agrees` : "they agree" } as Bit, "."])];
  }

  private examples(): HTMLElement | null {
    if (!this.c.w.sample) return null;
    const { now } = this.c.w.state.get();
    return el("div", { class: "switch", role: "group", "aria-label": "Sample" }, el("span", {}, "Sample"), EXAMPLES.map((d) => el("button", { type: "button", "data-content": true, "data-key": `ex-${d}`, "aria-pressed": this.example === d ? "true" : "false", onclick: () => { this.start(d, now); this.c.go({ at: "write" }); } }, capital(d))));
  }

  write(): Shown {
    const { t } = this;
    const { now } = this.c.w.state.get();
    const next = () => {
      const missing = !t.thing ? "thing" : !t.to ? "to" : t.amount <= 0n ? "sum" : null;
      if (missing) { this.open = null; this.tap(missing); return; }
      if (t.backAt <= now) { this.open = null; this.tap("day"); return; }
      this.open = null;
      this.c.go({ at: "send" });
    };
    return {
      top: this.examples(),
      sea: [sentence(this.bits(now), this.open, this.tap), go(!t.thing ? "Name the thing" : !t.to ? "Name the borrower" : t.amount <= 0n ? "Pick a sum" : ["Get ", said(whose(t.to)), " link"], next)],
      sand: this.open ? [this.editor(now)] : [marks(mark("Paid", [said(money(t.amount)), ", held by neither of you"]), mark(dayTime(t.backAt, now), [said(money(t.amount)), " is ", said(t.to ? whose(t.to) : "theirs"), t.judge ? " again" : " again, unless they agree to pay"], true))],
      gone: 0,
    };
  }

  // ---------------------------------------------------------------- changing a word

  private editor(now: number): HTMLElement {
    const { t } = this;
    const field = (label: string, value: string, max: number, on: (v: string) => void, extra: Parameters<typeof el>[2] = null, mode = "text") => el("form", { class: "edit", onsubmit: this.shut },
      el("label", { for: "edit" }, label),
      el("div", { class: "field" }, el("input", { id: "edit", "data-key": "edit", autocomplete: "off", inputmode: mode, maxlength: max, value, oninput: (e) => { on((e.target as HTMLInputElement).value); } }), el("button", { type: "submit", class: "chip", "data-key": "ok" }, "OK")), extra);
    switch (this.open) {
      case "thing": return field("What are you lending?", t.thing, THING_MAX, (v) => this.set({ thing: tidy(v, THING_MAX) }));
      case "to": return field("Who borrows it?", t.to, NAME_MAX, (v) => this.set({ to: tidy(v, NAME_MAX) }));
      case "from": return field("Your name", this.from, NAME_MAX, (v) => { this.from = tidy(v, NAME_MAX); this.c.draw(); });
      case "sum": return field("How much, in dollars?", this.typing, 9, (v) => { this.typing = v; this.set({ amount: parseCash(v) ?? 0n }); },
        el("div", { class: "chips" }, SUMS.map((n) => { const v = BigInt(n) * 1_000_000n; return el("button", { type: "button", class: "chip", "data-content": true, "data-key": `s${n}`, "aria-pressed": t.amount === v ? "true" : "false", onclick: () => { this.typing = String(n); this.set({ amount: v }); } }, money(v)); })), "decimal");
      case "day": return this.days(now);
      default: return this.deciders();
    }
  }
  private days(now: number): HTMLElement {
    const { t } = this;
    const on = daysTo(t.backAt, now), hour = hourOf(t.backAt);
    const first = this.page * FORTNIGHT;
    const last = (first + FORTNIGHT) * 86400 >= LONGEST;
    const months = [...new Set([first, first + FORTNIGHT - 1].map((n) => MONTHS.format(new Date(setDay(now, n, 12) * 1000))))].join(" and ");
    return el("div", { class: "edit" },
      el("p", { "data-content": true }, months),
      el("div", { class: "days", role: "group", "aria-label": "The day it goes back" }, Array.from({ length: FORTNIGHT + 7 }, (_, k) => {
        if (k < 7) return el("span", { class: "wd", "data-content": true, "aria-hidden": "true" }, weekday(setDay(now, first + k, hour)).slice(0, 2));
        const n = first + k - 7, d = setDay(now, n, hour);
        return el("button", { type: "button", class: "day", "data-content": true, "data-key": `d${n}`, "aria-pressed": n === on ? "true" : "false", disabled: setDay(now, n, 21) <= now, "aria-label": `${weekday(d)}, ${monthDay(d)}`, onclick: () => this.set({ backAt: d > now ? d : setDay(now, n, HOURS.find((h) => setDay(now, n, h) > now) ?? 21) }) }, monthDay(d).split("\u00a0")[1]!);
      })),
      el("div", { class: "chips even", role: "group", "aria-label": "The time" }, HOURS.map((h) => { const d = setDay(now, on, h); return el("button", { type: "button", class: "chip", "data-content": true, "data-key": `h${h}`, "aria-pressed": h === hour ? "true" : "false", disabled: d <= now, onclick: () => this.set({ backAt: d }) }, clock(d)); })),
      el("p", {}, "Leave yourself time to check it before then."),
      el("div", { class: "row" }, this.page > 0 ? quiet("Earlier days", () => { this.page--; this.c.draw(); }, "earlier") : null, last ? null : quiet("Later days", () => { this.page++; this.c.draw(); }, "later"), el("button", { type: "button", class: "chip", "data-key": "ok", onclick: () => this.shut() }, "OK")));
  }
  private deciders(): HTMLElement {
    const { w } = this.c, { t } = this;
    const judges = this.judges();
    const asked = judges.find((j) => j.name === this.typing && !j.address);
    const pick = (j: Judge | null) => { this.t.judge = j; this.shut(); };
    const ask = async (e: Event) => {
      e.preventDefault();
      const name = tidy(this.typing, NAME_MAX);
      if (!name || this.busy) return;
      this.busy = true;
      try {
        const i = asked ? { from: this.from || "A friend", name, lender: (await w.account())!, secret: asked.secret } : await w.invite(name, this.from || (await w.name()) || "A friend");
        this.typing = name;
        this.note = !i ? trouble({ code: "no-account" }) : (await copy(this.c.linkTo(inviteHash(i)))) ? `Copied. Send it to ${name}: a yes shows up here.` : this.c.linkTo(inviteHash(i));
      } catch (err) { this.note = trouble(toChainError(err).failure); }
      this.busy = false;
      this.c.draw();
    };
    return el("form", { class: "edit", onsubmit: (e) => void ask(e) },
      el("p", {}, "If you two can’t agree, who picks the sum?"),
      el("div", { class: "chips" },
        judges.map((j) => el("button", { type: "button", class: "chip", "data-content": true, "data-key": `j-${j.name}`, "aria-pressed": t.judge?.name === j.name ? "true" : "false", disabled: !j.address, onclick: () => pick(j) }, j.name)),
        el("button", { type: "button", class: "chip", "data-key": "j-none", "aria-pressed": t.judge ? "false" : "true", onclick: () => pick(null) }, "Nobody")),
      el("label", { for: "edit" }, "Or ask someone you both trust"),
      el("div", { class: "field" }, el("input", { id: "edit", "data-key": "edit", autocomplete: "off", maxlength: NAME_MAX, placeholder: "Their name", value: this.typing, oninput: (e) => { this.typing = (e.target as HTMLInputElement).value; this.c.draw(); } }), el("button", { type: "submit", class: "chip", "data-key": "ok", disabled: !this.typing.trim() }, "Copy a link")),
      el("p", { role: "status", class: "status" }, this.note || (t.judge?.address ? [said(whose(t.judge.name)), " own screen shows ", said(numberOf(t.judge.address)), ". Another number is another person."] : "If they don’t agree, all of it goes back.")));
  }

  // ---------------------------------------------------------------- the link

  send(): Shown {
    const { t, c } = this, { w } = c, { now } = w.state.get();
    const same = () => `${this.from}|${t.thing}|${t.to}|${t.amount}|${t.backAt}|${t.judge?.address}|${this.photo?.length ?? 0}`;
    const made = this.made?.of === same() ? this.made.k : null;
    const take = async () => {
      if (this.busy) return;
      if (!this.from) { this.open = null; this.tap("from"); return; }
      [this.busy, this.note, this.open] = [true, "", null];
      c.draw();
      try {
        const k = made ?? (await w.link(t, this.from, this.photo));
        if (!k) this.note = trouble({ code: "no-account" });
        else {
          this.made = { of: same(), k };
          const url = c.linkTo(lendHash(k.offer, k.key));
          this.note = (await copy(url)) ? "Copied." : url;
        }
      } catch (e) { this.note = trouble(toChainError(e).failure); }
      this.busy = false;
      c.draw();
    };
    return {
      top: this.examples(),
      sea: [
        sentence(["This link is for ", { data: t.to }, ", from ", { key: "from", label: "Your name", text: this.from || "your name", empty: !this.from }, ". Nothing starts until ", { data: t.to }, " puts the ", { data: money(t.amount) }, " down."], this.open, this.tap),
        this.photo ? el("div", { class: "shot" }, picture(this.photo, `${capital(t.thing)} today`)) : null,
        go(this.busy ? (this.photo ? "Say yes in the app" : "One moment") : made ? "Copy it again" : ["Copy ", said(whose(t.to)), " link"], this.busy ? null : () => void take()),
        this.note ? el("p", { role: "status", class: "status" }, this.note) : null,
        c.as && made ? quiet(["Open it as ", said(t.to)], () => c.as?.("priya", { at: "join", hash: lendHash(made.offer, made.key) }), "as") : null,
        !made ? photoButton(this.photo ? "Take another" : ["Add a photo of ", said(t.thing)], (p) => { this.photo = p; this.note = p ? "" : "That picture didn’t open. Try another."; c.draw(); }) : null,
      ],
      sand: this.open ? [this.editor(now)] : [marks(mark("Now", ["Waiting for ", said(t.to)]), mark(dayTime(t.backAt, now), [said(money(t.amount)), " is ", said(whose(t.to)), " again"], true))],
      gone: 0,
    };
  }
}
