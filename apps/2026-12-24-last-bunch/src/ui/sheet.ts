// The one sheet: what will happen, what it costs, whether it can be undone, and the tap that does it.
// It stays up from the check to the block, and says each step in words.

import type { Call } from "../chain/ports.ts";
import { trouble } from "../domain/words.ts";
import { canRetry, underway, type Tx } from "../state/tx.ts";
import { fill, h, refill } from "./h.ts";

export interface Ask {
  /** Names the state for the history and the screenshots. */
  name: string;
  title: string;
  rows: () => readonly (readonly [string, string])[];
  /** Left out for a sheet with its own controls. */
  button?: () => string;
  tone?: "coral" | "leaf" | "paper";
  /** Read at the moment of the check, so a price that just fell is the price that is signed. */
  call?: () => Call | null;
  /** Changes when the call has to be checked again. */
  key?: () => string;
  extra?: () => HTMLElement | null;
  done?: () => void;
}

/** The page under the sheet stays where it is. */
let held = 0;
function lock(on: boolean): void {
  const { style } = document.body;
  if (on) held = scrollY;
  style.position = on ? "fixed" : "";
  style.inset = on ? `${-held}px 0 auto` : "";
  document.documentElement.classList.toggle("held", on);
  if (!on) scrollTo(0, held);
}

export class Sheet {
  readonly el = h("dialog", { class: "sheet", "aria-labelledby": "ask" });
  ask: Ask | null = null;
  private tx: Tx;
  private checked = "";
  private title = h("h2", { id: "ask", tabindex: "-1", autofocus: true });
  private rows = h("dl", { class: "facts" });
  private extra = h("div", { class: "extra" });
  private foot = h("div", { class: "foot", "aria-live": "polite" });
  /** Called when the person puts the sheet away. */
  onClose: () => void = () => undefined;

  constructor(tx: Tx) {
    this.tx = tx;
    this.el.append(this.title, this.extra, this.rows, this.foot);
    tx.state.subscribe(() => this.draw());
    this.el.addEventListener("cancel", (e) => { e.preventDefault(); this.dismiss(); });
    this.el.addEventListener("click", (e) => { if (e.target === this.el) this.dismiss(); });
  }

  open(ask: Ask): void {
    this.tx.reset();
    this.ask = ask;
    this.checked = "";
    fill(this.title, ask.title);
    fill(this.extra, ask.extra?.() ?? null);
    this.extra.hidden = !ask.extra;
    if (!this.el.open) { lock(true); this.el.showModal(); }
    this.check();
    this.draw();
  }

  /** The screens call this after every read: the price may have fallen while the sheet is up. */
  update(): void {
    if (!this.ask) return;
    this.check();
    this.draw();
  }

  private check(): void {
    const { ask } = this;
    if (!ask?.call) return;
    const key = ask.key?.() ?? "once";
    const at = this.tx.state.get().phase;
    if (key === this.checked || !(at === "idle" || at === "review" || at === "checking")) return;
    const call = ask.call();
    if (!call) return;
    this.checked = key;
    void this.tx.check(call);
  }

  /** Once a signature is out the app cannot take it back, so the sheet stays. */
  dismiss(): void {
    if (underway(this.tx.state.get()) || !this.ask) return;
    this.onClose();
  }
  shut(): void {
    this.ask = null;
    this.tx.reset();
    if (this.el.open) { this.el.close(); lock(false); }
  }

  private draw(): void {
    const { ask } = this;
    if (!ask) return;
    const s = this.tx.state.get();
    if (s.phase === "in-block" || s.phase === "finalized") {
      const { done } = ask;
      this.ask = null;
      this.onClose();
      done?.();
      return;
    }
    refill(this.rows, ask.rows().flatMap(([k, v]) => [h("dt", null, k), h("dd", null, v)]));
    const tone = ask.tone ?? "coral";
    const no = h("button", { class: "quiet", type: "button", "data-key": "no", onclick: () => this.dismiss() }, ask.button ? "Not now" : "Close");
    if (!ask.button) { refill(this.foot, no); return; }
    if (s.phase === "failed") {
      const again = canRetry(s);
      refill(this.foot,
        h("p", { class: "trouble", role: "alert" }, trouble(s.failure, s.sent)),
        h("button", { class: `slab ${tone}`, type: "button", "data-key": "go", onclick: () => {
          if (!again) { this.dismiss(); return; } // the screen reads the contract again when the sheet goes
          this.checked = "";
          this.tx.reset();
          this.update();
        } }, again ? "Try again" : "Check again"), no);
      return;
    }
    const wait = { permission: "Let the app send it", approval: "Approve it in the app", sending: "Sending", checking: "Checking", idle: "", review: "" }[s.phase];
    refill(this.foot, wait && s.phase !== "checking"
      ? h("button", { class: "slab", type: "button", disabled: true }, wait)
      : [h("button", { class: `slab ${tone}`, type: "button", "data-key": "go", disabled: s.phase !== "review", onclick: () => void this.tx.confirm() }, ask.button()), no]);
  }
}
