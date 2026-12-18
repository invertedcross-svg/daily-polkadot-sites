// Open your own chair: the barber's rules, set once. Name and place, the week's hours in the
// chair's time zone, how long a time is, the deposit, the price of a cut and how late a client may
// cancel for free. The deposit and the cut are paid to the account the barber opens it with.

import { h, replace, toast } from "../ui/dom.ts";
import { openSheet } from "../ui/sheet.ts";
import { DAY_NAMES, SLOT_LENGTHS, encodeWeek, hoursText, minuteLabel, validZone, type Week } from "../domain/schedule.ts";
import { dollars, parseDollars, UNIT } from "../domain/money.ts";
import { ChainError, ERROR_WORDS, NOT_SIGNED_IN, type Backend, type Hex } from "../chain/types.ts";
import { rememberChair, type Ctx } from "../app.ts";

const ZONES = [
  "America/Los_Angeles", "America/Denver", "America/Chicago", "America/New_York", "America/Toronto", "America/Mexico_City", "America/Sao_Paulo",
  "Europe/London", "Europe/Lisbon", "Europe/Paris", "Europe/Berlin", "Europe/Malta", "Europe/Athens", "Africa/Lagos", "Africa/Nairobi",
  "Asia/Dubai", "Asia/Kolkata", "Asia/Manila", "Asia/Tokyo", "Australia/Sydney", "UTC",
];
const CUTOFFS = [2, 4, 12, 24, 48];
const STEP = 30; // the hour pickers move in half hours

export class OpenScreen {
  private b: Backend | null = null;
  private stop = false;
  constructor(private main: HTMLElement, private ctx: Ctx) {}
  destroy() { this.stop = true; }

  async start() {
    const here = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const zones = [...new Set([here, ...ZONES])].filter(validZone);
    const name = h("input#o-name", { maxLength: 40, required: true, placeholder: "Andre's Chair", autocomplete: "off" });
    const place = h("input#o-place", { maxLength: 60, placeholder: "Fruitvale, Oakland", autocomplete: "off" });
    const zone = h("select#o-zone", zones.map((z) => h("option", { value: z, selected: z === here }, z.replace(/_/g, " "))));
    const slot = h("select#o-slot", SLOT_LENGTHS.map((m) => h("option", { value: m, selected: m === 30 }, `${m} minutes`)));
    const price = h("input#o-price", { inputMode: "decimal", value: "40", autocomplete: "off" });
    const deposit = h("input#o-deposit", { inputMode: "decimal", value: "10", autocomplete: "off" });
    const cutoff = h("select#o-cutoff", CUTOFFS.map((n) => h("option", { value: n, selected: n === 24 }, `${n} hours before`)));
    const people = h("input#o-people", { type: "checkbox" });
    const days = DAY_NAMES.map((d, i) => {
      const on = h("input", { type: "checkbox", checked: i >= 1 && i <= 5, "aria-label": `Open on ${d}` });
      const from = timeSelect(i === 5 ? 540 : 600, `${d} opens`);
      const to = timeSelect(i === 5 ? 1020 : 1140, `${d} closes`);
      const row = h("div.hours-row", h("label.check", on, h("span", d)), from, h("span.to", "to"), to);
      const sync = () => { from.disabled = to.disabled = !on.checked; row.classList.toggle("off", !on.checked); };
      on.addEventListener("change", sync);
      sync();
      return { on, from, to, row };
    });
    const summary = h("p.hint");
    const err = h("p.hint.bad", { role: "alert" });
    const go = h("button.btn.primary.big", { type: "submit", "data-focus": "open-submit" }, "Open my chair");

    const read = () => {
      const week: Week = days.map((d) => (d.on.checked ? [Number(d.from.value), Number(d.to.value)] : [0, 0]) as [number, number]);
      const dep = parseDollars(deposit.value);
      const pr = price.value.trim() === "" || price.value.trim() === "0" ? 0n : parseDollars(price.value);
      let problem = "";
      if (!name.value.trim()) problem = "Give the chair a name your clients will know.";
      else if (week.every(([a, b]) => b <= a)) problem = "Open the chair at least one day.";
      else if (week.some(([a, b]) => b > a && b - a < Number(slot.value))) problem = "Each open day needs room for at least one time.";
      else if (dep === null || dep > 500n * UNIT) problem = "The deposit has to be between $0.01 and $500.";
      else if (pr === null || pr > 10_000n * UNIT) problem = "Write the price of a cut in dollars, like 40.";
      return { week, dep, pr, problem };
    };
    const update = () => {
      const r = read();
      err.textContent = r.problem;
      summary.textContent = r.problem ? "" : `${hoursText(r.week)}. Clients hold ${dollars(r.dep!)} and can cancel for free until ${cutoff.value} hours before.`;
    };

    const form = h("form.open-form", { novalidate: true, onsubmit: (e: Event) => { e.preventDefault(); void this.submit(read, { name, place, zone, slot, cutoff, people }); } },
      h("div.field", h("label", { for: "o-name" }, "Chair name", h("span.count", "40 characters")), name),
      h("div.field", h("label", { for: "o-place" }, "Where it is", h("span.count", "optional")), place),
      h("fieldset.field.hours-set",
        h("legend", "Hours"),
        days.map((d) => d.row),
        h("div.field", h("label", { for: "o-zone" }, "Time zone"), zone),
      ),
      h("div.two",
        h("div.field", h("label", { for: "o-slot" }, "Each time is"), slot),
        h("div.field", h("label", { for: "o-cutoff" }, "Free to cancel until"), cutoff),
      ),
      h("div.two",
        h("div.field", h("label", { for: "o-price" }, "A cut costs"), h("div.money-input", h("span", "$"), price)),
        h("div.field", h("label", { for: "o-deposit" }, "Deposit to book"), h("div.money-input", h("span", "$"), deposit)),
      ),
      h("p.hint", "The deposit comes back when the client checks in. You get it when they don't come or cancel late. Most barbers ask $5 to $20."),
      h("label.check", people, h("span", "Only take bookings from people the Polkadot app has verified, so nobody holds several times with several accounts.")),
      summary,
      err,
      h("div.cta", go, h("a.btn.quiet", { href: "#" }, "Not now")),
      this.ctx.inHost ? null : h("p.note", "Opening a chair happens in the Polkadot app, where your account signs. You can fill this in to see how it works."),
    );
    form.addEventListener("input", update);
    form.addEventListener("change", update);
    update();
    if (!this.ctx.inHost) go.disabled = true;

    replace(this.main,
      h("section.page.open",
        h("header.open-head",
          h("p.eyebrow", "Open your chair"),
          h("h1", "Set your chair's rules once"),
          h("p.lede", "Clients book from your link in the Polkadot app. The chair holds their deposits and keeps the waitlist, so you don't have to."),
        ),
        form,
      ),
    );
    if (this.ctx.inHost) void this.ctx.paseo().then((p) => { this.b = p; }).catch(() => undefined);
  }

