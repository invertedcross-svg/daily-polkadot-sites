// A bakery, as its baker sees it (#bake=<id>, and the sample week as Ines). One enormous number
// over the crumb: everything to bake this Saturday. Under it the loaves one by one, the run (one
// tap after the cutoff buys every usual), the dough plan, and on Saturday the pickup list.

import { h, replace, announce, toast } from "../ui/dom.ts";
import { photo } from "../ui/photo.ts";
import { reveal, pop } from "../ui/motion.ts";
import {
  bakeList, cutoff, dateShort, dayName, clockTime, inSentence, orderWords, phaseOf, pickupEnd, pickupStart, windowWords,
  type Bakery, type BakeList, type WeekView,
} from "../domain/club.ts";
import { HOME_KIT, doughPlan, formulaFor, weightWords } from "../domain/dough.ts";
import { formatCash, parseDollars } from "../domain/money.ts";
import { write } from "./write.ts";
import { SITE_URL } from "../chain/host.ts";
import { openSheet } from "../ui/sheet.ts";
import { reduceMotion } from "../ui/dom.ts";
import type { Ctx, Screen, Where } from "../app.ts";

const lastCount = new Map<string, number>();

export class BakeScreen implements Screen {
  private b: Bakery | null = null;
  private v: WeekView | null = null;
  private now = 0;
  private ticked = new Set<string>();
  private here = new Map<string, number>();
  private stop: (() => void) | null = null;
  private timer = 0;

  constructor(private main: HTMLElement, private ctx: Ctx, private where: Where, private id: number) {}

  async start() {
    replace(this.main, h("section.page.loading-page.night", h("p", "Reading the bake list…")));
    await this.load();
    const me = this.where.backend.me();
    if (this.b && me !== this.b.baker && !this.where.viewOnly) {
      replace(this.main, h("section.page.error-page",
        h("h1", "This bake list is the baker's."),
        h("p", `Only the account that wrote ${this.b.name} can run its week. If that's you, sign in to the Polkadot app with that account.`),
        h("div.row", h("a.btn.primary", { href: `#b=${this.id}` }, "Open it as a regular")),
      ));
      return;
    }
    this.draw(true);
    this.listen();
    if (!this.where.demo) this.timer = window.setInterval(() => void this.refresh(), 15_000);
    this.stop = () => clearInterval(this.timer);
  }

  async refresh() { await this.load(); this.draw(false); }

  destroy() { this.stop?.(); }

  private listen() {
    const v = this.v!;
    const off = this.where.backend.listen(this.id, v.week.index, (s, at) => {
      if (s.kind !== "here") return;
      this.here.set(s.who, at);
      if (this.v) { this.draw(false); announce(`${s.name || "A regular"} is at the door.`); }
    });
    const prev = this.stop;
    this.stop = () => { off(); prev?.(); };
  }

  private async load() {
    const be = this.where.backend;
    this.b = await be.bakery(this.id);
    this.now = be.now();
    const { currentWeek } = await import("../domain/club.ts");
    this.v = await be.week(this.id, currentWeek(this.b, this.now));
  }

  private nameOf(who: string) {
    return this.where.names?.get(who) ?? `${who.slice(0, 6)}…${who.slice(-4)}`;
  }

