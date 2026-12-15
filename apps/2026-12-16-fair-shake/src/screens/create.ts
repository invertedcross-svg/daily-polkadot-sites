// Start a game: what it is, how many places, the fee, and when the first week is. Two
// transactions in one review: create the game, then open its first week.

import { h, replace } from "../ui/dom.ts";
import { openSheet } from "../ui/sheet.ts";
import type { Ctx } from "../app.ts";
import { ChainError } from "../chain/types.ts";
import { money, parsePas } from "../domain/money.ts";
import { promise } from "../state/view.ts";
import { longWhen } from "./common.ts";

interface Form {
  title: string; place: string; capacity: number; teams: number; fee: bigint; personOnly: boolean;
  closesAt: number; cutoff: number; startsAt: number;
}

export class CreateScreen {
  constructor(private main: HTMLElement, private ctx: Ctx) {}
  destroy() {}

  async start() {
    const now = Math.floor(Date.now() / 1000);
    const t = new Date((now + 3 * 86400) * 1000); t.setHours(19, 0, 0, 0);
    const local = (d: Date) => { const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 16); };

    const err = (id: string) => h(`p#${id}.field-err`, { hidden: true, role: "alert" });
    const title = h("input#c-title", { type: "text", maxLength: 64, required: true, placeholder: "Tuesday volleyball", "aria-describedby": "e-title" });
    const place = h("input#c-place", { type: "text", maxLength: 64, placeholder: "Marsa Sports Complex, court 2" });
    const cap = h("input#c-cap", { type: "number", min: 2, max: 32, value: "12", inputMode: "numeric", required: true, "aria-describedby": "e-cap h-cap" });
    const teams = h("select#c-teams", [1, 2, 3, 4].map((n) => h("option", { value: String(n), selected: n === 2 }, n === 1 ? "No teams" : `${n} teams`)));
    const fee = h("input#c-fee", { type: "text", inputMode: "decimal", value: "0", "aria-describedby": "e-fee h-fee" });
    const person = h("input#c-person", { type: "checkbox" });
    const kick = h("input#c-kick", { type: "datetime-local", value: local(t), required: true, "aria-describedby": "e-kick" });
    const close = h("select#c-close", ["2", "6", "12", "24", "48"].map((v) => h("option", { value: v, selected: v === "24" }, `${v} hours before`)));
    const cut = h("select#c-cut", ["1", "2", "4", "8", "24"].map((v) => h("option", { value: v, selected: v === "4" }, `${v} ${v === "1" ? "hour" : "hours"} before`)));
    const promiseLine = h("p.small.promise-line");
    const updatePromise = () => {
      const c = Number(cap.value);
      promiseLine.textContent = Number.isInteger(c) && c >= 2 ? `For example, ${promise(c + 3, c).charAt(0).toLowerCase()}${promise(c + 3, c).slice(1)}` : "";
    };
    cap.addEventListener("input", updatePromise);
    updatePromise();

    const errors: Record<string, HTMLElement> = { title: err("e-title"), cap: err("e-cap"), fee: err("e-fee"), kick: err("e-kick") };
    const inputs: Record<string, HTMLElement> = { title, cap, fee, kick };
    // Clear a field's error as soon as it is edited, so a fixed field stops looking wrong.
    for (const k of Object.keys(inputs)) inputs[k].addEventListener("input", () => { errors[k].hidden = true; inputs[k].removeAttribute("aria-invalid"); });

    const read = (): Form | null => {
      for (const k of Object.keys(errors)) { errors[k].hidden = true; inputs[k].removeAttribute("aria-invalid"); }
      const bad: [string, string][] = [];
      const tl = new TextEncoder().encode(title.value.trim()).length;
      if (tl === 0) bad.push(["title", "Give the game a name people will recognise."]);
      else if (tl > 64) bad.push(["title", "That name is too long. Keep it under 64 letters."]);
      const c = Number(cap.value);
      if (!Number.isInteger(c) || c < 2 || c > 32) bad.push(["cap", "Places must be a whole number from 2 to 32."]);
      const f = parsePas(fee.value);
      if (f === null) bad.push(["fee", "Write the fee as a number of PAS, like 6 or 2.5. Use 0 for a free game."]);
      const k = Math.floor(new Date(kick.value).getTime() / 1000);
      const closesAt = k - Number(close.value) * 3600, cutoff = k - Number(cut.value) * 3600;
      if (!Number.isFinite(k)) bad.push(["kick", "Pick when the first week kicks off."]);
      else if (closesAt <= Math.floor(Date.now() / 1000) + 300) bad.push(["kick", "Entries would close before anyone could enter. Pick a later kick-off or an earlier close."]);
      else if (k > Math.floor(Date.now() / 1000) + 59 * 86400) bad.push(["kick", "The first week has to be within the next 59 days."]);
      else if (cutoff < closesAt) bad.push(["kick", "Free drop-out has to end after entries close."]);
      for (const [key, text] of bad) { errors[key].textContent = text; errors[key].hidden = false; inputs[key].setAttribute("aria-invalid", "true"); }
      if (bad.length) { inputs[bad[0][0]].focus(); return null; }
      const tm = Number(teams.value);
      return { title: title.value.trim(), place: place.value.trim(), capacity: c, teams: Math.min(tm, c), fee: f!, personOnly: person.checked, closesAt, cutoff, startsAt: k };
    };

