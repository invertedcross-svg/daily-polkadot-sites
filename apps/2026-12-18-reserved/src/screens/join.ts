// Add your restaurant: what guests see (name, area, hours), the tables you have, and a few rules.
// It opens with the account you're signed in with, which owns it, can see its bookings and gets
// any deposits kept. Deposits are off unless you turn them on.

import { photo } from "../ui/photo.ts";
import { h, s, replace, toast } from "../ui/dom.ts";
import { openSheet } from "../ui/sheet.ts";
import { DAY_NAMES, encodeWeek, hoursText, minuteLabel, validZone, type Week } from "../domain/schedule.ts";
import { dollars, parseDollars, UNIT } from "../domain/money.ts";
import { emptyRules, type Rules } from "../domain/booking.ts";
import { ChainError, ERROR_WORDS, NOT_SIGNED_IN, type Backend, type Hex } from "../chain/types.ts";
import { rememberChat, type Ctx } from "../app.ts";
import { reveal } from "../ui/motion.ts";

const ZONES = [
  "America/Los_Angeles", "America/Denver", "America/Chicago", "America/New_York", "America/Toronto", "America/Mexico_City", "America/Bogota", "America/Sao_Paulo",
  "Europe/London", "Europe/Lisbon", "Europe/Madrid", "Europe/Paris", "Europe/Berlin", "Europe/Malta", "Europe/Athens", "Africa/Lagos", "Africa/Nairobi",
  "Asia/Dubai", "Asia/Kolkata", "Asia/Singapore", "Asia/Manila", "Asia/Tokyo", "Australia/Sydney",
];
const SIZES = [2, 4, 6, 8];
const MAX_TABLES = 40;

export class JoinScreen {
  private b: Backend | null = null;
  private stop = false;
  private counts = new Map<number, number>([[2, 6], [4, 4], [6, 2], [8, 0]]);
  constructor(private main: HTMLElement, private ctx: Ctx) {}
  destroy() { this.stop = true; }

  private tables() { return SIZES.flatMap((s) => Array<number>(this.counts.get(s) ?? 0).fill(s)); }

