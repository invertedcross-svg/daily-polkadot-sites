// Make a quiz night (the host): name, rounds, questions per round, entry per head, the prize
// split and a finish-by time. One approval; then the night's console with its join number.
// The quiz's key for sealed sheets is this person's own (host.ts sealSeed), so the host's phone
// opens every sheet and nobody else's can.

import { h, replace, toast } from "../ui/dom.ts";
import { photo } from "../ui/photo.ts";
import { openSheet } from "../ui/sheet.ts";
import { glide } from "../ui/motion.ts";
import type { Ctx } from "../app.ts";
import { parseDollars, formatCash, exactCash } from "../domain/money.ts";
import { nameBytes } from "../domain/names.ts";
import { keyPair, toHex } from "../domain/seal.ts";
import { splitWords } from "./night.ts";

const SPLITS: { id: string; bps: [number, number, number]; label: string }[] = [
  { id: "all", bps: [10000, 0, 0], label: "All to 1st" },
  { id: "7030", bps: [7000, 3000, 0], label: "70 / 30" },
  { id: "503020", bps: [5000, 3000, 2000], label: "50 / 30 / 20" },
];

export class CreateScreen {
  private rounds = 6;
  private questions = 10;
  private split = SPLITS[1];

  constructor(private main: HTMLElement, private ctx: Ctx) {}

  async start() { this.render(); }
  destroy() {}

  private render() {
    const name = h("input#quiz-name", { type: "text", maxLength: 32, autocomplete: "off", placeholder: "The Wheatsheaf, Tuesday", required: true });
    const entry = h("input#entry", { type: "text", inputMode: "decimal", value: "2", autocomplete: "off", "aria-describedby": "entry-help" });
    const hours = h("select#finish", {},
      [4, 6, 12, 24].map((n) => h("option", { value: String(n), selected: n === 6 }, `${n} hours from now`)));
    const stepper = (id: string, label: string, get: () => number, set: (n: number) => void, min: number, max: number) => {
      const out = h("output.stepper-num", { "aria-live": "polite" }, String(get()));
      const bump = (d: number) => { set(Math.min(max, Math.max(min, get() + d))); out.textContent = String(get()); };
      return h("div.field", h("span", { id }, label),
        h("div.stepper", { role: "group", "aria-labelledby": id },
          h("button.step", { type: "button", "aria-label": `Fewer: ${label.toLowerCase()}`, onclick: () => bump(-1) }, "−"),
          out,
          h("button.step", { type: "button", "aria-label": `More: ${label.toLowerCase()}`, onclick: () => bump(1) }, "+"),
        ),
      );
    };
    const splits = h("div.seg", { role: "radiogroup", "aria-label": "Prize split", "data-glide-key": "split" },
      SPLITS.map((s) => h("button.seg-item", { type: "button", role: "radio", "aria-checked": s === this.split ? "true" : "false", onclick: (e: Event) => {
        this.split = s;
        splits.querySelectorAll(".seg-item").forEach((b) => b.setAttribute("aria-checked", b === e.currentTarget ? "true" : "false"));
        glide(splits);
        sync();
      } }, s.label)));
    // What the night would pay, worked out as the host sets it up: six tables of four, the usual Tuesday.
    const preview = h("p.pot-preview", { "aria-live": "polite" });
    const sync = () => {
      const cents = parseDollars(entry.value);
      if (cents === null || cents === 0n) { preview.textContent = "A free night: no pot, no entry."; return; }
      const pot = cents * 24n;
      const shares = this.split.bps.filter((b) => b > 0).map((b, i) => `${["1st", "2nd", "3rd"][i]} ${formatCash((pot * BigInt(b)) / 10000n)}`);
      preview.textContent = `Six tables of four: a ${formatCash(pot)} pot. ${shares.join(", ")}.`;
    };
    entry.addEventListener("input", sync);
    const form = h("form.create-form.paper-scope", { onsubmit: (e: Event) => { e.preventDefault(); void this.create(name.value, entry.value, Number(hours.value)); } },
      this.ctx.inHost ? null : h("p.form-note", "You make the night in the Polkadot app, where you approve it. Here you can fill it in, or ", h("a.text-link", { href: "#demo=start" }, "try the sample night"), "."),
      h("label.field", { htmlFor: "quiz-name" }, h("span", "Name of the night"), name),
      h("div.field-row", stepper("rounds-l", "Rounds", () => this.rounds, (n) => { this.rounds = n; }, 1, 10), stepper("qs-l", "Questions a round", () => this.questions, (n) => { this.questions = n; }, 1, 16)),
      h("label.field", { htmlFor: "entry" }, h("span", "Entry per player, in dollars"), entry, h("small#entry-help", "Paid in CASH from the Polkadot app. 0 makes the night free.")),
      h("div.field", h("span", "Prize split"), splits, preview),
      h("label.field", { htmlFor: "finish" }, h("span", "Finish by"), hours, h("small", "If the night isn't finished by then, anyone can cancel it and every team takes its entry back.")),
      this.ctx.inHost
        ? h("div.dock", h("button.btn.primary.wide", { type: "submit" }, "Make the night"))
        : null,
    );
    replace(this.main,
      h("header.night-head.night-scope.compact", photo("table-round", { decorative: true, eager: true, sizes: "100vw", className: "night-photo" }),
        h("div.night-head-copy", h("h1.night-name", "Host a quiz night"), h("p.night-meta", h("span", "You'll read the questions. Pens Down does the sheets, the marking and the pot.")))),
      h("section.console.create", form),
    );
    requestAnimationFrame(() => glide(splits));
    sync();
  }

  private async create(rawName: string, rawEntry: string, hours: number) {
    const name = rawName.trim();
    if (!name) { toast("Give the night a name first.", "err"); document.getElementById("quiz-name")?.focus(); return; }
    if (nameBytes(name) > 32) { toast("That name is too long to keep. Try a shorter one.", "err"); return; }
    const entry = parseDollars(rawEntry);
    if (entry === null || entry > 100_000_000n) { toast("Entry has to be an amount from $0 to $100.", "err"); document.getElementById("entry")?.focus(); return; }
    let chain;
    try { chain = await this.ctx.paseo(); } catch { toast("Paseo can't be reached right now. Check your connection and try again.", "err"); return; }
    const { sealSeed } = await import("../chain/host.ts");
    const seed = await sealSeed(this.ctx.store, (n) => crypto.getRandomValues(new Uint8Array(n)));
    const hostKey = toHex(keyPair(seed).public);
    const finishBy = chain.now() + hours * 3600;
    let id: number | undefined;
    const ok = await openSheet({
      title: `Make ${name}`,
      lede: "One approval in the Polkadot app. The rounds, the entry and the split are fixed from now on, so every team knows the rules before it pays.",
      rows: [
        { label: "Rounds", value: `${this.rounds} of ${this.questions} questions` },
        { label: "Entry", value: entry === 0n ? "Free" : `${formatCash(entry)} a player (${exactCash(entry)})`, strong: true },
        { label: "Prize split", value: splitWords(this.split.bps) },
        { label: "Sheets sealed to", value: "This phone's key. Mark the night on this phone." },
      ],
      confirm: "Make the night",
      run: async (status) => {
        const p = await chain.prepare({ fn: "create", name, entryPerHead: entry, rounds: this.rounds, questions: this.questions, splitBps: this.split.bps, hostKey, finishBy });
        const r = await chain.send(p, status);
        id = r.id;
      },
    });
    if (ok && id) this.ctx.go(`#quiz=${id}`);
    else if (ok) { toast("The night is made. Find it under Your quizzes.", "ok"); this.ctx.go("#mine"); }
  }
}
