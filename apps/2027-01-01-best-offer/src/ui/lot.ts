// One thing: its poster, and under it the one thing this person can do about it now.

import { callOffCall, finishCall, gotItCall, noShowCall, objectCall, payBackCall, settleCall, takeBackCall, withdrawCall, type Full } from "../chain/bestoffer.ts";
import type { Call } from "../chain/ports.ts";
import { parseCash } from "../domain/cash.ts";
import { ANSWER, WAIT, bestOf, missCost, moves, nudge, opener, tenth, type Seen } from "../domain/lot.ts";
import type { Poster } from "../domain/poster.ts";
import { NAME_MAX } from "../domain/seal.ts";
import { count, money } from "../domain/say.ts";
import { signTime, weekday } from "../domain/when.ts";
import { World } from "../state/world.ts";
import { el, put, said } from "./el.ts";
import { go, quiet, share, type Ctx } from "./parts.ts";
import { Stage } from "./stage.ts";
import { measure } from "./text.ts";
import { cash } from "./words.ts";

type Kid = Parameters<typeof el>[2];

export class LotPage {
  readonly stage = new Stage();
  readonly deal = el("section", { class: "deal" });
  poster: Poster | null = null;
  private ctx: Ctx;
  private amount: bigint | null = null;
  private name = "";
  private copied = false;
  private html = "";
  private field: HTMLInputElement;

  constructor(ctx: Ctx) {
    this.ctx = ctx;
    this.stage.onOpen = () => this.draw();
    this.field = el("input", { class: "sum", inputmode: "decimal", "aria-label": "Your offer", "data-key": "sum", "data-content": true, autocomplete: "off", onchange: () => this.typed(), onfocus: () => this.field.select(), onkeydown: (e) => { if ((e as KeyboardEvent).key === "Enter") this.field.blur(); } });
  }
  async show(): Promise<void> {
    [this.amount, this.copied, this.html] = [null, false, ""];
    const f = this.full();
    this.poster = f ? await this.ctx.w.poster(f.lot.poster) : null;
    if (f) { this.name = f.lot.name; await this.stage.set(f.lot.name, this.poster); }
    this.draw();
  }
  full(): Full | null { const { full } = this.ctx.w.state.get(); return full === "gone" ? null : full; }
  private best(f: Full, seen: readonly Seen[] | null): number { return f.lot.best || bestOf((seen ?? []).map((s) => ({ open: s.amount !== null, amount: s.amount ?? 0n, at: s.at }))); }

  draw(): void {
    const v = this.ctx.w.state.get(), f = this.full();
    if (!f) return;
    this.stage.draw({ offers: f.offers, seen: v.seen, best: this.best(f, v.seen), me: v.me });
    const d = this.stage.busy ? this.opening() : this.now(f, v.seen, v.me, v.now);
    this.deal.className = `deal ${d.dark ? "is-dark" : ""}`;
    this.stage.el.classList.toggle("is-dark", d.dark === true);
    // Drawn again only when something changed, so a button is never swapped out from under a finger.
    const next = el("div", {}, d.kids), html = next.innerHTML;
    if (html === this.html) return;
    this.html = html;
    put(this.deal, [...next.childNodes]);
    // The field is one element for good, so typing in it survives a redraw.
    this.deal.querySelector("[data-slot=sum]")?.replaceWith(this.field);
  }
  private opening(): { kids: Kid; dark?: boolean } { return { kids: [el("p", { class: "sign" }, "Opening")], dark: true }; }

  // ---------------------------------------------------------------- what stands under the poster

