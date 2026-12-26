// One stall: the price, how many are left, and the one thing this person can do now. The same screen
// serves the buyer, the grower and someone who walks past when it is over.

import { byHandCall, callOffCall, collectCall, nobodyCall, settleCall, WALKS, yesCall } from "../chain/market.ts";
import type { Contract } from "../chain/ports.ts";
import { back, canSettle, lastPrice, left, nextFall, priceAt, priceNow, running, takings, THERE, yesOf, type Sale, type Yes } from "../domain/sale.ts";
import { bunches, clock, countdown, usd } from "../domain/words.ts";
import { Bunches } from "./bunches.ts";
import { Clay, type Figure } from "./clay.ts";
import { fill, h, hole, refill, still } from "./h.ts";
import type { Ask } from "./sheet.ts";
import type { Seen, World } from "./world.ts";

export interface Ways {
  ask(a: Ask): void;
  home(): void;
  openLike(s: Sale): void;
  sign(s: Sale): void;
  /** The contract to build calls with. */
  contract(): Contract | null;
}

/** What this person is to this sale, in one word. */
type Part = "looking" | "in" | "collect" | "has" | "refunded" | "off" | "missed" | "selling" | "sold" | "called-off";
export function partOf(s: Sale, me: string | null, now: number): Part {
  const mine = yesOf(s, me);
  if (s.grower === me) return s.off ? "called-off" : running(s, now) ? "selling" : "sold";
  if (mine?.state === "returned") return "refunded";
  if (s.off) return mine ? "off" : "missed";
  if (running(s, now)) return mine ? "in" : "looking";
  if (!mine) return "missed";
  return mine.state === "collected" ? "has" : "collect";
}

const bare = (units: bigint) => usd(units).slice(1).replace(/(\.\d\d)\d+$/, "$1").replace(/,/g, "");
const heightOf = (s: Sale, price: bigint) => (s.from === s.floor ? 0.5 : Number(((price - s.floor) * 1000n) / (s.from - s.floor)) / 1000);
/** The price in clay, lower and flatter as it falls. */
export const figureOf = (s: Sale, price: bigint): Figure => ({ text: bare(price), height: s.off ? 0 : heightOf(s, price), tint: "coral" });
/** The grower's takings from this page: the last price for every bunch that was not refunded. */
export const total = (s: Sale) => (s.off ? 0n : lastPrice(s) * BigInt(s.yeses.filter((y) => y.state !== "returned").length));

export class Stall {
  readonly el = h("main", { class: "stall" });
  private w: World;
  private go: Ways;
  private clay = new Clay();
  private flowers = new Bunches();
  private name = h("h1", { data: true });
  private what = h("p", { class: "what", data: true });
  private place = h("p", { class: "what", data: true });
  private count = h("p", { class: "count" });
  private beside = h("p", { class: "beside" });
  private price = h("div", { class: "price" });
  private shoulder = h("p");
  private told = h("div");
  private promise = h("p", { class: "promise" });
  private under = h("div", { class: "under" });
  private sig = { price: "" };
  private last: { id: number; part: Part; figure: string } | null = null;
  private name0 = "";
  /** Until then the words keep still, so the clay moves first and they follow it. */
  private quietUntil = 0;
  private byHandAt = { id: 0, n: 0, at: -1e9 };

  constructor(w: World, go: Ways) {
    this.w = w;
    this.go = go;
    this.el.append(
      h("header", { class: "top" }, h("div", null, h("div", { class: "who" }, this.name, w.stage ? h("span", { class: "tag" }, "Sample stall") : null), this.what, this.place), h("button", { class: "quiet", type: "button", "data-key": "home", onclick: () => go.home() }, "All stalls")),
      h("div", { class: "tally" }, this.count, this.beside, this.flowers.el), this.price, this.under);
    this.clay.onPlace = ({ x, y, w: width, line }) => { for (const [k, v] of [["--sx", x], ["--sy", y], ["--sw", width], ["--sl", line]] as const) this.el.style.setProperty(k, `${v}px`); };
    if (w.stage) void w.name().then((n) => { this.name0 ||= n; });
  }