  private async submit(read: () => { week: Week; dep: bigint | null; pr: bigint | null; problem: string }, f: Record<string, HTMLInputElement | HTMLSelectElement>) {
    const r = read();
    if (r.problem) { toast(r.problem, "err"); return; }
    if (!this.ctx.inHost) return;
    const b = this.b ?? (await this.ctx.paseo().catch(() => null));
    if (!b) { toast("Paseo didn't answer. Try again in a moment.", "err"); return; }
    this.b = b;
    const account = b.account();
    const me = b.me();
    if (!account || !me) {
      await openSheet({ title: "Waiting for your account", lede: NOT_SIGNED_IN, confirm: "Ask the app again", run: async () => { await this.ctx.session?.retry(); } });
      return;
    }
    const name = f.name.value.trim();
    const terms = {
      week: encodeWeek(r.week), deposit: r.dep!, price: r.pr!, slotMins: Number(f.slot.value), cutoffMins: Number(f.cutoff.value) * 60,
      peopleOnly: (f.people as HTMLInputElement).checked, paused: false,
    };
    const ok = await openSheet({
      title: `Open ${name}`,
      rows: [
        { label: "Hours", value: `${hoursText(r.week)} (${f.zone.value.replace(/_/g, " ")})` },
        { label: "Each time", value: `${f.slot.value} minutes` },
        { label: "Deposit", value: `${dollars(r.dep!)}, back when they check in` },
        { label: "Free to cancel", value: `until ${f.cutoff.value} hours before` },
        { label: "Paid to", value: "this account, the one you're signed in with" },
      ],
      note: "You can pause bookings or change the deposit and hours later. The slot length stays.",
      confirm: "Open my chair",
      run: async (status) => {
        const p = await b.prepare({ fn: "openChair", account: account as Hex, name, place: f.place.value.trim(), timeZone: f.zone.value, terms });
        await b.send(p, status);
      },
    });
    if (!ok || this.stop) return;
    // Find the chair just opened: the newest one this account owns with this name.
    try {
      const n = await b.chairCount();
      for (let id = n - 1; id >= Math.max(0, n - 20); id--) {
        const c = await b.chair(id);
        if (c.barber === me && c.name === name) {
          await rememberChair(this.ctx, id);
          toast("Your chair is open. Share its link with your clients.", "ok");
          this.ctx.go(`#c=${id}`);
          return;
        }
      }
    } catch (e) {
      toast(e instanceof ChainError ? ERROR_WORDS[e.code] ?? e.message : "Your chair opened, but the page couldn't find it yet. Reload in a minute.", "err", 8000);
    }
  }
}

function timeSelect(selected: number, label: string) {
  const opts = [];
  for (let m = 6 * 60; m <= 23 * 60; m += STEP) opts.push(h("option", { value: m, selected: m === selected }, minuteLabel(m)));
  return h("select.time", { "aria-label": label }, opts);
}