  private now(f: Full, seen: readonly Seen[] | null, me: string | null, now: number): { kids: Kid; dark?: boolean } {
    const { lot: l, offers } = f, mine = offers.find((o) => o.who === me), seller = me === l.seller;
    const can = moves(l, offers.length, me, mine !== undefined, now);
    if (can.includes("offer")) return { kids: this.offer(f, mine !== undefined, now) };
    if (can.includes("callOff")) return { kids: [
      el("p", { class: "sign" }, "Opens ", said(signTime(l.opensAt, now))),
      go(this.copied ? "Link copied" : "Share it", "share", () => void share(this.ctx.linkTo(f.id), l.name).then((c) => { this.copied = c; this.draw(); })),
      el("p", { class: "terms" }, offers.length ? `${count(offers.length, "offer")}, all shut. Nobody can read one early, not even you.` : "No offers yet. Send people the link."),
      this.about(f),
      quiet("Call it off", "calloff", () => this.ask(callOffCall(f.id), "Call it off?", [["Offers", offers.length ? `${offers.length}, each gets ${money(l.hold)} back` : "None"], ["After that", "It can’t be undone"]], "Call it off")),
    ] };
    if (l.state === "selling") return this.opened(f, seen, now, can.includes("settle"));
    return this.after(f, seen, me, seller, mine !== undefined, now, can);
  }

  private offer(f: Full, mine: boolean, now: number): Kid {
    const { lot: l } = f, had = this.ctx.w.state.get().mine;
    this.amount ??= mine && had ? had.amount : opener(l);
    this.field.value = money(this.amount);
const wide = Math.max(measure(this.field.value), 0.1), fits = Math.min(1, 1.9 / wide);
    this.field.style.fontSize = `calc(var(--price) * ${fits.toFixed(3)})`;
    this.field.style.width = `${(wide + 0.1).toFixed(3)}em`;
    const same = mine && had?.amount === this.amount;
    const key = (sign: string, label: string, by: 1n | -1n) => el("button", { type: "button", class: "key", disabled: this.amount === (by > 0n ? l.hold : l.floor), "data-key": label, "aria-label": label, onclick: () => { this.amount = nudge(this.amount!, by, l); this.draw(); } }, sign);
    return [
      el("p", { class: "bar" }, el("span", { class: "sum" }, "$", el("i", {})), el("b", {}, "What others see")),
      el("div", { class: "amount" }, el("label", { class: "put" }, el("span", { "data-slot": "sum" }), el("span", { class: "of" }, "of ", said(money(l.hold)))), key("\u2212", "Less", -1n), key("+", "More", 1n)),
      go(!mine ? "Seal my offer" : same ? "Your offer is in" : "Change my offer", "seal", same ? null : () => this.seal(f, mine)),
      el("p", { class: "sign" }, "Opens ", said(signTime(l.opensAt, now))),
      el("p", { class: "terms" }, `Everyone puts in ${money(l.hold)} and gets the rest back.`),
      mine ? quiet("Take it back", "takeback", () => this.ask(takeBackCall(f.id), "Take your offer back?", [["Comes back to you", cash(l.hold)]], "Take it back")) : null,
      this.about(f),
      this.ctx.skip ? el("p", { class: "sample" }, "Sample. ", quiet(`Skip to ${weekday(l.opensAt)}`, "skip", () => this.ctx.skip!(World.opensFor(l.opensAt)))) : null,
    ];
  }
  private about(f: Full): Kid {
    const p = this.poster;
    return p ? el("p", { class: "about" }, p.note ? [said(p.note), " "] : null, "Collect at ", said(p.place || p.by), ".") : el("p", { class: "about" }, `No. ${f.id}. The photo is gone: photos stay two weeks.`);
  }
  private typed(): void {
    const f = this.full(), v = parseCash(this.field.value);
    if (f && v !== null) this.amount = v < f.lot.floor ? f.lot.floor : v > f.lot.hold ? f.lot.hold : v;
    this.draw();
  }

