// The ink bar, opened. It says what will happen to the money before anything is signed, and it stays
// until the call is in a block.

import type { Call, Contract } from "../chain/ports.ts";
import { canRetry, underway, type Tx } from "../state/tx.ts";
import { el, put } from "./el.ts";
import { trouble } from "./lines.ts";

export interface Ask {
  title: string;
  rows: readonly (readonly [string, string])[];
  yes: string;
  call(c: Contract): Call;
  /** A name the teacher will see. */
  name?: { value: string; keep(v: string): void };
  /** Only records what the person just said, so their tap on the page was the yes. */
  quick?: true;
  /** Runs when the call is in a block, before the slip goes away. */
  done(): void | Promise<void>;
}

const WAIT = { permission: "Allow it in the app", approval: "Say yes in the app", sending: "Sending" } as const;

export class Slip {
  readonly el = el("dialog", { class: "slip", "aria-labelledby": "slip-title" });
  ask: Ask | null = null;
  onClose: () => void = () => undefined;
  private tx: Tx;
  private contract: () => Promise<Contract>;
  private title = el("h2", { id: "slip-title", tabindex: "-1" });
  private who = el("div", { class: "field" });
  private rows = el("dl");
  private foot = el("div", { class: "acts", "aria-live": "polite" });
  private held = 0;

  constructor(tx: Tx, contract: () => Promise<Contract>) {
    this.tx = tx;
    this.contract = contract;
    this.el.append(this.title, this.who, this.rows, this.foot);
    tx.state.subscribe(() => this.draw());
    this.el.addEventListener("cancel", (e) => { e.preventDefault(); this.away(); });
    this.el.addEventListener("click", (e) => { if (e.target === this.el) this.away(); });
  }

  open(ask: Ask): void {
    this.tx.reset();
    this.ask = ask;
    this.title.textContent = ask.title;
    this.who.hidden = !ask.name;
    const { name } = ask;
    put(this.who);
    if (name) this.who.append(el("label", { for: "who" }, "Your name, for the teacher"), el("input", { id: "who", maxlength: 24, autocomplete: "given-name", value: name.value, oninput: (e) => name.keep((e.target as HTMLInputElement).value.trim()) }));
    put(this.rows, ask.rows.map(([k, v]) => el("div", {}, el("dt", {}, k), el("dd", {}, v))));
    this.held = scrollY;
    document.body.classList.add("held");
    document.body.style.top = `${-this.held}px`;
    this.el.showModal();
    this.title.focus();
    this.draw();
    void this.check();
  }
  private async check(): Promise<void> {
    const { ask } = this;
    if (!ask) return;
    const c = await this.contract().catch(() => null);
    if (this.ask !== ask) return;
    await this.tx.check(c ? ask.call(c) : { fn: "", args: [] });
    if (ask.quick && this.ask === ask) await this.tx.confirm();
  }
  private async go(): Promise<void> {
    const { ask } = this;
    if (!ask) return;
    if (ask.name) await this.tx.check(ask.call(await this.contract())); // the name may have changed
    await this.tx.confirm();
  }
  /** The person puts it away. Not while something is out: the app can’t take that back. */
  away(): void { if (this.ask && !underway(this.tx.state.get())) this.onClose(); }
  shut(): void {
    this.ask = null;
    this.tx.reset();
    if (!this.el.open) return;
    this.el.close();
    document.body.classList.remove("held");
    document.body.style.top = "";
    scrollTo(0, this.held);
  }

  private draw(): void {
    const { ask } = this, t = this.tx.state.get();
    if (!ask) return;
    if (t.phase === "in-block" || t.phase === "finalized") {
      this.ask = null; // once
      void Promise.resolve(ask.done()).finally(() => { this.ask = ask; this.onClose(); });
      return;
    }
    const no = el("button", { type: "button", class: "no", "data-key": "no", onclick: () => this.away() }, "Not now");
    const yes = (text: string, tap: (() => void) | null) => el("button", { type: "button", class: "yes", "data-key": "yes", disabled: tap === null, onclick: tap ?? undefined }, text);
    if (t.phase === "failed") {
      const again = canRetry(t);
      put(this.foot, el("p", { role: "alert" }, trouble(t.failure, t.sent)), yes(t.failure.code === "cash-short" ? "I’ve added it" : again ? "Try again" : "Look again", () => { if (again) { this.tx.reset(); void this.check(); } else this.away(); }), no);
    } else if (t.phase === "review") put(this.foot, yes(ask.yes, () => void this.go()), no);
    else if (underway(t)) put(this.foot, yes(WAIT[t.phase as "sending"], null), el("span", { class: "no", "aria-hidden": "true" }));
    else put(this.foot, yes(ask.yes, null), no);
  }
}