  async start() {
    const here = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const zones = [...new Set([here, ...ZONES])].filter(validZone);
    const name = h("input#j-name", { maxLength: 48, required: true, placeholder: "Cevichería Marisol", autocomplete: "organization" });
    const place = h("input#j-place", { maxLength: 80, placeholder: "Little Havana, Miami", autocomplete: "off" });
    const zone = h("select#j-zone", zones.map((z) => h("option", { value: z, selected: z === here }, zoneLabel(z))));
    const zoneNow = h("span.zone-now", "Read from this phone");
    zone.addEventListener("change", () => { zoneNow.textContent = zone.value === here ? "Read from this phone" : "Set by you"; });

    // Hours: one range for the week and a strip of seven days to switch on and off. Days that
    // differ are set one by one under "Different hours on some days".
    const openAll = timeSelect(1020, "Opens");
    const closeAll = timeSelect(1380, "Closes");
    const days = DAY_NAMES.map((d, i) => {
      const on = h("input", { type: "checkbox", checked: i >= 1, "aria-label": `Open on ${d}` });
      const pill = h("label.day-toggle", on, h("span", { "aria-hidden": "true" }, d.slice(0, 2)));
      const from = timeSelect(1020, `${d} opens`);
      const to = timeSelect(1380, `${d} closes`);
      const row = h("div.hours-row", h("span.hours-day", d), from, h("span.to", "to"), to);
      const sync = () => { from.disabled = to.disabled = !on.checked; row.classList.toggle("off", !on.checked); };
      on.addEventListener("change", sync);
      sync();
      return { on, pill, from, to, row };
    });
    const shareRange = () => { for (const d of days) { d.from.value = openAll.value; d.to.value = closeAll.value; } };
    openAll.addEventListener("change", shareRange);
    closeAll.addEventListener("change", shareRange);

    const keep = select("j-keep", [[90, "1½ hours"], [120, "2 hours"], [150, "2½ hours"], [180, "3 hours"]], 120);
    const slot = select("j-slot", [[15, "Every 15 minutes"], [30, "Every 30 minutes"]], 15);
    const cutoff = select("j-cut", [[60, "1 hour before"], [120, "2 hours before"], [180, "3 hours before"], [360, "6 hours before"], [1440, "A day before"]], 180);
    const maxParty = select("j-max", Array.from({ length: 20 }, (_, i): [number, string] => [i + 1, i === 0 ? "1 person" : `${i + 1} people`]), 8);
    const depOn = h("input#j-dep", { type: "checkbox" });
    const depFrom = select("j-dep-from", [[2, "2 or more"], [4, "4 or more"], [6, "6 or more"], [8, "8 or more"]], 6);
    const depPer = h("input#j-dep-per", { inputMode: "decimal", value: "10", autocomplete: "off" });
    const depBox = h("div.two.dep-box", h("div.field", h("label", { for: "j-dep-from" }, "For parties of"), depFrom), h("div.field", h("label", { for: "j-dep-per" }, "Per guest"), h("div.money-input", h("span", "$"), depPer)));
    const floor = h("div.floor");
    const steppers = h("div.steppers");
    const summary = h("p.summary");
    const errs = { room: h("p.field-err", { role: "alert" }), hours: h("p.field-err", { role: "alert" }), tables: h("p.field-err", { role: "alert" }), rules: h("p.field-err", { role: "alert" }) };
    const outside = h("p.field-err.soft", { role: "status" });
    const go = h("button.btn.primary.big", { type: "submit", "data-focus": "join-submit" }, "Add my restaurant");

    let tried = false;
    const read = () => {
      const week: Week = days.map((d) => (d.on.checked ? [Number(d.from.value), Number(d.to.value)] : [0, 0]) as [number, number]);
      const per = depOn.checked ? parseDollars(depPer.value) : 0n;
      const tables = this.tables();
      let problem = "";
      let where: keyof typeof errs = "room";
      if (!name.value.trim()) problem = "Add the restaurant's name, the way guests know it.";
      else if (week.every(([a, b]) => b <= a)) { problem = "Open at least one day."; where = "hours"; }
      else if (week.some(([a, b]) => b > a && b - a < 60)) { problem = "Each open day needs at least an hour between opening and closing."; where = "hours"; }
      else if (!tables.length) { problem = "Add at least one table."; where = "tables"; }
      else if (tables.length > MAX_TABLES) { problem = `Up to ${MAX_TABLES} tables for now.`; where = "tables"; }
      else if (depOn.checked && (per === null || per <= 0n || per > 100n * UNIT)) { problem = "Set the deposit between $1 and $100 a guest, or turn it off."; where = "rules"; }
      return { week, per: per ?? 0n, tables, problem, where };
    };
    let before = new Map(this.counts);
    const drawTables = () => {
      replace(steppers, SIZES.map((s) => {
        const n = this.counts.get(s) ?? 0;
        const set = (v: number) => { this.counts.set(s, Math.max(0, Math.min(MAX_TABLES, v))); drawTables(); update(); };
        return h("div.stepper",
          h("span.stepper-label", h("b.num", `${n}`), ` for ${s}`),
          h("button.icon-btn", { type: "button", "aria-label": `One less table for ${s}`, disabled: n === 0, onclick: () => set(n - 1) }, "−"),
          h("output.sr-only", { "aria-live": "polite" }, `${n} tables for ${s}`),
          h("button.icon-btn", { type: "button", "aria-label": `One more table for ${s}`, onclick: () => set(n + 1) }, "+"));
      }));
      replace(floor, this.tables().length ? floorPlan(this.tables(), before) : h("p.hint", "No tables yet. Add one with +."));
      before = new Map(this.counts);
    };
    const update = () => {
      const r = read();
      depBox.hidden = !depOn.checked;
      for (const [k, el] of Object.entries(errs)) el.textContent = tried && r.problem && r.where === k ? r.problem : "";
      const seats = r.tables.reduce((a, b) => a + b, 0);
      summary.textContent = r.problem ? "" : `${hoursText(r.week)}. ${r.tables.length} tables, ${seats} seats. Free to cancel until ${cutoff.selectedOptions[0].text.toLowerCase()}${depOn.checked ? `; a ${dollars(r.per)} a guest deposit for ${depFrom.value} or more` : ""}.`;
      if (!r.problem) outside.textContent = outside.textContent && tried ? outside.textContent : "";
    };

    const chapter = (n: number, title: string, lede: string | null, ...body: (Node | null)[]) =>
      h("section.chapter", { "aria-labelledby": `ch-${n}`, "data-reveal": "", style: `--i:${n - 1}` },
        h("p.chapter-n", { "aria-hidden": "true" }, String(n).padStart(2, "0")),
        h("div.chapter-body",
          h(`h2#ch-${n}` as "h2", title),
          lede ? h("p.chapter-lede", lede) : null,
          ...body));

    const form = h("form.join-form", { novalidate: true, onsubmit: (e: Event) => {
      e.preventDefault();
      tried = true;
      update();
      const r = read();
      if (r.problem) { errs[r.where].closest(".chapter")?.scrollIntoView({ behavior: "smooth", block: "start" }); return; }
      if (!this.ctx.inHost) { outside.textContent = "That's everything. Adding it happens in the Polkadot app, where your account signs: open Reserved there and fill this in."; return; }
      void this.submit(read, { name, place, zone, keep, slot, cutoff, maxParty, depFrom });
    } },
      chapter(1, "Your room", null,
        h("div.field", h("label", { for: "j-name" }, "Name"), name),
        h("div.field", h("label", { for: "j-place" }, "Area or address", h("span.count", "optional")), place),
        errs.room,
      ),
      chapter(2, "Your hours", "Guests can arrive from opening until an hour before closing.",
        h("fieldset.field.week", h("legend", "Open on"), h("div.day-strip", days.map((d) => d.pill))),
        h("div.range", h("div.field", h("label", "Opens"), openAll), h("span.range-to", { "aria-hidden": "true" }, "–"), h("div.field", h("label", "Closes"), closeAll)),
        h("details.by-day", h("summary", "Different hours on some days"), h("div.hours-set", days.map((d) => d.row))),
        h("div.two",
          h("div.field", h("label", { for: "j-slot" }, "Booking times"), slot),
          h("div.field", h("label", { for: "j-zone" }, "Time zone"), h("div.zone-pick", zoneNow, zone)),
        ),
        errs.hours,
      ),
      chapter(3, "Your tables", "Each party gets the smallest free table that fits, so a couple never takes your six-top.",
        floor,
        steppers,
        h("div.field", h("label", { for: "j-keep" }, "Each booking keeps a table for"), keep),
        errs.tables,
      ),
      chapter(4, "House rules", null,
        h("div.two",
          h("div.field", h("label", { for: "j-cut" }, "Free to cancel until"), cutoff),
          h("div.field", h("label", { for: "j-max" }, "Largest party online"), maxParty),
        ),
        h("label.check", depOn, h("span", "Ask big groups for a deposit. It comes back when they arrive, and you keep it if they don't show up or cancel late.")),
        depBox,
        errs.rules,
      ),
      h("div.join-end",
        summary,
        h("div.cta", go, h("a.btn.quiet", { href: "#" }, "Not now")),
        outside,
      ),
    );
    form.addEventListener("input", update);
    form.addEventListener("change", update);
    drawTables();
    update();

    replace(this.main,
      h("section.page.join.night-scope",
        h("header.join-head",
          photo("kitchen-pass", { eager: true, decorative: true, sizes: "100vw", className: "join-photo" }),
          h("p.eyebrow", "For restaurants"),
          h("h1", "Take bookings ", h("em", "tonight.")),
          h("p.lede", "Four short parts. You get a booking link to share, one book for every table, and a chat that tells you as guests come in. No monthly fee, no fee per guest."),
        ),
        h("div.join-rail", { "aria-hidden": "true" }, h("span")),
        form,
      ),
    );
    document.body.classList.add("night"); // the owner's side is the room after nine
    reveal(this.main);
    if (this.ctx.inHost) void this.ctx.paseo().then((p) => { this.b = p; }).catch(() => undefined);
  }

