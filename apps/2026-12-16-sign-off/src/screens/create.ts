// Write a job on one screen: who it's for, what they get, the price and the kickoff share, the
// delivery date and the review terms, with what the client will read shown beside it. The words
// are sealed on this device with a new link key; only the link opens them.

import { h, replace, toast } from "../ui/dom.ts";
import { openSheet } from "../ui/sheet.ts";
import { dollars, parseDollars, cash, split } from "../domain/money.ts";
import { when } from "../domain/clock.ts";
import { checkTerms, DAY, type Terms } from "../domain/job.ts";
import { checkWords, LIMITS, sealWords, tidy, type Words } from "../domain/words.ts";
import { inviteHash, randomBytes } from "../domain/crypto.ts";
import { jobHash } from "../domain/link.ts";
import { ChainError, NOT_SIGNED_IN } from "../chain/types.ts";
import { timeout } from "../chain/host.ts";
import type { Ctx } from "../app.ts";

interface Draft {
  title: string; to: string; toOrg: string; from: string; lines: string[]; note: string;
  amount: string; kickoff: number; date: string; time: string; rounds: number; review: number; turnaround: number; people: boolean;
}

const pad = (n: number) => String(n).padStart(2, "0");
function defaultDate(): string {
  const d = new Date(Date.now() + 7 * DAY * 1000);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
const blank = (): Draft => ({ title: "", to: "", toOrg: "", from: "", lines: ["", ""], note: "", amount: "", kickoff: 5000, date: defaultDate(), time: "18:00", rounds: 2, review: 5, turnaround: 3, people: false });

export class CreateScreen {
  private d: Draft = blank();
  private errors = new Map<string, string>();
  private saveTimer = 0;
  private preview!: HTMLElement;

  constructor(private main: HTMLElement, private ctx: Ctx) {}

  async start() {
    const saved = await this.ctx.store.get<Draft>("draft");
    if (saved && typeof saved === "object" && Array.isArray(saved.lines)) this.d = { ...blank(), ...saved };
    if (!this.d.from && this.ctx.session?.username) this.d.from = this.ctx.session.username;
    this.render();
  }

  destroy() { clearTimeout(this.saveTimer); }

  private save() {
    clearTimeout(this.saveTimer);
    this.saveTimer = window.setTimeout(() => void this.ctx.store.set("draft", this.d), 400);
    this.drawPreview();
  }

  private deadline(): number { return Math.floor(new Date(`${this.d.date}T${this.d.time || "18:00"}`).getTime() / 1000); }

  private words(): Words {
    let tz: string | undefined;
    try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { tz = undefined; }
    return tidy({ title: this.d.title, checklist: this.d.lines, from: this.d.from, to: this.d.to, toOrg: this.d.toOrg, note: this.d.note, tz });
  }

  private validate(): boolean {
    this.errors.clear();
    const w = this.words();
    if (!w.title) this.errors.set("title", "Give the job a title.");
    if (!w.to) this.errors.set("to", "Add who the job is for.");
    if (!w.from) this.errors.set("from", "Add your name as clients know you.");
    if (!w.checklist.length) this.errors.set("lines", "Add at least one thing you'll deliver.");
    const other = checkWords(w);
    if (other && !this.errors.size) this.errors.set("lines", other);
    const amount = parseDollars(this.d.amount);
    if (!amount) this.errors.set("amount", "Type a price, like 600 or 249.50.");
    const t = this.deadline();
    const now = Math.floor(Date.now() / 1000);
    if (!Number.isFinite(t) || t < now + 3600) this.errors.set("date", "Pick a delivery date at least an hour from now.");
    else if (t > now + 90 * DAY) this.errors.set("date", "Pick a delivery date within 90 days.");
    return this.errors.size === 0;
  }

  private field(key: keyof Draft, label: string, input: HTMLElement, hint?: string) {
    const err = this.errors.get(key);
    if (err) { input.setAttribute("aria-invalid", "true"); input.setAttribute("aria-describedby", `err-${key}`); }
    return h("div.field", { dataset: { field: key } },
      h("label", { htmlFor: input.id }, label), input,
      err ? h("p.field-error", { id: `err-${key}` }, err) : hint ? h("p.hint", hint) : null);
  }

  private text(key: "title" | "to" | "toOrg" | "from" | "note" | "amount", opts: Record<string, unknown> = {}) {
    return h("input.field-input", {
      id: `f-${key}`, type: "text", value: this.d[key], ...opts,
      oninput: (e: Event) => { this.d[key] = (e.target as HTMLInputElement).value; this.save(); },
    });
  }

  private stepper(key: "rounds" | "review" | "turnaround", min: number, max: number, unit: (n: number) => string, label: string) {
    const out = h("output.step-value", { id: `f-${key}`, "aria-live": "polite" }, unit(this.d[key]));
    const set = (n: number) => { this.d[key] = Math.max(min, Math.min(max, n)); out.textContent = unit(this.d[key]); minus.disabled = this.d[key] <= min; plus.disabled = this.d[key] >= max; this.save(); };
    const minus = h("button.step-btn", { type: "button", "aria-label": `Fewer: ${label}`, onclick: () => set(this.d[key] - 1), disabled: this.d[key] <= min }, "−");
    const plus = h("button.step-btn", { type: "button", "aria-label": `More: ${label}`, onclick: () => set(this.d[key] + 1), disabled: this.d[key] >= max }, "+");
    return h("div.field.stepper", h("span.label", { id: `l-${key}` }, label), h("div.step-row", { role: "group", "aria-labelledby": `l-${key}` }, minus, out, plus));
  }

  private render() {
    const lines = h("ol.lines", this.d.lines.map((l, n) => h("li",
      h("input.field-input", { type: "text", value: l, maxLength: LIMITS.line, "aria-label": `Checklist line ${n + 1}`, placeholder: n === 0 ? "Three logo concepts" : n === 1 ? "The chosen logo as SVG and PNG" : "", oninput: (e: Event) => { this.d.lines[n] = (e.target as HTMLInputElement).value; this.save(); } }),
      this.d.lines.length > 1 ? h("button.icon-btn", { type: "button", "aria-label": `Remove line ${n + 1}`, onclick: () => { this.d.lines.splice(n, 1); this.save(); this.render(); } }, "×") : null,
    )));
    const kick = h("div.seg-ctl", { role: "radiogroup", "aria-label": "Kickoff share" }, [0, 2500, 5000].map((bps) => h("button", {
      type: "button", role: "radio", "aria-checked": String(this.d.kickoff === bps),
      onclick: () => { this.d.kickoff = bps; this.save(); this.render(); },
    }, bps === 0 ? "None" : `${bps / 100}%`)));
    this.preview = h("aside.card.create-preview", { "aria-label": "What the client will read" });
    const form = h("form.create", { novalidate: true, onsubmit: (e: Event) => { e.preventDefault(); void this.submit(); } },
      h("section.card",
        h("h2", "Who it's for"),
        this.field("to", "Their name", this.text("to", { maxLength: LIMITS.name, autocomplete: "off", placeholder: "Marco Ferreira" })),
        this.field("toOrg", "Their business (optional)", this.text("toOrg", { maxLength: LIMITS.name, placeholder: "Harbour Street Roasters" })),
        this.field("from", "Your name, as clients know you", this.text("from", { maxLength: LIMITS.name, autocomplete: "name", placeholder: "Ana Vella" })),
      ),
      h("section.card",
        h("h2", "What they get"),
        this.field("title", "Job title", this.text("title", { maxLength: LIMITS.title, placeholder: "Roastery logo" })),
        h("div.field", { dataset: { field: "lines" } },
          h("span.label", "Checklist"),
          h("p.hint", "What you'll hand over. If something on it is missing after the agreed changes, the client can say so."),
          lines,
          this.errors.get("lines") ? h("p.field-error", this.errors.get("lines")!) : null,
          this.d.lines.length < LIMITS.lines ? h("button.btn.small.quiet", { type: "button", onclick: () => { this.d.lines.push(""); this.save(); this.render(); } }, "Add a line") : null,
        ),
        this.field("note", "Anything else (optional)", this.text("note", { maxLength: LIMITS.note })),
      ),
      h("section.card",
        h("h2", "Money and time"),
        this.field("amount", "Price in CASH ($)", this.text("amount", { inputMode: "decimal", placeholder: "600", autocomplete: "off" }), "Paid in CASH, the dollar coin the Polkadot app shows. On Paseo it's test CASH."),
        h("div.field", h("span.label", "Kickoff share, yours on an on-time delivery"), kick, h("p.hint", "Like a deposit, except the client's money is safe until you deliver.")),
        h("div.field.two", { dataset: { field: "date" } },
          h("div", h("label", { htmlFor: "f-date" }, "Deliver by"), h("input.field-input", { id: "f-date", type: "date", value: this.d.date, oninput: (e: Event) => { this.d.date = (e.target as HTMLInputElement).value; this.save(); } })),
          h("div", h("label", { htmlFor: "f-time" }, "Time"), h("input.field-input", { id: "f-time", type: "time", value: this.d.time, oninput: (e: Event) => { this.d.time = (e.target as HTMLInputElement).value; this.save(); } })),
          this.errors.get("date") ? h("p.field-error", this.errors.get("date")!) : null,
        ),
        this.stepper("rounds", 0, 5, (n) => `${n} round${n === 1 ? "" : "s"}`, "Rounds of changes included"),
        this.stepper("review", 3, 7, (n) => `${n} days`, "Review days after each delivery"),
        this.stepper("turnaround", 1, 7, (n) => `${n} day${n === 1 ? "" : "s"}`, "Days you get for changes or a fix"),
        h("label.switch", h("input", { type: "checkbox", checked: this.d.people, onchange: (e: Event) => { this.d.people = (e.target as HTMLInputElement).checked; this.save(); } }), h("span", "Only a verified person can lock it"), h("span.hint", " (checked with the People chain)")),
      ),
      h("div.actionbar", h("button.btn.primary", { type: "submit", "data-focus": "create" }, "Review and create"), h("a.btn.quiet", { href: "#" }, "Cancel")),
    );
    replace(this.main, h("section.page.create-page",
      h("header.page-head", h("p.eyebrow", "New job"), h("h1", "Write the job"), h("p.lede", "The client locks the money before you start. Nothing is sent until you approve it in the Polkadot app.")),
      h("div.create-grid", form, this.preview),
    ));
    this.drawPreview();
    const first = this.main.querySelector<HTMLElement>("[aria-invalid=true]");
    first?.focus();
  }

  private drawPreview() {
    if (!this.preview) return;
    const w = this.words();
    const amount = parseDollars(this.d.amount);
    const t = this.deadline();
    const f = w.from.split(/\s+/)[0] || null;
    const c = w.to.split(/\s+/)[0] || null;
    const client = c ?? "your client";
    const { kickoff, rest } = amount ? split(amount, this.d.kickoff) : { kickoff: 0n, rest: 0n };
    replace(this.preview,
      h("p.eyebrow", `What ${client} reads`),
      h("p.preview-title", w.title || "Your job title"),
      h("p.preview-amount", dollars(amount ?? 0n)),
      h("ul.preview-lines",
        h("li", `It all comes back to ${client} if ${f ? `${f} misses` : "you miss"} ${Number.isFinite(t) ? when(t) : "the delivery date"}.`),
        this.d.kickoff ? h("li", `${amount ? dollars(kickoff) : `${this.d.kickoff / 100}%`} is ${f ? `${f}'s` : "yours"} on an on-time delivery.`) : h("li", "Nothing is paid before the work is signed off."),
        h("li", `The rest${amount ? `, ${dollars(rest)},` : ""} when ${client} signs off, or ${this.d.review} days after a delivery if ${c ? `${c} doesn't` : "they don't"} answer.`),
        h("li", `${this.d.rounds} round${this.d.rounds === 1 ? "" : "s"} of changes, ${this.d.turnaround} day${this.d.turnaround === 1 ? "" : "s"} each. Then, if a checklist line is missing, one fix.`),
      ),
      w.checklist.length ? h("ol.checklist.small", w.checklist.map((l) => h("li", h("span.tick", { "aria-hidden": "true" }), h("span", l)))) : null,
    );
  }

  private async submit() {
    if (!this.validate()) { this.render(); toast("A few things need fixing.", "err"); return; }
    const amount = parseDollars(this.d.amount)!;
    const w = this.words();
    const deliverBy = this.deadline();
    const link = randomBytes(16);
    const sealedTerms = await sealWords(link, w);
    const terms: Terms = {
      sealedTerms, items: w.checklist.length, amount, kickoffBps: this.d.kickoff, deliverBy, rounds: this.d.rounds,
      reviewDays: this.d.review, turnaroundDays: this.d.turnaround, peopleOnly: this.d.people, inviteHash: inviteHash(link),
    };
    const bad = checkTerms(terms, Math.floor(Date.now() / 1000));
    if (bad) { toast("Those terms can't be used. Check the date and the price.", "err"); return; }
    if (!this.ctx.inHost) {
      await openSheet({
        title: "Open Sign Off in the Polkadot app", lede: "Writing a job signs it on Paseo, which needs the Polkadot app. Your draft is saved on this device.",
        confirm: "See a sample job instead", run: async () => { this.ctx.go("#demo"); },
      });
      return;
    }
    let id: number | null = null;
    const ok = await openSheet({
      title: `Create "${w.title}"`,
      lede: `Puts the job on Paseo with its words sealed. ${w.to.split(/\s+/)[0]} locks ${dollars(amount)} from the link you send next.`,
      rows: [
        { label: "Price", value: `${dollars(amount)} · ${cash(amount)}`, strong: true },
        { label: "Deliver by", value: when(deliverBy) },
        { label: "Public on Paseo", value: "The amount, the dates and the number of checklist lines. The words stay sealed." },
        { label: "Network", value: "Paseo Asset Hub, the fee comes from the app's allowance" },
      ],
      confirm: "Create the job",
      note: "The Polkadot app asks you to approve it.",
      run: async (status) => {
        const chain = await this.ctx.paseo();
        if (!chain.me() && this.ctx.session) await timeout(this.ctx.session.retry(), 120_000, null);
        const me = chain.me();
        if (!me) throw new ChainError(NOT_SIGNED_IN, "NoAccount", true);
        await this.ctx.store.set("pending", { link: Array.from(link), sealedTerms });
        const p = await chain.prepare({ fn: "create", terms });
        await chain.send(p, status);
        status("Finding your new job");
        const mine = (await chain.jobsOf(me)).slice(-6).reverse();
        for (const j of mine) {
          const job = await chain.getJob(j);
          if (job?.sealedTerms.toLowerCase() === sealedTerms.toLowerCase()) { id = j; break; }
        }
        if (id === null) throw new ChainError("The job was created, but it didn't show up yet. Reload in a minute.", "NotYet", false);
        await this.ctx.keys.saveLink(id, link);
        await this.ctx.store.set("pending", null);
        await this.ctx.store.set("draft", null);
      },
    });
    if (ok && id !== null) this.ctx.go(jobHash(id, link));
  }
}
