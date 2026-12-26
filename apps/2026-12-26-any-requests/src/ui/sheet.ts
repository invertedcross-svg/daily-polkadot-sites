// The one sheet: what will happen, what it costs, whether it can be undone, and the tap that does it.
// It stays up from the check to the block, and says each step in words.

import type { Call, Contract } from "../chain/ports.ts";
import { trouble } from "../domain/words.ts";
import { canRetry, underway, type Tx } from "../state/tx.ts";
import { fill, h } from "./h.ts";

export interface Ask {
  title: string;
  /** The one fact that decides it, above the others. */
  promise?: string;
  rows: readonly (readonly [string, string])[];
  button: string;
  /** Made when the person says yes to the title, so a prompt for the account comes from a tap. */
  call(c: Contract): Call;
  /** A name to sign the money with. */
  name?: { label: string; value: string; keep(v: string): void };
  done(): void;
}

let held = 0;
/** The page under the sheet stays where it is. */
function lock(on: boolean): void {
  const { style } = document.body;
  if (on) held = scrollY;
  style.position = on ? "fixed" : "";
  style.inset = on ? `${-held}px 0 auto` : "";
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
  private field = h("div", { class: "field" });
  private foot = h("div", { class: "foot", "aria-live": "polite" });
  /** The person put the sheet away. */
  onClose: () => void = () => undefined;

  constructor(tx: Tx, contract: () => Promise<Contract>) {
    this.tx = tx;
    this.contract = contract;
    this.el.append(this.title, this.field, this.promise, this.rows, this.foot);
    tx.state.subscribe(() => this.draw());
    this.el.addEventListener("cancel", (e) => { e.preventDefault(); this.dismiss(); });
    this.el.addEventListener("click", (e) => { if (e.target === this.el) this.dismiss(); });
  }

  open(ask: Ask): void {
    this.tx.reset();
    this.ask = ask;
    fill(this.title, ask.title);
    const { name } = ask;
    this.field.hidden = !name;
    fill(this.field, name && [h("label", { for: "who" }, name.label), h("input", { id: "who", maxlength: 24, autocomplete: "given-name", value: name.value, oninput: (e: Event) => name.keep((e.target as HTMLInputElement).value.trim()) })]);
    this.promise.hidden = !ask.promise;
    fill(this.promise, ask.promise ?? null);
    fill(this.rows, ask.rows.map(([k, v]) => [h("dt", null, k), h("dd", null, v)]));
    lock(true);
    this.el.showModal();
    this.title.focus();
    this.draw();
    this.check();
  }

  private check(): void {
    const { ask } = this;
    if (!ask) return;
    void this.contract().then((c) => { if (this.ask === ask) void this.tx.check(ask.call(c)); }, () => { if (this.ask === ask) void this.tx.check({ fn: "", args: [] }); });
  }
  private async go(): Promise<void> {
    const { ask } = this;
    if (!ask) return;
    // The name may have changed since the check, so the call is made again with it.
    if (ask.name) await this.tx.check(ask.call(await this.contract()));
    await this.tx.confirm();
  }

  /** Once a signature is out the app cannot take it back, so the sheet stays. */
  dismiss(): void { if (this.ask && !underway(this.tx.state.get())) this.onClose(); }
  shut(): void {
    this.ask = null;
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
    const no = h("button", { class: "plain", type: "button", "data-key": "no", onclick: () => this.dismiss() }, "Not now");
    if (t.phase === "failed") {
      const again = canRetry(t);
      fill(this.foot, h("p", { class: "trouble", role: "alert" }, trouble(t.failure, t.sent)),
        h("button", { class: "go", type: "button", "data-key": "go", onclick: () => { if (again) { this.tx.reset(); this.check(); } else this.dismiss(); } }, again ? "Try again" : "Look again"), no);
      return;
    }
    const wait = { permission: "Let the app send it", approval: "Approve it in the app", sending: "On its way" }[t.phase as "sending"];
    fill(this.foot, wait
      // "Not now" keeps its place, so the sheet does not drop under a thumb.
      ? [h("button", { class: "go", type: "button", disabled: true, "data-key": "go" }, wait), h("span", { class: "plain gone", "aria-hidden": "true" })]
      : [h("button", { class: "go", type: "button", "data-key": "go", disabled: t.phase !== "review", onclick: () => void this.go() }, ask.button), no]);
  }
}
