// The one sheet. It says what will happen to the money before anything is signed, and it stays until
// the call is in a block. The way it drives a send is Going Dutch's and Comes Back's.

import type { Call } from "../chain/ports.ts";
import { toChainError, type Failure } from "../chain/errors.ts";
import { canRetry, underway, type Tx } from "../state/tx.ts";
import { el, put, said } from "./el.ts";
import { trouble } from "./words.ts";

export interface Ask {
  title: string;
  rows: readonly (readonly [string, string])[];
  yes: string;
  /** Makes the call. It may have to store a file or a proof first. */
  call(): Promise<Call>;
  /** What `call` itself asks for in the app, when it does: "Say yes in the app: ...". */
  first?: string;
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
  private foot = el("div", { "aria-live": "polite" });
  private stop: Failure | null = null;
  private ahead = false;

  constructor(tx: Tx) {
    this.tx = tx;
    this.el.append(this.title, this.rows, this.foot);
    tx.state.subscribe(() => this.draw());
    this.el.addEventListener("cancel", (e) => { e.preventDefault(); this.away(); });
    this.el.addEventListener("click", (e) => { if (e.target === this.el) this.away(); });
  }

  open(ask: Ask): void {
    this.tx.reset();
    [this.ask, this.call, this.stop] = [ask, null, null];
    this.title.textContent = ask.title;
    put(this.rows, ask.rows.map(([k, v]) => el("div", {}, el("dt", {}, k), el("dd", {}, said(v)))));
    this.el.showModal();
    this.title.focus();
    this.draw();
    if (!ask.first) void this.check();
  }
  /** Checks the call, storing a file or a proof first when there is one. */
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
    await this.tx.check(this.call);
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
    const no = el("button", { type: "button", class: "no", "data-key": "no", onclick: () => this.away() }, "Not now");
    const yes = (text: string, tap: (() => void) | null) => el("button", { type: "button", class: "go", "data-key": "yes", disabled: tap === null, onclick: tap ?? undefined }, text);
    if (this.stop) put(this.foot, el("p", { role: "alert" }, trouble(this.stop)), yes(this.stop.code === "reverted" && this.stop.name === "NotAPerson" ? "Check again" : "Try again", () => void (ask.first ? this.go() : this.check())), no);
    else if (this.ahead) put(this.foot, yes(ask.first ?? ask.yes, null), el("span", { class: "no", "aria-hidden": "true" }));
    else if (t.phase === "failed") {
      const again = canRetry(t);
      put(this.foot, el("p", { role: "alert" }, trouble(t.failure, t.sent)), yes(!again ? "Look again" : t.failure.code === "reverted" && t.failure.name === "NotAPerson" ? "Check again" : "Try again", () => { if (again) { this.tx.reset(); void this.check(); } else { this.shut(); void ask.done(); } }), no);
    } else if (underway(t)) put(this.foot, yes(WAIT[t.phase as "sending"], null), el("span", { class: "no", "aria-hidden": "true" }));
    else if (t.phase === "checking") put(this.foot, yes(ask.yes, null), no);
    else put(this.foot, yes(ask.yes, () => void this.go()), no);
  }
}
