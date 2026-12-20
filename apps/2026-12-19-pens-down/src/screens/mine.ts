// Join a quiz by its number, and the quiz nights you host or play in.

import { photo } from "../ui/photo.ts";
import { h, replace, toast } from "../ui/dom.ts";
import type { Ctx } from "../app.ts";
import { phaseOf, type Quiz } from "../domain/quiz.ts";
import { formatCash } from "../domain/money.ts";

export class MineScreen {
  constructor(private main: HTMLElement, private ctx: Ctx) {}
  destroy() {}

  async start() {
    const num = h("input#quiz-num", { type: "text", inputMode: "numeric", pattern: "[0-9]*", autocomplete: "off", placeholder: "12", "aria-describedby": "num-help" });
    const list = h("div.mine-list", { "aria-busy": "true" }, h("div.sk-line"), h("div.sk-line"));
    replace(this.main,
      h("header.night-head.night-scope.compact", photo("table-toast", { decorative: true, eager: true, sizes: "100vw", className: "night-photo" }),
        h("div.night-head-copy", h("h1.night-name", "Join a quiz"), h("p.night-meta", h("span", "Type the number your host puts on the pub's screen.")))),
      h("section.console.mine",
        h("form.num-form.paper-scope", { onsubmit: (e: Event) => {
          e.preventDefault();
          const v = num.value.trim();
          if (!/^\d{1,9}$/.test(v) || Number(v) < 1) { toast("Type the number your host shows, like 12.", "err"); num.focus(); return; }
          this.ctx.go(`#quiz=${Number(v)}`);
        } },
          h("label.field.num-field", { htmlFor: "quiz-num" }, h("span.num-label", "Quiz number"), num, h("small#num-help", "One phone per table joins. Everyone else plays along.")),
          h("button.btn.primary", { type: "submit" }, "Open the quiz"),
        ),
        h("h2", "Your quiz nights"),
        list,
      ),
    );
    if (!this.ctx.inHost) {
      replace(list, h("p.empty", "Open Pens Down in the Polkadot app to see the nights you host or play in. Here you can open a quiz by its number, or ", h("a.text-link", { href: "#demo=sheet" }, "look at the sample night"), "."));
      list.removeAttribute("aria-busy");
      return;
    }
    try {
      const chain = await this.ctx.paseo();
      const me = chain.me();
      if (!me) { replace(list, h("p.empty", "Sign in with Polkadot at the top of the app to see your nights.")); return; }
      const quizzes = await chain.mine(me, 12);
      replace(list, quizzes.length ? h("ul.mine-rows", quizzes.map((q) => this.row(q, me))) : h("p.empty", "No nights yet. Host one, or ask your host for tonight's number."));
    } catch {
      replace(list, h("p.empty", "Your nights didn't load from Paseo. Reload to try again."));
    } finally { list.removeAttribute("aria-busy"); }
  }

  private row(q: Quiz, me: string): HTMLElement {
    const host = q.host === me.toLowerCase();
    const ph = phaseOf(q);
    const where = ph.kind === "joining" ? "Teams joining" : ph.kind === "finished" ? "Finished" : ph.kind === "cancelled" ? "Cancelled" : `Round ${q.currentRound} of ${q.rounds}`;
    return h("li", h("a.mine-row", { href: `#quiz=${q.id}` },
      h("span.mine-num", String(q.id)),
      h("span.mine-text", h("span.mine-name", q.name || `Quiz ${q.id}`), h("span.mine-sub", `${host ? "You host" : "You play"} · ${where} · ${formatCash(q.pot)} pot`)),
    ));
  }
}
