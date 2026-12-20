// Write a bakery (#new). The menu is written like the price card on a bakery's counter: a name, a
// price, and how many spares to sell each week. The schedule is one sentence with choices in it:
// "Pickup on Saturday from 9 am for 2 hours. Orders close Thursday at 8 pm."

import { h, replace, toast } from "../ui/dom.ts";
import { reveal } from "../ui/motion.ts";
import { parseDollars, formatCash } from "../domain/money.ts";
import { nameBytes } from "../domain/names.ts";
import { WEEK } from "../domain/club.ts";
import { write } from "./write.ts";
import type { Ctx, Screen, Where } from "../app.ts";

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const HOURS = Array.from({ length: 24 }, (_, i) => i);
const hourWords = (n: number) => (n === 0 ? "midnight" : n === 12 ? "noon" : `${n % 12 || 12} ${n < 12 ? "am" : "pm"}`);

interface Row { name: string; price: string; spares: string }

/** The schedule in the contract's terms, from the sentence's choices, in the baker's own clock. */
export function schedule(o: { day: number; hour: number; hours: number; cutDay: number; cutHour: number }, now: number, offsetMin: number) {
  const before = (((o.day - o.cutDay + 7) % 7) * 24 + (o.hour - o.cutHour)) * 3600;
  const cutoffBefore = before <= 0 ? before + WEEK : before;
  // The next pickup on that day and hour (local), far enough ahead that its orders are still open.
  const local = new Date((now + offsetMin * 60) * 1000);
  const base = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate(), o.hour) / 1000 - offsetMin * 60;
  let first = base + ((o.day - local.getUTCDay() + 7) % 7) * 86_400;
  while (first <= now + cutoffBefore + 600) first += WEEK;
  return { firstPickup: first, cutoffBefore, pickupLength: o.hours * 3600 };
}

export class NewScreen implements Screen {
  private name = "";
  private rows: Row[] = [{ name: "Country loaf", price: "12", spares: "4" }, { name: "", price: "", spares: "0" }];
  private s = { day: 6, hour: 9, hours: 2, cutDay: 4, cutHour: 20 };

  constructor(private main: HTMLElement, private ctx: Ctx, private live: () => Promise<Where>) {}

  async start() { this.draw(); }
  destroy() {}

  private problems(): string[] {
    const out: string[] = [];
    if (!this.name.trim()) out.push("Give the bakery a name.");
    else if (nameBytes(this.name) > 32) out.push("The bakery's name is too long.");
    const filled = this.rows.filter((r) => r.name.trim() || r.price.trim());
    if (!filled.length) out.push("Add at least one thing to the menu.");
    for (const r of filled) {
      const p = parseDollars(r.price);
      if (!r.name.trim()) out.push("Every price needs a name.");
      else if (nameBytes(r.name) > 32) out.push(`"${r.name}" is too long.`);
      if (p === null || p <= 0n) out.push(`Give ${r.name.trim() || "each item"} a price in dollars.`);
      const n = Number(r.spares || "0");
      if (!Number.isInteger(n) || n < 0 || n > 999) out.push("Spares are a whole number from 0 to 999.");
    }
    const before = schedule(this.s, 0, 0).cutoffBefore;
    if (before > 6 * 86_400) out.push("Orders can close at most six days before pickup.");
    return [...new Set(out)];
  }