  private draw(first: boolean) {
    const b = this.b!;
    const v = this.v!;
    const l = bakeList(v);
    const c = this.where.clock;
    const w = v.week.index;
    const phase = phaseOf(b, w, this.now);
    const sat = `${dayName(pickupStart(b, w), c)} ${dateShort(pickupStart(b, w), c)}`;
    const key = `${b.id}:${w}`;
    const before = lastCount.get(key);
    lastCount.set(key, l.items);
    const count = h("p.big-count.num", { "aria-hidden": "true" }, String(l.items));
    const line = phase === "open"
      ? `to bake for ${sat} so far. Orders close ${dayName(cutoff(b, w), c)} at ${clockTime(cutoff(b, w), c)}.`
      : l.toRun > 0 ? `to bake for ${sat} once the ${l.toRun} usuals still to run have bought.` : `to bake for ${sat}. The list is final.`;
    const band = h("header.bake-band", { "data-enter": "1" },
      photo("crumb", { decorative: true, eager: true, sizes: "100vw", className: "band-photo", focus: "70% 60%" }),
      h("div.band-words",
        h("h1.band-name", b.name),
        count,
        h("p.band-line", h("span.sr-only", `${l.items} items `), line),
        h("p.band-dough.num", (() => { const pl = doughPlan(b.items.map((it, i) => ({ name: it.name, count: l.total[i], formula: formulaFor(it.name) })), HOME_KIT); const g = pl.reduce((a, p) => a + p.grams, 0); return g ? `${weightWords(g)} of dough · ${pl.reduce((a, p) => a + p.mixes.length, 0)} mixes · ${pl.reduce((a, p) => a + p.loads.length, 0)} oven loads` : ""; })()),
        h("p.band-money.num", phase === "open" ? `${formatCash(l.held)} paid so far, ${formatCash(l.expected)} more at the cutoff.` : `${formatCash(l.held)} held for this week.`),
      ),
    );
    if (!first && before !== undefined && before !== l.items && !reduceMotion()) countUp(count, before, l.items);

    replace(this.main,
      h("section.page.bake",
        this.where.demo ? this.where.demo.bar() : null,
        band,
        h("div.bake-grid",
          h("div.bake-main", this.runBlock(b, v, l, phase), this.loaves(b, l), this.share(b)),
          h("div.bake-side", this.dough(b, l), this.menu(b)),
        ),
        this.pickup(b, v, l, phase),
      ),
    );
    reveal(this.main);
    if (first && !reduceMotion()) countUp(count, 0, l.items);
  }

  // ------------------------------------------------------------ the run and the week's actions

  private runBlock(b: Bakery, v: WeekView, l: BakeList, phase: string): HTMLElement {
    const c = this.where.clock;
    const w = v.week.index;
    const parts: (HTMLElement | null)[] = [];
    let words = "";
    let action: HTMLElement | null = null;
    if (v.week.cancelled) words = "You cancelled this week. Everyone can take their money back.";
    else if (phase === "open") {
      words = `${l.due} usuals are due this week and ${l.skipped} skipped so far. At ${dayName(cutoff(b, w), c)} ${clockTime(cutoff(b, w), c)} the list closes and you buy every usual in one tap.`;
    } else if (l.toRun > 0 && phase !== "over") {
      words = `Orders are closed. ${l.toRun} usuals are ready to buy themselves, ${formatCash(l.expected)} in all, each inside its own limit.`;
      action = h("button.btn.primary.big", { type: "button", "data-act": "run", onclick: (e: Event) => void this.run(e.currentTarget as HTMLElement) }, `Buy this week's usuals (${l.toRun})`);
    } else if (!v.week.baked && phase !== "over") {
      words = `${l.bought} usuals bought${l.missed.length ? `, ${l.missed.length} couldn't pay` : ""}. When the bread is out, tell everyone.`;
      action = h("button.btn.primary.big", { type: "button", "data-act": "baked", onclick: () => void this.baked() }, "Out of the oven");
    } else if (phase === "pickup" || phase === "closed") {
      words = `Out of the oven. Pickup ${windowWords(pickupStart(b, w), pickupEnd(b, w), c)}. Tick each bag as it goes.`;
    } else if (v.week.baked && !v.week.paidOut && l.held > 0n) {
      words = `Pickup is over. ${formatCash(l.held)} is yours to collect.`;
      action = h("button.btn.primary.big", { type: "button", "data-act": "collect", onclick: () => void this.collect(l) }, `Collect ${formatCash(l.held)}`);
    } else if (v.week.paidOut) words = `Collected ${formatCash(l.held)}. Next week's list opens now.`;
    else words = "Pickup ended before the bake was marked as out, so this week's money goes back to the regulars.";
    parts.push(h("p.run-words", words), action);
    if (l.missed.length) parts.push(h("p.run-missed", `Not bought: ${l.missed.map((m) => `${this.nameOf(m.who)} (${m.state === "over-cap" ? "over their limit" : "couldn't pay"})`).join(", ")}.`));
    if (!v.week.cancelled && !v.week.baked && phase !== "over") parts.push(h("button.btn.quiet.small", { type: "button", onclick: () => void this.cancel() }, "Cancel this week's bake"));
    return h("section.run-block", { "data-enter": "2", "aria-label": "This week" }, ...parts);
  }