  // ---------------------------------------------------------------- drawing

  /** Resolves when the first picture is up. */
  async update(seen: Seen): Promise<void> {
    const { sale: s, me } = seen;
    if (!s) return;
    const now = this.w.now();
    const part = partOf(s, me, now);
    const mine = yesOf(s, me);
    this.el.dataset.part = part;
    fill(this.name, s.stall);
    fill(this.what, s.what);
    fill(this.place, s.place);
    // A sale called off has no price: the empty table says it.
    this.el.toggleAttribute("data-bare", s.off && !mine && !(part === "called-off" && s.yeses.length));
    this.el.toggleAttribute("data-fresh", part === "selling" && s.yeses.length === 0);
    if (this.byHandAt.id !== s.id) this.byHandAt = { id: s.id, n: s.byHand, at: -1e9 };
    else if (this.byHandAt.n < s.byHand) this.byHandAt = { id: s.id, n: s.byHand, at: now };
    this.flowers.set(s.count, s.off ? 0 : left(s), mine ? s.yeses.indexOf(mine) + s.byHand : -1);
    const figure = this.figure(s, part, mine);
    const was = this.last;
    const moved = was?.id === s.id && was.figure !== figure.text;
    // The clay and the flower go first, and the words follow.
    const words = () => { const v = this.w.state.get(); if (v.sale?.id !== s.id) return; const p = partOf(v.sale, v.me, this.w.now()); fill(this.count, this.headline(v.sale, p)); fill(this.beside, this.news(v.sale, p, v)); this.tick(); };
    if (was?.id === s.id && !still() && (moved || this.count.textContent !== this.headline(s, part))) { this.quietUntil = performance.now() + 140; setTimeout(words, 150); }
    const change = part === "collect" && mine && back(s, mine) > 0n ? bare(back(s, mine)) : null;
    this.last = { id: s.id, part, figure: figure.text };
    // The button lands with the last price.
    if (was?.part === "in" && part === "collect" && !still()) setTimeout(() => this.price.querySelector(".slab")?.animate([{ transform: "scaleY(0.2)", opacity: 0 }, { transform: "scaleY(1.06)", opacity: 1, offset: 0.6 }, { transform: "scaleY(1)", opacity: 1 }], { duration: 420, delay: 120, fill: "backwards", easing: "ease-out" }), 0);
    if (was?.part === "collect" && part === "has" && !still()) setTimeout(() => this.price.querySelector(".hand")?.animate([{ transform: "scale(0.6)", opacity: 0 }, { transform: "scale(1.06)", opacity: 1, offset: 0.6 }, { transform: "scale(1)", opacity: 1 }], { duration: 420, easing: "ease-out" }), 0);
    // The screen has a new thing to say, so it is read from its first word.
    if (was && was.id === s.id && was.part !== part && scrollY > 120) scrollTo({ top: 0, behavior: still() ? "auto" : "smooth" });
    this.clay.least = part === "looking" || part === "in" || part === "selling" ? 1.64 : 0;
    this.drawPrice(s, part);
    this.drawUnder(s, part, mine, seen);
    if (performance.now() >= this.quietUntil) words();
    const drop = () => { this.price.classList.add("falling"); setTimeout(() => this.price.classList.remove("falling"), 380); };
    if (moved && !still()) drop();
    if (!was && part === "looking" && !still() && priceNow(s, now) < s.from) {
      // The one entrance: the price arrives by falling to where it is, from where it stood before.
      await this.clay.show(this.figure(s, part, mine, priceAt(s, now - s.every)));
      setTimeout(() => { if (this.last?.figure === figure.text) { drop(); void this.clay.show(figure, true); } }, 260);
    } else await this.clay.show(figure, moved);
    void this.clay.thumb(!!mine && (part === "in" || part === "collect"), was?.part === "looking");
    if (change && moved && !still()) setTimeout(() => void this.clay.change(change, true), 420);
    else await this.clay.change(change);
    const next = nextFall(s, now);
    if (next) this.clay.prepare(this.figure({ ...s }, part, mine, next.price));
  }