  private async submit(read: () => { week: Week; per: bigint; tables: number[]; problem: string }, f: Record<string, HTMLInputElement | HTMLSelectElement>) {
    const r = read();
    if (r.problem) { toast(r.problem, "err"); return; }
    if (!this.ctx.inHost) return;
    const b = this.b ?? (await this.ctx.paseo().catch(() => null));
    if (!b) { toast("Paseo didn't answer. Try again in a moment.", "err"); return; }
    this.b = b;
    const me = b.me();
    if (!me) {
      await openSheet({ title: "Waiting for your account", lede: NOT_SIGNED_IN, confirm: "Ask the app again", run: async () => { await this.ctx.session?.retry(); } });
      return;
    }
    const name = f.name.value.trim();
    const depFrom = r.per > 0n ? Number(f.depFrom.value) : 0;
    const rules: Rules = { ...emptyRules(), slotMins: Number(f.slot.value), tableMins: Number(f.keep.value), cutoffMins: Number(f.cutoff.value), maxParty: Number(f.maxParty.value), depositFrom: depFrom, depositPerGuest: depFrom ? r.per : 0n };
    const ok = await openSheet({
      title: `Add ${name}`,
      rows: [
        { label: "Hours", value: `${hoursText(r.week)} (${f.zone.value.replace(/_/g, " ")})` },
        { label: "Tables", value: `${r.tables.length}, ${r.tables.reduce((a, x) => a + x, 0)} seats` },
        { label: "Free to cancel", value: (f.cutoff as HTMLSelectElement).selectedOptions[0]?.text.toLowerCase() ?? "" },
        { label: "Deposit", value: depFrom ? `${dollars(r.per)} a guest for ${depFrom} or more` : "None" },
        { label: "Owned by", value: "the account you're signed in with" },
      ],
      note: "You can change the rules, add tables or pause bookings later. Booking times stay as you set them here.",
      confirm: "Add my restaurant",
      run: async (status) => {
        const { sealSeed } = await import("../chain/host.ts");
        const { keyPair, toHex } = await import("../domain/seal.ts");
        const keys = keyPair(await sealSeed(this.ctx.store, (n) => crypto.getRandomValues(new Uint8Array(n))));
        const p = await b.prepare({ fn: "openRestaurant", name, place: f.place.value.trim(), timeZone: f.zone.value, week: encodeWeek(r.week), rules, tables: r.tables, sealKey: toHex(keys.public) as Hex });
        await b.send(p, status);
      },
    });
    if (!ok || this.stop) return;
    try {
      const mine = await b.myRestaurants(me);
      const found = mine.filter((x) => x.name === name).sort((a, z) => z.id - a.id)[0];
      if (found) {
        await rememberChat(this.ctx, found.id);
        toast("Your restaurant is in. Share its link to start taking bookings.", "ok", 6000);
        this.ctx.go(`#r=${found.id}`);
        return;
      }
      toast("Your restaurant was added, but the page couldn't find it yet. Open your bookings in a minute.", "info", 8000);
    } catch (e) {
      toast(e instanceof ChainError ? ERROR_WORDS[e.code] ?? e.message : "Your restaurant was added, but the page couldn't find it yet. Reload in a minute.", "err", 8000);
    }
  }
}