  private async run(btn: HTMLElement) {
    const l = bakeList(this.v!);
    pop(btn);
    const ids = l.pending.slice(0, 60);
    const ok = await write(this.where, {
      title: `Buy ${ids.length} usuals`,
      lede: `Each regular's usual buys itself from their own allowance, never above their limit. Anyone short is skipped and told in their room. The money is held until pickup ends.`,
      rows: [{ label: "Usuals", value: String(ids.length) }, { label: "At most", value: formatCash(l.expected) }],
      confirm: `Buy ${ids.length} usuals`,
      call: () => ({ fn: "buyUsuals", bakery: this.id, week: this.v!.week.index, ids }),
      done: "The usuals have bought. The list is final.",
    });
    if (ok) await this.refresh();
  }

  private async baked() {
    const ok = await write(this.where, {
      title: "Out of the oven",
      lede: "Every regular hears that the bread is out, in their room in Chats. After pickup you can collect the week's money.",
      confirm: "Tell everyone",
      call: () => ({ fn: "markBaked", bakery: this.id, week: this.v!.week.index }),
      done: "Everyone knows it's out.",
    });
    if (ok) await this.refresh();
  }

  private async collect(l: BakeList) {
    const ok = await write(this.where, {
      title: `Collect ${formatCash(l.held)}`,
      lede: "This week's money comes to your account.",
      rows: [{ label: "Amount", value: formatCash(l.held), strong: true }],
      confirm: `Collect ${formatCash(l.held)}`,
      call: () => ({ fn: "collect", bakery: this.id, week: this.v!.week.index }),
      done: `Collected ${formatCash(l.held)}.`,
    });
    if (ok) await this.refresh();
  }

  private async cancel() {
    const ok = await write(this.where, {
      title: "Cancel this week's bake",
      lede: "Nothing more is bought this week, and every regular can take back what they paid. This can't be undone.",
      confirm: "Cancel this week", tone: "danger",
      call: () => ({ fn: "cancelWeek", bakery: this.id, week: this.v!.week.index }),
      done: "This week is cancelled.",
    });
    if (ok) await this.refresh();
  }

  // ------------------------------------------------------------ the list

  private loaves(b: Bakery, l: BakeList): HTMLElement {
    const max = Math.max(1, ...l.total);
    return h("section.rows-block", { "data-reveal": "", "aria-labelledby": "loaves-h" },
      h("h2#loaves-h", "To bake"),
      h("ul.rows.loaf-rows", b.items.map((it, i) => h("li.row.loaf-row", { style: `--share:${(l.total[i] / max).toFixed(3)}` },
        h("span.row-label", it.name),
        h("span.loaf-bar", { "aria-hidden": "true" }, h("span.from-usuals", { style: `--part:${(l.fromUsuals[i] / max).toFixed(3)}` })),
        h("span.row-value.num", h("strong", String(l.total[i])), l.fromSpares[i] ? ` · ${l.fromSpares[i]} spare` : ""),
      ))),
    );
  }