  private figure(s: Sale, part: Part, mine: Yes | null, price = priceNow(s, this.w.now())): Figure {
    if (part === "has" && mine && back(s, mine) > 0n) return { text: bare(back(s, mine)), height: 0.3, tint: "leaf" };
    if (part === "called-off" && s.yeses.length) return { text: bare(s.yeses.reduce((a, y) => a + y.paid, 0n)), height: 0.3, tint: "leaf" };
    if ((part === "refunded" || part === "off") && mine) return { text: bare(mine.paid), height: 0.3, tint: "leaf" };
    if (part === "sold" && total(s) > 0n) return { text: bare(total(s)), height: 0.3, tint: "leaf" };
    return figureOf(s, price);
  }

  /** Beside the headline: what just happened, or who is here, or what has been paid. */
  private news(s: Sale, part: Part, seen: Seen): string | null {
    const now = this.w.now(), last = s.yeses.at(-1), fresh = 90;
    if (running(s, now)) {
      if (last && last.who !== seen.me && now - last.at < fresh && last.at >= this.byHandAt.at) return `${last.name} took one`;
      if (part !== "selling" && now - this.byHandAt.at < fresh) return "One sold in person";
    }
    // The grower sees who is looking. A buyer hears of it only when there are more people than bunches.
    const crowd = seen.watching + 1;
    if (part === "selling" && seen.watching > 0) return `${seen.watching} watching`;
    return part === "looking" && crowd > left(s) ? `${crowd} of you here` : null;
  }

  private headline(s: Sale, part: Part): string {
    switch (part) {
      case "looking": case "in": case "selling": return `${left(s)} left`;
      case "has": return "All yours";
      case "refunded": return "Money back";
      case "off": case "called-off": return "Called off";
      case "sold": return left(s) === 0 ? "Sold out" : `${left(s)} left over`;
      case "collect": return "One is yours";
      case "missed": return s.off ? "Called off" : left(s) === 0 ? "All gone" : "Closed";
    }
  }

