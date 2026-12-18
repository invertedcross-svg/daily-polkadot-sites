// From Room Draw and Fair Shake (this repo), with Reserved's words. A bottom sheet on phones.
// The review sheet every write to Paseo goes through: what will happen, what it costs, then
// one button. While it runs, the button shows where the transaction is; if it fails, the
// sheet stays open with what went wrong and what to do.

import { h, replace, announce } from "./dom.ts";
import { ChainError, type SendStatus } from "../chain/types.ts";

export interface SheetRow { label: string; value: string | Node; strong?: boolean }

export interface SheetOptions {
  title: string;
  lede?: string;
  rows?: SheetRow[];
  body?: Node;
  note?: string;
  confirm: string;
  /** Demo: say plainly that nothing is signed or sent. */
  demo?: boolean;
  tone?: "primary" | "danger";
  /** For a form: the sheet hands over a switch, and the button stays off until the form says it's ready. */
  ready?: (set: (ok: boolean) => void) => void;
  /** Do the work. Report progress through status. Throw to show an error. */
  run: (status: (s: SendStatus | string) => void) => Promise<void>;
}

const DEMO_WORDS: Record<string, string> = {
  signing: "Demo: no signature needed…",
  broadcasting: "Demo: pretending to send…",
  "in-block": "Demo: nearly there…",
  done: "Done",
};

const STATUS_WORDS: Record<string, string> = {
  permission: "Allow Reserved to send in the Polkadot app…",
  approving: "Approve the deposit and the booking in the Polkadot app…",
  approved: "Approved. Sending…",
  signing: "Waiting for your approval in the Polkadot app…",
  broadcasting: "Sending to Paseo…",
  "in-block": "In a block. Confirming…",
  done: "Done",
};

export function openSheet(o: SheetOptions): Promise<boolean> {
  return new Promise((resolve) => {
    let busy = false;
    const opener = document.activeElement as HTMLElement | null;
    let finished = false;
    const status = h("p.sheet-status", { role: "status", "aria-live": "polite" });
    const error = h("div.sheet-error", { role: "alert", hidden: true });
    const go = h("button.btn", { type: "button", class: o.tone === "danger" ? "danger" : "primary", "data-act": "confirm" }, o.confirm);
    const cancel = h("button.btn.quiet", { type: "button", "data-act": "cancel" }, "Not now");
    const close = h("button.icon-btn.sheet-close", { type: "button", "aria-label": "Close" }, "×");
    const dlg = h("dialog.sheet", { "aria-labelledby": "sheet-title" },
      h("div.sheet-inner",
        h("span.sheet-grab", { "aria-hidden": "true" }),
        h("header.sheet-head", h("h2#sheet-title", o.title), close),
        o.lede ? h("p.sheet-lede", o.lede) : null,
        o.rows?.length
          ? h("dl.sheet-rows", o.rows.map((r) => h("div.sheet-row", { class: r.strong ? "strong" : undefined }, h("dt", r.label), h("dd", r.value))))
          : null,
        o.body ?? null,
        o.note ? h("p.sheet-note", o.note) : null,
        error,
        h("div.sheet-actions", cancel, go),
        status,
      ),
    );

    let ok = true;
    o.ready?.((v) => { ok = v; if (!busy) go.disabled = !v; });

    const finish = (ok: boolean) => {
      if (finished) return;
      finished = true;
      dlg.close();
      dlg.remove();
      if (opener?.isConnected) opener.focus({ preventScroll: true });
      resolve(ok);
    };
    const tryClose = () => { if (!busy) finish(false); };
    close.addEventListener("click", tryClose);
    cancel.addEventListener("click", tryClose);
    dlg.addEventListener("cancel", (e) => { e.preventDefault(); tryClose(); });
    dlg.addEventListener("click", (e) => { if (e.target === dlg) tryClose(); });

    go.addEventListener("click", async () => {
      if (busy) return;
      busy = true;
      error.hidden = true;
      go.disabled = true;
      cancel.disabled = true;
      close.disabled = true;
      go.classList.add("loading");
      const set = (s: string) => {
        const words = (o.demo ? DEMO_WORDS[s] : STATUS_WORDS[s]) ?? s;
        status.textContent = words;
      };
      set("Checking with Paseo…");
      try {
        await o.run(set);
        set("done");
        announce(`${o.title}: done.`);
        setTimeout(() => finish(true), 260);
      } catch (e) {
        const err = e instanceof ChainError ? e : new ChainError(e instanceof Error && e.message ? e.message : "Something went wrong.", "unknown");
        const what = err.nothingSent ? "Nothing was sent, and nothing changed." : "It may still go through. Wait a moment, then reload the page before trying again.";
        replace(error, h("strong", err.message), h("span", ` ${what}`));
        error.classList.toggle("soft", err.nothingSent);
        error.hidden = false;
        status.textContent = "";
      } finally {
        busy = false;
        go.disabled = !ok;
        cancel.disabled = false;
        close.disabled = false;
        go.classList.remove("loading");
      }
    });

    document.body.append(dlg);
    dlg.showModal();
    // A sheet with fields opens at its top, on its title; a receipt opens on the button that acts.
    const title = dlg.querySelector<HTMLElement>("h2");
    if (title && dlg.querySelector("input, textarea, select")) {
      title.tabIndex = -1;
      title.focus();
    } else go.focus();
  });
}

export interface PanelAction { id: string; label: string; tone?: "primary" | "danger" | "ghost" | "quiet" }

/** A sheet that shows something and offers a few actions; resolves with the one picked, or null. */
export function openPanel(o: { title: string; lede?: string; rows?: SheetRow[]; body?: Node; actions: PanelAction[] }): Promise<string | null> {
  return new Promise((resolve) => {
    const opener = document.activeElement as HTMLElement | null;
    const close = h("button.icon-btn.sheet-close", { type: "button", "aria-label": "Close" }, "×");
    const buttons = o.actions.map((a) => h("button.btn", { type: "button", class: a.tone ?? "ghost", "data-act": a.id }, a.label));
    const dlg = h("dialog.sheet", { "aria-labelledby": "panel-title" },
      h("div.sheet-inner",
        h("span.sheet-grab", { "aria-hidden": "true" }),
        h("header.sheet-head", h("h2#panel-title", o.title), close),
        o.lede ? h("p.sheet-lede", o.lede) : null,
        o.rows?.length ? h("dl.sheet-rows", o.rows.map((r) => h("div.sheet-row", { class: r.strong ? "strong" : undefined }, h("dt", r.label), h("dd", r.value)))) : null,
        o.body ?? null,
        buttons.length ? h("div.sheet-actions.stack", buttons) : null,
      ),
    );
    let done = false;
    const finish = (v: string | null) => {
      if (done) return;
      done = true;
      dlg.close();
      dlg.remove();
      if (opener?.isConnected) opener.focus({ preventScroll: true });
      resolve(v);
    };
    close.addEventListener("click", () => finish(null));
    dlg.addEventListener("cancel", (e) => { e.preventDefault(); finish(null); });
    dlg.addEventListener("click", (e) => { if (e.target === dlg) finish(null); });
    buttons.forEach((b, i) => b.addEventListener("click", () => finish(o.actions[i].id)));
    document.body.append(dlg);
    dlg.showModal();
    (buttons[0] ?? close).focus();
  });
}