    const submit = h("button.btn.primary", { type: "submit" }, "Review and start");
    replace(this.main, h("div.page.create",
      h("p.eyebrow", "New game"),
      h("h1", "Start a game"),
      h("p.lede", "Set it up once. Each week you open entries, and Fair Shake does the rest: the draw, the waiting list, refunds and teams."),
      !this.ctx.inHost ? h("p.note", "Starting a game needs your Polkadot account, so open Fair Shake in the Polkadot app to finish. You can fill this in to see how it works.") : null,
      h("form.create-form", { novalidate: true, onsubmit: (e: Event) => { e.preventDefault(); const f = read(); if (f) void this.review(f); } },
        h("fieldset.group",
          h("legend", "The game"),
          h("label.field", { for: "c-title" }, h("span.field-label", "Name"), title, errors.title),
          h("label.field", { for: "c-place" }, h("span.field-label", "Where (optional)"), place),
          h("div.two",
            h("label.field", { for: "c-cap" }, h("span.field-label", "Places each week"), cap, h("span#h-cap.field-help", "How many can play."), errors.cap),
            h("label.field", { for: "c-teams" }, h("span.field-label", "Split into"), teams)),
          promiseLine,
          h("label.field", { for: "c-fee" }, h("span.field-label", "Fee per place, in PAS"), fee, h("span#h-fee.field-help", "Held by the contract, paid to you only for places played."), errors.fee),
          h("label.check", h("span.check-box", person), h("span", h("strong", "One place per person"), h("span.field-help", "Each entry needs a Polkadot personhood proof, so nobody can hold two places with two accounts. Only verified people can enter.")))),
        h("fieldset.group",
          h("legend", "The first week"),
          h("label.field", { for: "c-kick" }, h("span.field-label", "Kick-off"), kick, errors.kick),
          h("div.two",
            h("label.field", { for: "c-close" }, h("span.field-label", "Entries close"), close),
            h("label.field", { for: "c-cut" }, h("span.field-label", "Free drop-out until"), cut))),
        h("div.row", submit, h("a.btn.quiet", { href: "#demo" }, "See a demo week first")),
      ),
    ));
    title.focus();
  }

  private async review(f: Form) {
    if (!this.ctx.inHost) {
      await openSheet({
        title: "Open Fair Shake in the Polkadot app",
        lede: "Your game and its fees live on Paseo under your Polkadot account, so it has to be started from the Polkadot app. Nothing was sent.",
        confirm: "See the demo instead",
        run: async () => { setTimeout(() => this.ctx.go("#demo"), 300); },
      });
      return;
    }
    let gameId = 0;
    const ok = await openSheet({
      title: `Start ${f.title}`,
      lede: "The Polkadot app asks you to approve twice: once for the game, once for its first week.",
      rows: [
        { label: "Places", value: `${f.capacity}${f.teams > 1 ? `, in ${f.teams} teams` : ""}` },
        { label: "Fee per place", value: f.fee > 0n ? money(f.fee) : "Free", strong: true },
        { label: "Who can enter", value: f.personOnly ? "Verified people, one place each" : "Anyone with the link" },
        { label: "Entries close", value: longWhen(f.closesAt) },
        { label: "Kick-off", value: longWhen(f.startsAt) },
      ],
      note: "Paseo fees come from your Fair Shake fee allowance. Starting a game costs nothing else.",
      confirm: "Start the game",
      run: async (status) => {
        const chain = await this.ctx.paseo();
        const me = chain.me();
        if (!me) throw new ChainError("Sign in to the Polkadot app first.", "NoAccount");
        if (!gameId) { // a retry after the first week failed doesn't make a second game
          const before = await chain.gamesOf(me);
          const p = await chain.prepare({ fn: "createGame", title: f.title, place: f.place, capacity: f.capacity, teams: f.teams, fee: f.fee, personOnly: f.personOnly });
          await chain.send(p, status);
          const after = await chain.gamesOf(me);
          gameId = after.find((id) => !before.includes(id)) ?? after.at(-1) ?? 0;
          if (!gameId) throw new ChainError("The game was made, but Paseo didn't show it yet. Reload in a moment.", "unknown", false);
          await this.ctx.follow(gameId);
        }
        status("Now the first week…");
        const q = await chain.prepare({ fn: "openSession", gameId, closesAt: f.closesAt, cutoff: f.cutoff, startsAt: f.startsAt });
        await chain.send(q, status);
      },
    });
    if (ok && gameId) {
      await this.ctx.follow(gameId);
      this.ctx.go(`#g=${gameId}`);
    }
  }
}
