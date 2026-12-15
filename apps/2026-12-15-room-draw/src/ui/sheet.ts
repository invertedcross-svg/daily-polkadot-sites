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
  permission: "Allow Room Draw to send in the Polkadot app…",
  signing: "Waiting for your approval in the Polkadot app…",
  broadcasting: "Sending to Paseo…",
  "in-block": "In a block. Confirming…",
  done: "Done",
};

export function openSheet(o: SheetOptions): Promise<boolean> {
  return new Promise((resolve) => {
    let busy = false;
    let finished = false;
    const status = h("p.sheet-status", { role: "status", "aria-live": "polite" });
    const error = h("div.sheet-error", { role: "alert", hidden: true });
    const go = h("button.btn", { type: "button", class: o.tone === "danger" ? "danger" : "primary", "data-act": "confirm" }, o.confirm);
    const cancel = h("button.btn.quiet", { type: "button", "data-act": "cancel" }, "Not now");
    const close = h("button.icon-btn.sheet-close", { type: "button", "aria-label": "Close" }, "×");
    const dlg = h("dialog.sheet", { "aria-labelledby": "sheet-title" },
      h("div.sheet-inner",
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

    const finish = (ok: boolean) => {
      if (finished) return;
      finished = true;
      dlg.close();
      dlg.remove();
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
        go.setAttribute("aria-label", words);
      };
      set("Checking with Paseo…");
      try {
        await o.run(set);
        set("done");
        announce(`${o.title}: done.`);
        setTimeout(() => finish(true), 260);
      } catch (e) {
        const err = e instanceof ChainError ? e : new ChainError(e instanceof Error && e.message ? e.message : "Something went wrong.", "unknown");
        const what = err.nothingSent ? "Nothing was sent, and nothing changed." : "It may still go through. Wait a moment, then reload the draw before trying again.";
        replace(error, h("strong", err.message), h("span", ` ${what}`));
        error.hidden = false;
        status.textContent = "";
        go.removeAttribute("aria-label");
        go.textContent = "Try again";
      } finally {
        busy = false;
        go.disabled = false;
        cancel.disabled = false;
        close.disabled = false;
        go.classList.remove("loading");
      }
    });

    document.body.append(dlg);
    dlg.showModal();
    go.focus();
  });
}

/** 30_000_000 planck -> "0.003 PAS" (Paseo's PAS has 10 decimals). */
export function pas(planck: bigint): string {
  if (planck <= 0n) return "nothing";
  const whole = planck / 10_000_000_000n;
  const frac = planck % 10_000_000_000n;
  let f = frac.toString().padStart(10, "0").replace(/0+$/, "");
  if (whole === 0n && f.length > 4) {
    const lead = f.match(/^0*/)![0].length;
    f = f.slice(0, Math.min(f.length, lead + 2));
  } else f = f.slice(0, 4);
  return `${whole}${f ? "." + f : ""} PAS`;
}
