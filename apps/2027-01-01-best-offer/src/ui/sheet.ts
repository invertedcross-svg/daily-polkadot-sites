// The one sheet. It says what will happen to the money before anything is signed, and it stays until
// the call is in a block.

import type { Call } from "../chain/ports.ts";
import { toChainError, type Failure } from "../chain/errors.ts";
import { canRetry, underway, type Tx } from "../state/tx.ts";
import { el, put, said } from "./el.ts";
import { arrow } from "./parts.ts";
import { trouble } from "./words.ts";

export interface Ask {
  title: string;
  rows: readonly (readonly [string, string])[];
  /** A field the person fills in on the sheet, such as the name on an offer. */
  field?: { label: string; value: string; max: number; set(v: string): void };
  /** Or a list to pick one from. */
  pick?: { label: string; value: number; all: readonly { v: number; t: string }[]; set(v: number): void };
  yes: string;
  /** Makes the call. It may have to store a photo first. */
  call(): Promise<Call>;
  /** True when `call` asks for a yes of its own in the app. */
  photo?: boolean;
  /** Runs when the call is in a block, before the sheet goes away. */
  done(): void | Promise<void>;
}
const WAIT = { permission: "Say yes in the app", approval: "Say yes in the app", sending: "Sending" } as const;

export class Sheet {
  readonly el = el("dialog", { class: "sheet", "aria-labelledby": "sheet-title" });
  private ask: Ask | null = null;
  private call: Call | null = null;
  private tx: Tx;
  private title = el("h2", { id: "sheet-title", tabindex: "-1" });
  private rows = el("dl");
  private own = el("div", { class: "own" });
  private foot = el("div", { "aria-live": "polite" });
  private stop: Failure | null = null;
  private ahead = false;
  /** True when a check has gone on for long enough to say so. */
  private slow = false;

  constructor(tx: Tx) {
    this.tx = tx;
    this.el.append(this.title, this.rows, this.own, this.foot);
    tx.state.subscribe(() => this.draw());
    this.el.addEventListener("close", () => {
      const page = document.getElementById("app"), y = -parseFloat(document.documentElement.style.getPropertyValue("--held") || "0");
      page?.classList.remove("is-held");
      scrollTo(0, y);
    });
    this.el.addEventListener("cancel", (e) => { e.preventDefault(); this.away(); });
    this.el.addEventListener("click", (e) => { if (e.target === this.el) this.away(); });
  }

  open(ask: Ask): void {
    this.tx.reset();
    [this.ask, this.call, this.stop] = [ask, null, null];
    this.title.textContent = ask.title;
    put(this.rows, ask.rows.map(([k, v]) => el("div", {}, el("dt", {}, k), el("dd", {}, said(v)))));
    const f = ask.field, p = ask.pick;
    put(this.own, f ? el("label", {}, el("span", {}, f.label), el("input", { value: f.value, maxlength: f.max, autocomplete: "off", "data-content": true, "data-key": "field", oninput: (e) => { f.set((e.target as HTMLInputElement).value); this.call = null; } }))
      : p ? el("label", {}, el("span", {}, p.label), el("select", { "data-key": "field", onchange: (e) => { p.set(Number((e.target as HTMLSelectElement).value)); this.call = null; } }, p.all.map((o) => el("option", { value: o.v, selected: o.v === p.value }, o.t)))) : null);
    // The page behind stays where it was.
    document.documentElement.style.setProperty("--held", `${-scrollY}px`);
    document.getElementById("app")?.classList.add("is-held");
    this.el.showModal();
    this.title.focus();
    this.draw();
    if (!ask.photo && !f && !p) void this.check();
  }
  /** Checks the call, storing a photo first when there is one. */
  private async check(): Promise<boolean> {
    const { ask } = this;
    if (!ask) return false;
    this.stop = null;
    this.ahead = true;
    this.draw();
    try { this.call ??= await ask.call(); } catch (e) { this.stop = toChainError(e).failure; }
    this.ahead = false;
    if (this.ask !== ask) return false;
    if (this.stop || !this.call) { this.draw(); return false; }
    const timer = setTimeout(() => { this.slow = true; this.draw(); }, 1500);
    await this.tx.check(this.call).finally(() => { clearTimeout(timer); this.slow = false; });
    return this.tx.state.get().phase === "review";
  }
  private async go(): Promise<void> {
    if (this.tx.state.get().phase !== "review" && !(await this.check())) return;
    await this.tx.confirm();
  }
  /** The person puts it away. Not while something is out: the app can’t take that back. */
  away(): void { if (this.ask && !this.ahead && !underway(this.tx.state.get())) this.shut(); }
  shut(): void {
    this.ask = null;
    this.tx.reset();
    if (this.el.open) this.el.close();
  }

  private draw(): void {
    const { ask } = this, t = this.tx.state.get();
    if (!ask) return;
    if (t.phase === "in-block" || t.phase === "finalized") {
      this.ask = null; // once
      this.el.close();
      void ask.done();
      return;
    }
    const no = el("button", { type: "button", class: "no", "data-key": "no", onclick: () => this.away() }, el("span", {}, "Not now"));
    const yes = (text: string, tap: (() => void) | null) => el("button", { type: "button", class: "go", "data-key": "yes", disabled: tap === null, onclick: tap ?? undefined }, el("span", {}, text), arrow());
    if (this.stop) put(this.foot, el("p", { role: "alert" }, trouble(this.stop)), yes("Try again", () => void (ask.photo ? this.go() : this.check())), no);
    else if (this.ahead) put(this.foot, yes(ask.photo ? "Sending the photo" : ask.yes, null), el("span", { class: "no", "aria-hidden": "true" }));
    else if (t.phase === "failed") {
      const again = canRetry(t);
      put(this.foot, el("p", { role: "alert" }, trouble(t.failure, t.sent)), yes(again ? "Try again" : "Look again", () => { if (again) { this.tx.reset(); void this.check(); } else { this.shut(); void ask.done(); } }), no);
    } else if (underway(t)) put(this.foot, yes(WAIT[t.phase as "sending"], null), el("span", { class: "no", "aria-hidden": "true" }));
    else if (t.phase === "checking") put(this.foot, yes(this.slow ? "One moment" : ask.yes, null), no);
    else put(this.foot, yes(ask.yes, () => void this.go()), no);
  }
}