  /** The numbers are out, and nobody has sent the money on yet. */
  private opened(f: Full, seen: readonly Seen[] | null, now: number, late: boolean): { kids: Kid; dark?: boolean } {
    const { lot: l, offers } = f;
    if (!offers.length) return { kids: [el("p", { class: "sign" }, "Nobody made an offer"), this.again("Close it", () => this.ask(settleCall(f.id), "Close it?", [["Money", "None was in it"]], "Close it"))] };
    if (now < World.opensFor(l.opensAt)) return this.opening();
    if (!seen) return { dark: true, kids: [el("p", { class: "sign" }, "Waiting for the clock"), el("p", { class: "terms" }, "The number that opens the offers hasn’t reached this phone."), go("Look again", "look", () => void this.ctx.w.look())] };
    const b = seen[this.best(f, seen) - 1], stuck = seen.filter((s) => s.amount === null).length, unwritten = seen.some((s) => s.salt !== null && !offers[s.place - 1]!.open);
    const me = this.ctx.w.state.get().me;
    return { dark: true, kids: [
      this.big(b?.amount ?? 0n),
      el("p", { class: "line" }, this.who(b, me), b?.who === me ? " have the best offer" : " has the best offer"),
      unwritten || late ? [
        el("p", { class: "terms" }, stuck ? `${count(stuck, "offer")} won’t open. At ${signTime(l.opensAt + WAIT, now)} the sale goes on without.` : "One tap sends everyone’s money where it goes."),
        go("Pay it out", "payout", () => this.ask(unwritten ? this.ctx.w.settling(f, seen) : settleCall(f.id), "Pay it out?", [
          ...(b ? [[`${this.name}`, `${this.plainWho(b, me)}, ${cash(b.amount!)}`] as const, ["Comes back to them", cash(l.hold - b.amount!)] as const] : []),
          ["Everyone else", `${cash(l.hold)} back`], ...(stuck ? [["Won’t open", `${money(tenth(l))} less each, after the wait`] as const] : []),
        ], "Pay it out")),
      ] : el("p", { class: "terms" }, `${count(stuck, "offer")} won’t open. At ${signTime(l.opensAt + WAIT, now)} the sale goes on without.`),
    ] };
  }
  private plainWho(s: Seen | undefined, me: string | null): string { return !s ? "Nobody" : s.who === me ? "You" : s.name || "Someone"; }
  private who(s: Seen | undefined, me: string | null): Kid { return s && s.who !== me && s.name ? said(s.name) : this.plainWho(s, me); }
  private big(n: bigint): HTMLElement { const t = money(n); return el("p", { class: "big", style: `--fit:${Math.min(1, 2.05 / Math.max(measure(t), 0.1)).toFixed(3)}` }, said(t)); }
  private again(text = "Sell something", tap = () => this.ctx.go({ at: "new" })): HTMLElement { return go(text, "again", tap); }

  // ---------------------------------------------------------------- after the sale