  private drawPrice(s: Sale, part: Part): void {
    const price = usd(priceNow(s, this.w.now()));
    const mine = yesOf(s, this.w.state.get().me);
    const next: [string, string, () => void] = this.w.state.get().follows ? ["You’ll hear next time", "yolk", () => void this.w.follow(s, false)] : ["Tell me next time", "paper", () => void this.w.follow(s, true)];
    const slab: Partial<Record<Part, [string, string, () => void]>> = {
      looking: [`Take a bunch, ${price}`, "coral", () => this.yes()],
      collect: ["I have them", "leaf", () => this.collect()],
      selling: s.yeses.length ? ["Sold one in person", "paper", () => this.byHand()] : ["Show the sign", "coral", () => this.go.sign(s)],
      missed: next, has: next,
    };
    const over = part === "sold" || part === "called-off" || part === "off" || part === "refunded";
    const left0 = s.yeses.filter((y) => y.state === "waiting");
    const settles = canSettle(s, this.w.now());
    const bare0 = this.el.hasAttribute("data-bare"), asks = part === "sold" && this.w.now() <= s.collectBy && left0.length > 0;
    const act = slab[part] ?? (settles ? [s.off ? (mine ? `Get my ${usd(mine.paid)} back` : "Send the money back") : `Take ${left0.length === 1 ? `${left0[0].name}’s` : "the last"} ${usd(lastPrice(s) * BigInt(left0.length))}`, "leaf", () => this.settle()] as const
      : over && s.grower === this.w.state.get().me && (s.off || s.yeses.every((y) => y.state !== "waiting")) ? ["Open again", "coral", () => this.go.openLike(s)] as const : null);
    const sig = `${part}${bare0 ? " bare" : ""}${asks ? " asks" : ""} ${act?.[0].replace(/\$.*/, "") ?? ""} ${act?.[1] ?? ""}`;
    const label = part === "in" ? `You’re in at ${usd(yesOf(s, this.w.state.get().me)?.paid ?? 0n)}` : null;
    if (sig !== this.sig.price) {
      this.sig.price = sig;
      // The number is the button's big twin: a thumb on it presses the clay and does the same.
      const live = part === "looking";
      const press = (on: boolean) => () => this.clay.press(on);
      const thumb = live ? { onpointerdown: press(true), onpointerup: press(false), onpointerleave: press(false), onpointercancel: press(false) } : {};
      const canvas = this.clay.el;
      canvas.onclick = live ? () => act?.[2]() : null;
      canvas.onpointerdown = live ? press(true) : null;
      canvas.onpointerup = canvas.onpointerleave = canvas.onpointercancel = live ? press(false) : null;
      const hand = part === "has" ? h("img", { class: "hand", src: "./clay/bunch.webp", alt: `A bunch of ${s.what.toLowerCase()}` }) : null;
      const box = h("div", { class: `number${live ? " live" : ""}${hand ? " got" : ""}` }, hand, hand ? h("div", { class: "money" }, canvas, this.shoulder) : canvas, bare0 ? hole() : null, live ? this.promise : null, asks ? h("p", { class: "line" }, "Ask each buyer to tap “I have them”. That pays you.") : null, act
        ? h("button", { class: `slab ${act[1]}`, type: "button", "data-key": "act", onclick: act[2], ...thumb }, act[0])
        : label ? h("span", { class: "said" }, h("img", { src: "./clay/m.webp", alt: "" }), h("span", { class: "words" }, label)) : null);
      fill(this.price, box, h("div", { class: "shoulder" }, hand ? null : this.shoulder, this.told));
    }
    // On a wide screen the button stands beside the number, so the shadow has the floor to itself.
    const beside = matchMedia("(min-width: 900px)").matches && ["looking", "selling"].includes(part);
    this.clay.side = beside ? 320 : 0;
    this.clay.foot = (act || label) && (!beside || !matchMedia("(min-width: 900px)").matches) ? 0.34 : 0.52;
    this.clay.edge = part === "has" ? 14 : matchMedia("(min-width: 900px)").matches ? 40 : 16;
    const slabNow = this.price.querySelector(".slab, .words");
    const text = act?.[0] ?? label;
    if (slabNow && text && slabNow.textContent !== text) slabNow.textContent = text;
    const num = this.price.firstElementChild;
    num?.setAttribute("role", "group");
    num?.setAttribute("aria-label", part === "sold" ? usd(total(s)) : part === "off" || part === "refunded" || part === "has" ? usd(mine ? back(s, mine) : 0n) : part === "called-off" ? `$${this.figure(s, part, mine).text}` : price);
  }

  /** The words that change with the clock. */
  tick(): void {
    if (performance.now() < this.quietUntil) return;
    const { sale: s, me } = this.w.state.get();
    if (!s) return;
    const now = this.w.now(), part = partOf(s, me, now), mine = yesOf(s, me);
    const next = nextFall(s, now);
    this.clay.sag = next && (part === "looking" || part === "in" || part === "selling") ? 1 - (next.at - now) / s.every : 0;
    this.promise.textContent = next ? "If it falls again, you pay less too." : "Everyone pays the final price.";
    const say = (text: string) => { if (this.shoulder.textContent !== text) this.shoulder.textContent = text; };
    if (this.last && (this.last.part !== part || (running(s, now) && this.last.figure !== this.figure(s, part, mine).text))) { void this.update(this.w.state.get()); return; }
    if (part === "looking" || part === "in" || part === "selling") say(next ? `Falls to ${usd(next.price)} in ${countdown(next.at - now)}` : `As low as it goes. Closes at ${clock(s.closesAt)}`);
    else if (part === "collect") say(mine && back(s, mine) > 0n ? "comes back" : "You took the last one");
    else if (part === "has") say(mine && back(s, mine) > 0n ? "came back" : "what you paid");
    else if (part === "sold" && total(s) > 0n) say(takings(s).got === 0n ? "in all" : s.yeses.some((y) => y.state === "waiting") ? `${usd(takings(s).got)} paid` : "all paid");
    else if (part === "called-off" && s.yeses.length) say(canSettle(s, now) ? "to return" : "returned");
    else if (part === "refunded" || part === "off") say(part === "off" && canSettle(s, now) ? "comes back" : "came back");
    else say("");
  }