function select(id: string, opts: [number, string][], v: number) {
  return h(`select#${id}` as "select", opts.map(([n, l]) => h("option", { value: String(n), selected: n === v }, l)));
}

function zoneLabel(z: string) { return z.replace(/_/g, " ").replace("/", ": "); }

/** The tables drawn from above, as the room might be laid: twos and fours round, sixes and eights
 *  long, a dot for each chair. A table just added springs in. */
function floorPlan(tables: number[], before: Map<number, number>): SVGSVGElement {
  const seen = new Map<number, number>();
  const cols = 6, cell = 56, w = cols * cell;
  const rows = Math.max(1, Math.ceil(tables.length / cols));
  const svg = s("svg", { viewBox: `0 0 ${w} ${rows * cell}`, class: "floor-pic", role: "img", "aria-label": `${tables.length} tables: ${tables.join(", ")} seats` });
  tables.forEach((seats, i) => {
    const k = (seen.get(seats) ?? 0) + 1;
    seen.set(seats, k);
    const cx = (i % cols) * cell + cell / 2;
    const cy = Math.floor(i / cols) * cell + cell / 2;
    const g = s("g", { class: `tbl${k > (before.get(seats) ?? 0) ? " new" : ""}`, style: `transform-origin:${cx}px ${cy}px` });
    const chairs: [number, number][] = [];
    if (seats <= 4) {
      const r = seats === 2 ? 9 : 12;
      g.append(s("circle", { cx, cy, r, class: "top" }));
      for (let c = 0; c < seats; c++) { const a = (Math.PI * 2 * c) / seats + (seats === 2 ? 0 : Math.PI / 4); chairs.push([cx + Math.cos(a) * (r + 7), cy + Math.sin(a) * (r + 7)]); }
    } else {
      const len = seats === 6 ? 30 : 38, wd = 14;
      g.append(s("rect", { x: cx - len / 2, y: cy - wd / 2, width: len, height: wd, rx: 4, class: "top" }));
      const per = seats / 2;
      for (let c = 0; c < per; c++) { const x = cx - len / 2 + (len / per) * (c + 0.5); chairs.push([x, cy - wd / 2 - 6], [x, cy + wd / 2 + 6]); }
    }
    for (const [x, y] of chairs) g.append(s("circle", { cx: x, cy: y, r: 2.6, class: "chair" }));
    svg.append(g);
  });
  return svg;
}

function timeSelect(selected: number, label: string) {
  const opts = [];
  for (let m = 6 * 60; m <= 24 * 60; m += 30) opts.push(h("option", { value: String(m), selected: m === selected }, m === 1440 ? "Midnight" : minuteLabel(m)));
  return h("select.time", { "aria-label": label }, opts);
}
