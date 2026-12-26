// The one sheet. It says what will happen to the money before anything is signed, and it stays until
// the call is in a block.

import type { Call } from "../chain/ports.ts";
import { toChainError, type Failure } from "../chain/errors.ts";
import { canRetry, underway, type Tx } from "../state/tx.ts";
import { el, put } from "./el.ts";
import { trouble } from "./lines.ts";

export interface Ask {
  title: string;
  rows: readonly (readonly [string, string])[];
  yes: string;
  /** Ends something for good, so its button is not the color of paying. */
  grave?: boolean;
  call(): Call;
  /** What has to be true first, like the files being there. Its failure is said, and nothing is sent. */
  first?(): Promise<unknown>;
  /** What the person's yes sets off before the call, with a yes of its own in the app. If it fails, the call isn't sent. */
  before?(): Promise<unknown>;
  /** A name everyone will see. */
  name?: { value: string; keep(v: string): void };
  /** Takes nothing from the person, so their tap on the page was the yes. */
  quick?: true;
  /** Runs when the call is in a block, before the sheet goes away. */
  done(): void | Promise<void>;
}
const WAIT = { permission: "Say yes in the app", approval: "Say yes in the app", sending: "Sending" } as const;

export class Sheet {
  readonly el = el("dialog", { class: "sheet", "aria-labelledby": "sheet-title" });
  ask: Ask | null = null;
  onClose: () => void = () => undefined;
  private tx: Tx;
  private title = el("h2", { id: "sheet-title", tabindex: "-1" });
  private who = el("div", { class: "field" });
  private rows = el("dl");
  private foot = el("div", { "aria-live": "polite" });
  private held = 0;
  private stop: Failure | null = null;
  private ahead = false;

  constructor(tx: Tx) {
    this.tx = tx;
    this.el.append(this.title, this.who, this.rows, this.foot);
    tx.state.subscribe(() => this.draw());
    this.el.addEventListener("cancel", (e) => { e.preventDefault(); this.away(); });
    this.el.addEventListener("click", (e) => { if (e.target === this.el) this.away(); });
  }

  open(ask: Ask): void {
    this.tx.reset();
    this.ask = ask;
    this.stop = null;
    this.title.textContent = ask.title;
    const { name } = ask;
    this.who.hidden = !name;
    put(this.who);
    if (name) this.who.append(el("label", { for: "who" }, "Your name"), el("input", { id: "who", maxlength: 24, autocomplete: "given-name", value: name.value, oninput: (e) => { name.keep((e.target as HTMLInputElement).value.trim()); } }));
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
    this.stop = null;
    if (ask.first) {
      try { await ask.first(); } catch (e) { if (this.ask === ask) { this.stop = toChainError(e).failure; this.draw(); } return; }
      if (this.ask !== ask) return;
    }
    await this.tx.check(ask.call());
    if (ask.quick && this.ask === ask) await this.tx.confirm();
  }
  private async go(): Promise<void> {
    const { ask } = this;
    if (!ask) return;
    if (ask.name) await this.tx.check(ask.call()); // the name may have changed
    if (ask.before) {
      if (this.ahead || this.tx.state.get().phase !== "review") return;
      this.ahead = true;
      this.draw();
      try { await ask.before(); } catch (e) { this.stop = toChainError(e).failure; }
      this.ahead = false;
      this.draw();
      if (this.stop) return;
    }
    await this.tx.confirm();
  }
  /** The person puts it away. Not while something is out: the app can’t take that back. */
  away(): void { if (this.ask && !this.ahead && !underway(this.tx.state.get())) this.onClose(); }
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
    const yes = (text: string, tap: (() => void) | null) => el("button", { type: "button", class: ask.grave ? "go grave" : "go", "data-key": "yes", disabled: tap === null, onclick: tap ?? undefined }, text);
    if (this.stop) put(this.foot, el("p", { role: "alert" }, trouble(this.stop)), yes("Try again", () => { this.stop = null; this.draw(); void this.check(); }), no);
    else if (this.ahead) put(this.foot, yes("Say yes in the app: the files", null), el("span", { class: "no", "aria-hidden": "true" }));
    else if (t.phase === "failed") {
      const again = canRetry(t);
      put(this.foot, el("p", { role: "alert" }, trouble(t.failure, t.sent)), yes(again && t.failure.code !== "cash-short" ? "Try again" : "Check again", () => { if (again) { this.tx.reset(); void this.check(); } else this.away(); }), no);
    } else if (t.phase === "review") put(this.foot, yes(ask.yes, () => void this.go()), no);
    else if (underway(t)) put(this.foot, yes(WAIT[t.phase as "sending"], null), el("span", { class: "no", "aria-hidden": "true" }));
    else put(this.foot, yes(ask.yes, null), no);
  }
}