  private drawUnder(s: Sale, part: Part, mine: Yes | null, seen: Seen): void {
    const now = this.w.now();
    const by = clock(s.collectBy);
    const eta = seen.walks.get(seen.me ?? "");
    // "10 min" stays lit while they walk, and hands over to "5 min" on the way.
    const said = eta && eta > now ? WALKS.find((m) => m * 60 >= eta - now) : undefined;
    const parts: (Node | null)[] = [];
    const quiet = (key: string, text: string, onclick: () => void) => h("button", { class: key === "off" ? "quiet ends" : "quiet", type: "button", "data-key": key, onclick }, text);
    const line = (...text: (string | Node)[]) => h("p", { class: "line" }, ...text);
    refill(this.told, part === "looking" ? [seen.tell
        ? h("button", { class: "chip on", type: "button", "data-key": "tell", onclick: () => void this.w.forget(s) }, `Telling you at $${bareText(seen.tell.price)}, ${clock(seen.tell.at)}`)
        : nextFall(s, now) ? quiet("tell", "Tell me when", () => this.tell()) : null] : []);
    if (part === "in" || (part === "collect" && now <= s.collectBy)) {
      parts.push(part === "in" ? line(`Pick up at ${s.place} by ${by}. The chat will say when the price stops.`) : line(back(s, mine!) > 0n ? `The price stopped. Pick up at ${s.place} by ${by}, and the rest comes back.` : `You set the price for everybody. Pick up at ${s.place} by ${by}.`),
        h("fieldset", { class: "walk" }, h("legend", null, "Tell the stall how far you are"),
          WALKS.map((m) => h("button", { class: `chip${m === said ? " on" : ""}`, type: "button", "data-key": `walk-${m}`, "aria-pressed": String(m === said), onclick: () => void this.w.walk(m) }, `${m} min`))));
    }
    if (part === "collect") parts.push(now <= s.collectBy ? quiet("nobody", "Nobody there?", () => this.nobody()) : line(`Collecting ended at ${by}. The bunch was kept for you, so it’s paid for.`));
    if (part === "has") parts.push(line(`You paid ${usd(lastPrice(s))}, like everybody.`));
    if (part === "refunded") parts.push(line(s.off ? "The stall called it off." : "You can’t buy from this stall again."));
    if (part === "missed") parts.push(line(s.off ? "Everyone gets everything back." : s.yeses.length === 0 ? "Nobody said yes this time." : `${s.yeses.length} ${s.yeses.length === 1 ? "person" : "people"} paid ${usd(lastPrice(s))}.`));
    if (part === "selling" || part === "sold" || part === "called-off") parts.push(this.people(s, part, seen), h("div", { class: "row" },
      part !== "selling" ? null : s.yeses.length ? quiet("sign", "Show the sign", () => this.go.sign(s)) : quiet("hand", "Sold one in person", () => this.byHand()),
      (part === "selling" || part === "sold") && s.collected === 0 && now <= s.collectBy ? quiet("off", "Call it off", () => this.callOff()) : null));
    if (this.w.stage) parts.push(this.sampleBar(part));
    refill(this.under, parts);
  }