  private dough(b: Bakery, l: BakeList): HTMLElement {
    const plan = doughPlan(b.items.map((it, i) => ({ name: it.name, count: l.total[i], formula: formulaFor(it.name) })), HOME_KIT).filter((p) => p.mixes.length);
    const loads = plan.reduce((a, p) => a + p.loads.length, 0);
    return h("section.price-sheet.dough", { "data-reveal": "", "aria-labelledby": "dough-h" },
      h("h2#dough-h", "Dough"),
      plan.length ? h("div.dough-list", plan.map((p) => h("div.dough-item",
        h("p.dough-name", `${p.name}, ${weightWords(p.grams)}`),
        h("ol.mix-list", p.mixes.map((m, k) => h("li.mix",
          h("p.mix-head", `Mix ${k + 1} · ${m.loaves} ${m.loaves === 1 ? "loaf" : "loaves"}`),
          h("p.mix-parts.num", m.ingredients.map((x) => `${x.name} ${weightWords(x.grams)}`).join(" · ")),
        ))),
      ))) : h("p.rows-note", "No loaves on the list yet."),
      plan.length ? h("p.rows-note", `${loads} oven loads of ${HOME_KIT.ovenSlots}. Mixes stay under ${weightWords(HOME_KIT.mixerGrams)}, with 2% extra for the bowl and bench.`) : null,
    );
  }

  private pickup(b: Bakery, v: WeekView, l: BakeList, phase: string): HTMLElement | null {
    if (!v.week.baked && phase === "open") return null;
    // Bagged by kind: the lines sorted by what's in the bag, whoever is at the door first.
    const lines = [...l.lines].sort((a, z) => (this.here.get(z.who) ?? 0) - (this.here.get(a.who) ?? 0) || Number(a.handedOver) - Number(z.handedOver) || orderWords(b.items, a.qty).localeCompare(orderWords(b.items, z.qty)));
    const toMark = [...this.ticked].filter((w) => !l.lines.find((x) => x.who === w)?.handedOver);
    const canTick = v.week.baked && (phase === "pickup" || phase === "closed");
    return h("section.pickup", { "data-reveal": "", "aria-labelledby": "pickup-h" },
      h("h2#pickup-h", canTick || v.week.baked ? `Pickup, ${l.lines.filter((x) => x.handedOver).length} of ${l.lines.length} bags collected` : `${l.lines.length} bags to pack`),
      h("ul.roll", lines.slice(0, 80).map((x) => {
        const at = this.here.get(x.who);
        const done = x.handedOver;
        const picked = this.ticked.has(x.who) || done;
        const body = [
          h("span.bag-who", this.nameOf(x.who), at && !done ? h("span.door", " · at the door") : null),
          h("span.bag-what", orderWords(b.items, x.qty)),
          h("span.bag-stamp", { "aria-hidden": "true" }, done ? "given" : "here"),
        ];
        return h("li.bag", { class: `${picked ? "stamped" : ""}${at && !done ? " at-door" : ""}`.trim() || undefined },
          canTick && !done
            ? h("button.bag-btn", { type: "button", "aria-pressed": String(picked), "aria-label": `${this.nameOf(x.who)}: ${orderWords(b.items, x.qty)}. Handed over`, onclick: () => { if (this.ticked.has(x.who)) this.ticked.delete(x.who); else this.ticked.add(x.who); this.draw(false); } }, ...body)
            : h("div.bag-btn.static", ...body, done ? h("span.sr-only", ", collected") : null),
        );
      })),
      lines.length > 80 ? h("p.rows-note", `And ${lines.length - 80} more.`) : null,
      toMark.length ? h("button.btn.primary", { type: "button", onclick: () => void this.handOver(toMark) }, `Mark ${toMark.length} handed over`) : null,
    );
  }