  private draw() {
    const field = (label: string, input: HTMLInputElement) => h("label.field", h("span", label), input);
    const sel = (label: string, opts: { v: number; t: string }[], cur: number, set: (v: number) => void) =>
      h("select.inline", { "aria-label": label, onchange: (e: Event) => { set(Number((e.currentTarget as HTMLSelectElement).value)); this.drawSum(); } },
        opts.map((o) => h("option", { value: String(o.v), selected: o.v === cur }, o.t)));
    const nameIn = h("input", { value: this.name, autocomplete: "off", maxlength: "32", oninput: (e: Event) => { this.name = (e.currentTarget as HTMLInputElement).value; this.drawSum(); } });
    const menu = h("ol.price-edit", this.rows.map((r, i) => h("li.price-row",
      h("input.p-name", { value: r.name, placeholder: i === 0 ? "Country loaf" : "Another loaf", "aria-label": `Item ${i + 1}, name`, maxlength: "32", oninput: (e: Event) => { r.name = (e.currentTarget as HTMLInputElement).value; this.drawSum(); } }),
      h("label.p-field", h("span", "Price $"), h("input.p-price.num", { value: r.price, inputmode: "decimal", placeholder: "12", "aria-label": `Item ${i + 1}, price in dollars`, oninput: (e: Event) => { r.price = (e.currentTarget as HTMLInputElement).value; this.drawSum(); } })),
      h("label.p-field", h("span", "Spares a week"), h("input.p-spares.num", { value: r.spares, inputmode: "numeric", "aria-label": `Item ${i + 1}, spares each week`, oninput: (e: Event) => { r.spares = (e.currentTarget as HTMLInputElement).value; this.drawSum(); } })),
    )));
    replace(this.main,
      h("section.page.new",
        h("header.b-head", { "data-enter": "1" }, h("h1.b-name", "Set up your bakery"), h("p.b-meta", "Write the card your regulars will see. Their usuals buy from it at the cutoff.")),
        h("div.new-grid",
          h("figure.price-preview", { "data-enter": "2", "aria-label": "Your price card, as regulars will see it" }, h("div#preview")),
          h("div.new-fields",
          h("section.rows-block", { "aria-labelledby": "name-h" }, h("h2#name-h", "Name"), field("The bakery's name", nameIn)),
          h("section.rows-block", { "aria-labelledby": "menu-h" },
            h("h2#menu-h", "What you bake"),
            menu,
            this.rows.length < 6 ? h("button.btn.quiet.small", { type: "button", onclick: () => { this.rows.push({ name: "", price: "", spares: "0" }); this.draw(); } }, "Add a line") : null,
            h("p.rows-note", "Spares are sold to anyone each week on top of the usuals, paid when they're bought."),
          ),
          h("section.rows-block.sentence", { "data-reveal": "", "aria-labelledby": "when-h" },
            h("h2#when-h", "When"),
            h("p.sentence-line", "Pickup on ", sel("Pickup day", DAYS.map((t, v) => ({ v, t })), this.s.day, (v) => { this.s.day = v; }),
              " from ", sel("Pickup starts", HOURS.map((v) => ({ v, t: hourWords(v) })), this.s.hour, (v) => { this.s.hour = v; }),
              " for ", sel("Pickup lasts", [1, 2, 3, 4].map((v) => ({ v, t: v === 1 ? "an hour" : `${v} hours` })), this.s.hours, (v) => { this.s.hours = v; }), "."),
            h("p.sentence-line", "Orders close ", sel("Orders close on", DAYS.map((t, v) => ({ v, t })), this.s.cutDay, (v) => { this.s.cutDay = v; }),
              " at ", sel("Orders close at", HOURS.map((v) => ({ v, t: hourWords(v) })), this.s.cutHour, (v) => { this.s.cutHour = v; }), "."),
          ),
          ),
        ),
        h("div.action-bar", h("p.action-sum", { id: "new-sum" }), h("button.btn.primary", { type: "button", id: "new-go", onclick: () => void this.go() }, "Open my bakery")),
      ),
    );
    this.drawSum();
    reveal(this.main);
  }

  private drawSum() {
    const sum = this.main.querySelector<HTMLElement>("#new-sum");
    const go = this.main.querySelector<HTMLButtonElement>("#new-go");
    const pv = this.main.querySelector<HTMLElement>("#preview");
    if (pv) {
      const items = this.rows.filter((r) => r.name.trim() || r.price.trim());
      const price = (r: Row) => { const p = parseDollars(r.price); return p !== null && p > 0n ? formatCash(p) : "$"; };
      pv.replaceChildren(
        h("p.pv-name", this.name.trim() || "Your bakery"),
        h("p.pv-when", `Pickup ${DAYS[this.s.day]}s from ${hourWords(this.s.hour)} · orders close ${DAYS[this.s.cutDay]} ${hourWords(this.s.cutHour)}`),
        h("ul.pv-items", items.length ? items.map((r) => h("li", h("span", r.name.trim() || "…"), h("span.pv-dots", { "aria-hidden": "true" }), h("span.num", price(r)))) : h("li", h("span", "Your first loaf"), h("span.pv-dots", { "aria-hidden": "true" }), h("span", "$"))),
        h("div.pv-holes", { "aria-hidden": "true" }, Array.from({ length: 8 }, () => h("span"))),
      );
    }
    if (!sum || !go) return;
    const p = this.problems();
    sum.textContent = p.length ? p[0] : `${this.rows.filter((r) => r.name.trim()).length} on the menu, pickup ${DAYS[this.s.day]}s`;
    go.disabled = p.length > 0;
  }

  private async go() {
    if (this.problems().length) return;
    let where: Where;
    try { where = await this.live(); } catch { toast("Paseo didn't answer. Try again in a moment.", "err"); return; }
    const now = where.backend.now();
    const sc = schedule(this.s, now, where.clock.offsetMin);
    const items = this.rows.filter((r) => r.name.trim()).map((r) => ({ name: r.name.trim(), price: parseDollars(r.price)!, spares: Number(r.spares || "0") }));
    let id: number | undefined;
    const ok = await write(where, {
      title: `Open ${this.name.trim()}`,
      lede: `Your bakery goes on Paseo with this menu. Regulars start usuals from your link; you run them each week after the cutoff.`,
      rows: items.map((it) => ({ label: it.name, value: `${formatCash(it.price)}, ${it.spares} spares` })),
      confirm: "Open my bakery",
      call: () => ({ fn: "openBakery", name: this.name.trim(), items, ...sc }),
      done: "Your bakery is open.",
    });
    if (!ok) return;
    try {
      const me = where.backend.me();
      const mine = me ? await where.backend.bakeriesOf(me, 6) : [];
      id = mine.find((b) => b.name === this.name.trim())?.id;
    } catch { /* fall back to Mine */ }
    if (id) this.ctx.go(`#bake=${id}`);
    else { toast("Opened. Find it under My usuals.", "ok"); this.ctx.go("#mine"); }
  }
}