  /** The grower's list: who is in, what they said yes at, and who is on the way. */
  private people(s: Sale, part: Part, seen: Seen): HTMLElement | null {
    if (s.yeses.length === 0) return part === "selling" ? h("p", { class: "line" }, "Whoever scans it can buy.") : null;
    const now = this.w.now();
    const say = (y: Yes) => {
      if (y.state === "collected") return "has them";
      if (y.state === "returned") return "money back";
      const eta = seen.walks.get(y.who);
      if (part !== "selling" && (now > s.collectBy || s.off)) return s.off ? usd(y.paid) : "never came";
      if (eta === undefined) return part === "selling" ? usd(y.paid) : "to come";
      const min = Math.ceil((eta - now) / 60);
      return min > 0 ? `${min} min away` : "should be here";
    };
    const rank = (y: Yes) => (y.state !== "waiting" ? 2 : seen.walks.has(y.who) ? 0 : 1);
    const coins = s.byHand ? `, ${s.byHand} in person` : "";
    const head = part === "selling" ? `${s.yeses.length} paid${coins}` : part === "sold" ? `${s.yeses.filter((y) => y.state !== "returned").length} at ${usd(lastPrice(s))}${coins}` : `${s.yeses.length} were in`;
    return h("section", { class: "people" }, h("h2", null, head),
      h("ul", { class: s.yeses.length > 7 ? "two" : null, style: `--rows:${Math.ceil(s.yeses.length / 2)}` }, [...s.yeses].sort((a, b) => rank(a) - rank(b) || (rank(a) ? 0 : seen.walks.get(a.who)! - seen.walks.get(b.who)!) || a.at - b.at).map((y) => h("li", { class: y.state === "waiting" ? null : "over", data: true }, h("span", null, y.name), h("span", { class: say(y) === "never came" ? "late" : null }, say(y))))),
      seen.noShows ? h("p", { class: "line" }, `${seen.noShows} took money back because nobody was here.`) : null);
  }

  private sampleBar(part: Part): HTMLElement {
    const wren = part === "selling" || part === "sold" || part === "called-off";
    return h("p", { class: "sample" }, 
      part === "in" ? h("button", { class: "quiet", type: "button", "data-key": "play", disabled: this.w.playing, onclick: () => void this.w.play(460) }, "Fast-forward") : null,
      h("button", { class: "quiet", type: "button", "data-key": "swap", onclick: () => void this.w.swap() }, wren ? "Try the buyer’s side" : "Try the seller’s side"));
  }

  // ---------------------------------------------------------------- the sheets

  private get sale(): Sale { return this.w.state.get().sale!; }

  yes(): void {
    const input = h("input", { id: "first-name", type: "text", maxlength: 24, autocomplete: "given-name", value: this.name0, "data-content": true, "data-key": "name" });
    input.addEventListener("input", () => { this.name0 = input.value; });
    input.addEventListener("change", () => { this.sheetChanged(); });
    // The app asks before it gives the name away, so it is asked for here, where it shows.
    if (!this.name0) void this.w.name().then((n) => { if (n && !this.name0) { this.name0 = n; input.value = n; this.sheetChanged(); } }, () => undefined);
    const price = () => priceNow(this.sale, this.w.now());
    this.go.ask({
      name: "yes", title: "Take one bunch", tone: "coral",
      extra: () => h("label", { class: "field", for: "first-name" }, "First name", input),
      rows: () => [
        ["You pay", `${usd(price())} at most, in test money`],
        ["If it ends lower", "The rest comes back"],
        ["Pick up", `${this.sale.place}, by ${clock(this.sale.collectBy)}`],
        ["If you don’t come", "You’ve still paid"],
        ["Anyone can see", "Your first name, price and Polkadot account"],
        ["Who holds it", "No person or company. Fixed rules pay the stall when you collect"],
      ],
      button: () => `Pay ${usd(price())}`,
      key: () => `${price()} ${this.name0.trim()}`,
      call: () => { const c = this.go.contract(); return c && this.name0.trim() ? yesCall(c, this.sale.id, price(), this.name0.trim()) : null; },
      done: () => { void this.w.keepName(this.name0.trim()); if (this.w.stage) setTimeout(() => void this.w.play(1100), 1500); },
    });
  }
  /** Set by the screen's owner: checks the open sheet again. */
  sheetChanged: () => void = () => undefined;