  private after(f: Full, seen: readonly Seen[] | null, me: string | null, seller: boolean, mine: boolean, now: number, can: readonly string[]): { kids: Kid; dark?: boolean } {
    const { lot: l, id } = f, price = money(l.price), best = (seen ?? [])[l.best - 1], buyer = me === l.buyer;
    const rest = can.includes("payBack") ? go("Pay the rest back", "rest", () => this.ask(payBackCall(id), "Pay the rest back?", [["Next", "10 people"]], "Pay them back")) : null;
    const owed = this.ctx.w.state.get().owed;
    const fetch = owed > 0n ? go(`Fetch ${money(owed)}`, "fetch", () => this.ask(withdrawCall(), "Fetch your money?", [["Comes to you", cash(owed)]], "Fetch it")) : null;
    if (l.state === "calledoff") return { kids: [el("p", { class: "sign" }, "Called off"), el("p", { class: "terms" }, mine ? `Your ${money(l.hold)} is back.` : "Every offer went back unopened."), rest, fetch, this.again()] };
    if (l.state === "unsold") return { kids: [el("p", { class: "sign" }, "Nobody bought it"), el("p", { class: "terms" }, "Put it up again for less."), rest, fetch, this.again("Put it up again")] };

    const by = signTime(l.collectBy, now), place = this.poster?.place || this.poster?.by || "", answer = signTime(l.missedAt + ANSWER, now);
    const has = (who: Kid, verb: string) => el("p", { class: "line" }, who, verb);
    const kids: Kid[] = [this.big(l.price)];
    const have = () => go("I have it", "gotit", () => this.ask(gotItCall(id), "Is it in your hands?", [["Goes to the seller", cash(l.price)], ["After that", "It can’t come back"]], "I have it"));
    const never = () => quiet("I never got it", "never", () => this.ask(objectCall(id), "It was never handed over?", [["Comes back to you", cash(l.price)]], "I never got it"));
    if (l.state === "done") {
      if (buyer) kids.push(has(l.paid === l.price ? "Yours now" : "Back with you", ""), el("p", { class: "terms" }, l.paid === l.price ? "The seller has the money." : l.paid ? `${money(l.price - l.paid)} came back. ${money(l.paid)} went to the seller.` : `${price} came back.`));
      else if (seller) kids.push(has(l.paid === l.price ? "Paid" : l.paid ? `${money(l.paid)} is yours` : "It went back", ""), el("p", { class: "terms" }, l.paid === l.price ? `${price} is with you.` : l.paid ? "They never came. It’s yours to sell again." : "They said it was never handed over."));
      else kids.push(has("Sold", ""), mine ? el("p", { class: "terms" }, `Your ${money(l.hold)} is back.`) : null);
      return { dark: true, kids: [...kids, rest, fetch, this.again(seller && l.paid !== l.price ? "Put it up again" : undefined)] };
    }
    if (buyer) {
      kids.push(has("It’s yours", ""));
      if (l.state === "missed") kids.push(el("p", { class: "terms" }, `The seller says you never came. Without a word from you by ${answer}, ${money(missCost(l))} is theirs.`));
      else kids.push(el("p", { class: "terms" }, "Collect by ", by, place ? [" at ", said(place)] : null, l.hold > l.price ? `. ${money(l.hold - l.price)} is back with you.` : "."));
      kids.push(have(), can.includes("object") ? never() : null);
    } else if (seller) {
      kids.push(has(this.who(best, me), l.state === "missed" ? " never came" : now >= l.collectBy ? " hasn’t come" : " is coming for it"));
      if (l.state === "missed") kids.push(el("p", { class: "terms" }, `If they don’t answer by ${answer}, ${money(missCost(l))} is yours.`));
      else if (can.includes("noShow")) kids.push(el("p", { class: "terms" }, "They had until ", by, "."), go("Nobody came", "noshow", () => this.ask(noShowCall(id), "Nobody came?", [["They have two days", "to answer"], ["If they don’t", `${cash(missCost(l))} is yours`], ["The rest", "goes back to them"]], "Nobody came")));
      else kids.push(el("p", { class: "terms" }, `By ${by}. Hand it over once they tap “I have it”.`));
    } else kids.push(has(this.who(best, me), " has it"), mine ? el("p", { class: "terms" }, `Your ${money(l.hold)} is back.`) : null);
    if (can.includes("finish")) kids.push(go("Finish it", "finish", () => this.ask(finishCall(id), "Finish it?", l.state === "missed" ? [["The seller", cash(missCost(l))], ["The buyer", cash(l.price - missCost(l))]] : [["The buyer", cash(l.price)]], "Finish it")));
    return { dark: true, kids: [...kids, rest, fetch, !buyer && !seller ? this.again() : null] };
  }

  // ---------------------------------------------------------------- asking

  private seal(f: Full, mine: boolean): void {
    const { lot: l } = f, { w, sheet } = this.ctx, a = this.amount!;
    void w.name().then((n) => {
      let name = n;
      sheet.open({
        title: `${money(a)} for it?`,
        rows: [[mine ? "Already in" : "Goes in now", cash(l.hold)], ["If yours is best", `${money(l.hold - a)} back`], ["If it isn’t", `${money(l.hold)} back`], ["If you win and never collect", `${money(tenth(l) < a ? tenth(l) : a)} gone`], ["Who can open it early", "Nobody"]],
        field: { label: "Name on it", value: name, max: NAME_MAX, set: (v) => { name = v; } },
        yes: mine ? "Change my offer" : "Seal my offer",
        call: async () => { await w.setName(name); return w.seal(f, a, name); },
        done: async () => { this.amount = null; await w.sealed(f.id); void this.ctx.remind(`${l.name} is open.`, World.opensFor(l.opensAt), f.id); },
      });
    });
  }
  private ask(call: Call, title: string, rows: readonly (readonly [string, string])[], yes: string): void {
    this.ctx.sheet.open({ title, rows, yes, call: async () => call, done: () => this.ctx.w.look() });
  }
}