  private async handOver(who: string[]) {
    const ok = await write(this.where, {
      title: `Mark ${who.length} handed over`,
      lede: `${who.map((w) => this.nameOf(w)).join(", ")} picked up. Their rooms say so, and the list remembers it.`,
      confirm: "Mark handed over",
      call: () => ({ fn: "handOver", bakery: this.id, week: this.v!.week.index, who }),
      done: "Marked.",
    });
    if (ok) { this.ticked.clear(); await this.refresh(); }
  }

  // ------------------------------------------------------------ the menu and the link

  private menu(b: Bakery): HTMLElement {
    return h("section.price-sheet", { "data-reveal": "", "aria-labelledby": "menu-h" },
      h("h2#menu-h", "Menu"),
      h("ul.rows", b.items.map((it, i) => h("li.row",
        h("span.row-label", it.name),
        h("span.row-value.num", `${formatCash(it.price)} · ${it.spares} spare${it.spares === 1 ? "" : "s"}`),
        h("button.btn.quiet.small", { type: "button", "aria-label": `Change ${inSentence(it.name)}`, onclick: () => void this.editItem(i) }, "Change"),
      ))),
      h("p.rows-note", "A new price applies to usuals from the next cutoff. A usual whose limit is below the new price isn't bought, and its regular is told."),
    );
  }

  private async editItem(i: number) {
    const b = this.b!;
    const it = b.items[i];
    const price = h("input", { id: "price", inputmode: "decimal", value: formatCash(it.price).slice(1), autocomplete: "off" });
    const spares = h("input", { id: "spares", inputmode: "numeric", value: String(it.spares), autocomplete: "off" });
    let set: ((ok: boolean) => void) | null = null;
    const check = () => { const p = parseDollars(price.value); const n = Number(spares.value); set?.(p !== null && p > 0n && Number.isInteger(n) && n >= 0 && n <= 999); };
    price.addEventListener("input", check);
    spares.addEventListener("input", check);
    const ok = await openSheet({
      title: `Change ${inSentence(it.name)}`,
      body: h("div.fields",
        h("label.field", { for: "price" }, h("span", "Price in dollars"), price),
        h("label.field", { for: "spares" }, h("span", "Spares each week"), spares),
      ),
      confirm: "Save",
      demo: !!this.where.demo,
      ready: (s) => { set = s; check(); },
      run: async (status) => {
        const p = await this.where.backend.prepare({ fn: "setItem", bakery: b.id, item: i, name: it.name, price: parseDollars(price.value)!, spares: Number(spares.value) });
        await this.where.backend.send(p, status);
      },
    });
    if (ok) { toast(`${it.name} saved.`, "ok"); await this.refresh(); }
  }

  private share(b: Bakery): HTMLElement {
    const link = `${SITE_URL}#b=${b.id}`;
    return h("aside.chats-aside", { "data-reveal": "", "aria-labelledby": "share-h" },
      h("h2#share-h", "Your regulars' link"),
      h("p.share-link.num", link),
      h("button.btn.ghost", { type: "button", onclick: async () => {
        try { await navigator.clipboard.writeText(link); toast("Link copied. Send it to your regulars.", "ok"); } catch { toast("Couldn't copy. Press and hold the link to copy it.", "info"); }
      } }, "Copy the link"),
      h("p.rows-note.on-char", `Your own room in Chats, "${b.name}, bake list", says when orders close and takes "1" to run them.`),
    );
  }
}

/** The big number counts from the old value to the new (the bake list settling). */
function countUp(el: HTMLElement, from: number, to: number) {
  const t0 = performance.now();
  const dur = 560;
  const step = (t: number) => {
    const k = Math.min(1, (t - t0) / dur);
    const e = 1 - Math.pow(1 - k, 3);
    el.textContent = String(Math.round(from + (to - from) * e));
    if (k < 1) requestAnimationFrame(step);
  };
  el.textContent = String(from);
  requestAnimationFrame(step);
  el.animate([{ transform: "translateY(4%)" }, { transform: "none" }], { duration: dur, easing: "cubic-bezier(0.16, 1, 0.3, 1)" });
}