  private collect(): void {
    const s = this.sale, mine = yesOf(s, this.w.state.get().me)!;
    this.go.ask({
      name: "collect", title: "Got your flowers?", tone: "leaf",
      rows: () => [["The stall gets", usd(lastPrice(s))], ["You get back", usd(back(s, mine))], ["Undo", "No"]],
      button: () => "I have them", call: () => collectCall(s.id),
    });
  }
  private nobody(): void {
    const s = this.sale, mine = yesOf(s, this.w.state.get().me)!;
    // Someone was just handed their flowers, so the stall is there and the money waits.
    const open = this.sale.handedAt + THERE;
    this.go.ask(this.w.now() < open ? {
      name: "served", title: "The stall is there",
      rows: () => [["Last served", `At ${clock(this.sale.handedAt)}`], ["Nobody there?", `You can take your money back from ${clock(open)}`]],
    } : {
      name: "nobody", title: "Nobody at the stall?", tone: "leaf",
      rows: () => [["The cost", "You can’t buy from this stall again"], ["Undo", "No"]],
      button: () => `Take back ${usd(mine.paid)}`, call: () => nobodyCall(s.id),
    });
  }
  private byHand(): void {
    const s = this.sale;
    this.go.ask({
      name: "hand", title: "Sold one in person?", tone: "paper",
      rows: () => [["Left on the table", `${left(this.sale)} becomes ${left(this.sale) - 1}`], ...(left(this.sale) === 1 ? [["The price", `Stops at ${usd(priceNow(this.sale, this.w.now()))} for everybody`] as const] : []), ["Undo", "No"]],
      button: () => "Take one off", call: () => byHandCall(s.id),
    });
  }
  private callOff(): void {
    const s = this.sale;
    this.go.ask({
      name: "off", title: s.yeses.length ? "Give everyone their money back?" : "Close the stall?", tone: "paper",
      rows: () => [this.sale.yeses.length ? ["They get back", `All they paid, ${bunches(this.sale.yeses.length)}`] : ["Nobody has paid", "So nothing goes back"], ["Undo", "No"]],
      button: () => "Call it off", call: () => callOffCall(s.id),
      done: () => { if (this.sale.yeses.length) setTimeout(() => this.settle(), 300); },
    });
  }
  private settle(): void {
    const s = this.sale;
    const waiting = s.yeses.filter((y) => y.state === "waiting");
    this.go.ask({
      name: "settle", title: s.off ? "Everyone’s money back" : "Paid for, and never picked up", tone: "leaf",
      rows: () => (s.off
        ? [["Goes to", waiting.map((y) => y.name).join(", ")], ["In all", usd(waiting.reduce((a, y) => a + y.paid, 0n))]]
        : [["The stall gets", usd(lastPrice(s) * BigInt(waiting.length))], ["Kept for", waiting.map((y) => y.name).join(", ")], ["They get back", usd(waiting.reduce((a, y) => a + back(s, y), 0n))]]),
      button: () => (s.off ? (s.grower === this.w.state.get().me ? "Send it back" : "Get it back") : "Take it"), call: () => settleCall(s.id),
    });
  }
  private tell(): void {
    const s = this.sale;
    const falls: { at: number; price: bigint }[] = [];
    for (let f = nextFall(s, this.w.now()); f; f = nextFall(s, f.at)) falls.push(f);
    const shown = falls.length > 9 ? falls.filter((_, i) => i % Math.ceil(falls.length / 9) === 0 || i === falls.length - 1) : falls;
    this.go.ask({
      name: "tell", title: "Pick a price to be told",
      extra: () => h("div", { class: "prices" }, shown.map((f) => h("button", { class: "chip", type: "button", "data-key": `at-${f.at}`, onclick: (e: Event) => void this.setTell(s, f, e.currentTarget as HTMLElement) }, h("b", null, usd(f.price)), ` ${clock(f.at)}`))),
      rows: () => [],
    });
  }
  private async setTell(s: Sale, f: { at: number; price: bigint }, button: HTMLElement): Promise<void> {
    button.classList.add("on");
    if (await this.w.tellAt(s, f.price, f.at)) { this.closeSheet(); return; }
    button.classList.remove("on");
    button.parentElement?.append(h("p", { class: "trouble", role: "alert" }, "Your phone didn’t allow notes. Allow them in the app’s settings."));
  }
  closeSheet: () => void = () => undefined;
}

const bareText = (p: string) => (p.includes(".") ? p : `${p}.00`);
