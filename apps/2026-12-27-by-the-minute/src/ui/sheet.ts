// The one sheet: what will happen, what it costs, whether it can be undone, and the tap that does it.
// It stays up from the check to the block, and says each step in words.

import type { Call, Contract } from "../chain/ports.ts";
import { parseCash } from "../domain/cash.ts";
import { trouble } from "../domain/words.ts";
import { canRetry, underway, type Tx } from "../state/tx.ts";
import { fill, h, set } from "./h.ts";

export interface Ask {
  title: string;
  /** The one fact that decides it, above the others. */
  promise?: string;
  rows: readonly (readonly [string, string])[];
  button: string | ((sum: string) => string);
  /** Made when the person has opened the sheet, so a prompt for the account comes from a tap. */
  call(c: Contract, sum: string): Call | Promise<Call>;
  /** A sum to type, in dollars. */
  sum?: { label: string };
  done(): void;
}

let held = 0;
/** The page under the sheet stays where it is. */
function lock(on: boolean): void {
  const { style } = document.body;
  if (on) held = scrollY;
  style.position = on ? "fixed" : "";
  style.inset = on ? `${-held}px 0 auto` : "";
  style.height = on ? `${innerHeight + held}px` : "";
  style.overflow = on ? "hidden" : "";
  if (!on) scrollTo(0, held);
}

export class Sheet {
  readonly el = h("dialog", { class: "sheet", "aria-labelledby": "ask" });
  ask: Ask | null = null;
  private tx: Tx;
  private contract: () => Promise<Contract>;
  private title = h("h2", { id: "ask", tabindex: "-1" });
  private promise = h("p", { class: "promise" });
  private rows = h("dl", null);
  private sum = h("input", { id: "sum", inputmode: "decimal", autocomplete: "off", maxlength: 7, "data-key": "sum", oninput: () => { this.check(); this.draw(); } });
  private label = h("label", { for: "sum" });
  private field = h("div", { class: "sum" }, this.label, h("span", { class: "typed" }, "$", this.sum));
  private foot = h("div", { class: "act", "aria-live": "polite" });
  /** The person put the sheet away. */
  onClose: () => void = () => undefined;

  constructor(tx: Tx, contract: () => Promise<Contract>) {
    this.tx = tx;
    this.contract = contract;
    this.el.append(h("div", { class: "in" }, this.title, this.promise, this.field, this.rows, this.foot));
    tx.state.subscribe(() => this.draw());
    this.el.addEventListener("cancel", (e) => { e.preventDefault(); this.dismiss(); });
    this.el.addEventListener("click", (e) => { if (e.target === this.el) this.dismiss(); });
  }

  open(ask: Ask): void {
    this.tx.reset();
    this.ask = ask;
    fill(this.title, set(ask.title));
    this.promise.hidden = !ask.promise;
    fill(this.promise, ask.promise ?? null);
    this.field.hidden = !ask.sum;
    fill(this.label, ask.sum?.label ?? null);
    this.sum.value = "";
    fill(this.rows, ask.rows.map(([k, v]) => h("div", null, h("dt", null, k), h("dd", null, v))));
    lock(true);
    this.el.showModal();
    this.title.focus();
    this.draw();
    this.check();
  }

  /** A sum was asked for and there is none yet. */
  private blank(): boolean { return this.ask?.sum !== undefined && parseCash(this.sum.value) === null; }
  private turn = 0;
  private check(): void {
    const { ask } = this, mine = ++this.turn;
    if (!ask || this.blank()) return;
    const go = (call: Call) => { if (this.ask === ask && mine === this.turn) void this.tx.check(call); };
    // The account first, before the call is made or anything is checked. The app may have to ask for it.
    this.waits("Say yes in the app…");
    void this.contract().then((c) => { if (mine === this.turn) this.waits("One moment…", 1500); return ask.call(c, this.sum.value); })
      .then(go, (e: unknown) => { if (this.ask === ask && mine === this.turn) void this.tx.check({ fn: "", args: [] }, e); });
  }
  /** What the button says when the check takes long: a new account waits here for its first credit. */
  private slow = "";
  private timer: ReturnType<typeof setTimeout> | undefined;
  private waits(say: string, after = 500): void {
    clearTimeout(this.timer);
    this.slow = "";
    this.timer = setTimeout(() => { this.slow = say; this.draw(); }, after);
  }

  /** Once a signature is out the app cannot take it back, so the sheet stays. */
  dismiss(): void { if (this.ask && !underway(this.tx.state.get())) this.onClose(); }
  shut(): void {
    this.ask = null;
    clearTimeout(this.timer);
    this.turn++;
    this.tx.reset();
    if (this.el.open) { this.el.close(); lock(false); }
  }

  private draw(): void {
    const { ask } = this;
    if (!ask) return;
    const t = this.tx.state.get();
    if (t.phase === "in-block" || t.phase === "finalized") {
      this.onClose();
      ask.done();
      return;
    }
    this.sum.disabled = underway(t);
    const no = h("button", { class: "plain", type: "button", "data-key": "no", onclick: () => this.dismiss() }, "Not now");
    if (t.phase === "failed") {
      const again = canRetry(t);
      fill(this.foot, h("p", { class: "trouble", role: "alert" }, trouble(t.failure, t.sent)),
        h("button", { class: "go", type: "button", "data-key": "yes", onclick: () => { if (again) this.check(); else this.dismiss(); } }, again ? (t.failure.code === "no-account" ? "Sign in" : "Try again") : "Look again"), no);
      return;
    }
    const wait = { permission: "Let the app send it…", approval: "Approve it in the app…", sending: "On its way…" }[t.phase as "sending"];
    fill(this.foot, wait
      // "Not now" keeps its place, so the sheet does not drop under a thumb.
      ? [h("button", { class: "go", type: "button", disabled: true, "data-key": "yes" }, wait), h("span", { class: "plain gone", "aria-hidden": "true" })]
      : [h("button", { class: "go", type: "button", "data-key": "yes", disabled: t.phase !== "review" || this.blank(), onclick: () => void this.tx.confirm() }, t.phase !== "review" && !this.blank() && this.slow ? this.slow : typeof ask.button === "string" ? ask.button : ask.button(this.sum.value)), no]);
  }
}
