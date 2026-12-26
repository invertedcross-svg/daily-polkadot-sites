// The board: one row for every set, with what the next person pays at its end. The set in hand opens
// in place, and under its share stand the people who paid for it.

import { cost, covered, freeFrom, isFree, next, now, share as shareAt, type Person, type Post } from "../domain/split.ts";
import { itemLink } from "../site.ts";
import type { Parcel, Shop } from "../state/shop.ts";
import { calm, el, put, said, STEP } from "./el.ts";
import { FREE, many, priceOf, share, size, trouble, usd } from "./lines.ts";
import { toChainError } from "../chain/errors.ts";
import type { Ask } from "./sheet.ts";

export interface Ways { ask(a: Ask): void; open(id: number | null): void; post(): void }
const FEW = 5;

/** What the open row shows at one moment. While the opening count runs, `of` is smaller than the truth. */
interface Sum { big: bigint | null; of: number; names: Person[] }

export class Board {
  readonly el = el("main", { class: "board" });
  private shop: Shop;
  private ways: Ways;
  private name: { value: string };
  private rows = el("ol", { class: "rows" });
  private top = el("div", { class: "tools" });
  private note = el("div", { class: "note" });
  private items = new Map<number, HTMLLIElement>();
  private open: Open | null = null;
  id: number | null = null;

  constructor(shop: Shop, ways: Ways, name: { value: string }) {
    this.shop = shop; this.ways = ways; this.name = name;
    this.el.append(el("header", { class: "top" }, el("h1", {}, "Going Dutch"), this.top), this.note, this.rows);
  }

  /** Opens one set and shuts the other, moving the rows between the two. */
  show(id: number | null, first = false): void {
    if (id === this.id && !first) return;
    const move = () => { this.id = id; this.open = null; this.update(); };
    const doc = document as Document & { startViewTransition?(f: () => void): unknown };
    if (first || calm() || !doc.startViewTransition) move(); else doc.startViewTransition(move);
  }
  update(): void {
    const { net, list, missing } = this.shop.state.get(), { total, ids } = this.shop.waiting();
    put(this.top,
      total > 0n ? el("button", { type: "button", class: "chip", "data-key": "take", onclick: () => this.take(ids, total) }, `Take ${usd(total, "down")}`) : null,
      el("button", { type: "button", class: "link", "data-key": "post", onclick: () => this.ways.post() }, "Post a set"));
    const lost = this.id !== null && missing.includes(this.id);
    put(this.note,
      net === "offline" ? [el("p", { role: "alert" }, "No signal. Your files and your money are safe."), el("button", { type: "button", class: "go", "data-key": "again", onclick: () => this.shop.again() }, "Try again")]
      : lost ? el("p", { role: "status" }, "There’s no set at that link. Here are the others.")
      : net === "ready" && list.length === 0 ? [el("p", {}, "Made something with AI? Post it, and the people who use it split what it cost you."), el("button", { type: "button", class: "go", onclick: () => this.ways.post() }, "Post the first set")]
      : net === "looking" && list.length === 0 ? el("p", { role: "status" }, "Looking.") : null);
    if (net === "offline") { this.rows.replaceChildren(); this.items.clear(); this.open = null; return; }
    for (const [id, li] of this.items) if (!list.some((p) => p.id === id)) { li.remove(); this.items.delete(id); }
    list.forEach((p, i) => {
      let li = this.items.get(p.id);
      if (!li) { li = el("li", { style: `view-transition-name:set-${p.id}` }); this.items.set(p.id, li); }
      if (this.rows.children[i] !== li) this.rows.insertBefore(li, this.rows.children[i] ?? null);
      li.className = p.id === this.id ? "is-open" : "";
      if (p.id === this.id) {
        if (!this.open) { this.open = new Open(this.shop, this.ways, this.name, p.id); li.replaceChildren(this.open.el); }
        this.open.update();
      } else put(li, this.line(p));
    });
  }
  private line(p: Post): HTMLElement {
    const parcel = this.shop.state.get().parcels[p.id], inside = this.shop.isIn(p.id) || this.shop.isMine(p);
    return el("button", { type: "button", class: "line", "data-key": `set-${p.id}`, "aria-expanded": "false", onclick: () => this.ways.open(p.id) },
      el("span", { class: "thumb" }, parcel?.front ? el("img", { src: parcel.front.picture, alt: "", decoding: "async" }) : null),
      el("span", { class: "what" }, el("b", { "data-content": true }, p.title), el("small", {}, inside ? (this.shop.isMine(p) ? "Yours" : "You’re in") : isFree(p) ? `${p.count} paid for it` : p.count >= p.first ? `${p.count} in` : `${p.count} of ${p.first} in`)),
      el("span", { class: "cost" }, usd(cost(p))),
      el("span", { class: "end" }, inside && !isFree(p) ? share(now(p)) : priceOf(p)));
  }
  private take(ids: number[], total: bigint): void {
    const { list, standing } = this.shop.state.get();
    this.ways.ask({
      title: `Take ${usd(total, "down")}`,
      rows: ids.map((id) => { const p = list.find((x) => x.id === id)!, s = standing[id]!; return [p.title, `${usd(s.paid - shareAt(p, p.count) - s.taken, "down")}, from ${many(p.count - 1, "other")}`] as const; }),
      yes: `Take ${usd(total, "down")}`, quick: true, call: () => this.shop.collect(ids), done: () => this.shop.moved(null),
    });
  }
  /** The count that opens the sample: the whole cost, and how it falls as people come in. */
  play(done: () => void): void { if (this.open) this.open.play(done); else done(); }
  ready(): Promise<unknown> { return Promise.all([...this.el.querySelectorAll("img")].map((i) => i.decode().catch(() => undefined))); }
}

// ---------------------------------------------------------------- the open row

class Open {
  readonly el = el("article", { class: "open" });
  private shop: Shop;
  private ways: Ways;
  private name: { value: string };
  private id: number;
  private pic = el("div", { class: "pic" });
  private head = el("div", { class: "name" });
  private sum = el("div", { class: "sum" });
  private big = el("p", { class: "big" });
  private act = el("div", { class: "act" });
  private none = el("div");
  private heads = el("p", { class: "heads" });
  private list = el("ol", { class: "in" });
  private rest = el("div");
  private facts = el("div", { class: "facts" });
  private why = el("p", { class: "why" });
  private foot = el("nav", { class: "foot", "aria-label": "More" });
  private all = false;
  private said: { text: string; bad?: boolean } | null = null;
  private counting: number | null = null;
  private shown: bigint | null = null;
  private seen: Set<string> | null = null;

  constructor(shop: Shop, ways: Ways, name: { value: string }, id: number) {
    this.shop = shop; this.ways = ways; this.name = name; this.id = id;
    const shut = el("button", { type: "button", class: "shut", "aria-label": "Close", "data-key": "shut", onclick: () => ways.open(null) });
    this.el.append(
      el("div", { class: "card" }, this.pic, el("div", { class: "side" }, this.head, shut, el("div", { class: "cost-now" }, this.big, this.sum), this.act, this.why)),
      el("div", { class: "people" }, this.none, this.heads, this.list, this.rest), el("div", { class: "more" }, this.facts, this.foot));
  }
  private get mine(): boolean { const p = this.shop.find(this.id); return !!p && this.shop.isMine(p); }

  private now(p: Post, people: Person[]): Sum {
    if (this.counting !== null) return { big: shareAt({ ask: cost(p), first: 1 }, this.counting), of: this.counting, names: people.slice(Math.max(0, people.length - this.counting + 1)) };
    const inside = this.shop.isIn(p.id) || this.mine;
    if (isFree(p)) return { big: null, of: p.count, names: people };
    if (p.count < p.first) return { big: p.ask, of: p.first, names: people };
    return inside ? { big: now(p), of: p.count, names: people } : { big: next(p), of: p.count + 1, names: people };
  }

  update(): void {
    const p = this.shop.find(this.id);
    if (!p) return;
    const { parcels, people: all, standing } = this.shop.state.get(), parcel = parcels[p.id], s = this.now(p, all[p.id] ?? []);
    const inside = this.shop.isIn(p.id), free = isFree(p), even = p.count >= p.first || this.counting !== null, back = standing[p.id];
    put(this.pic, this.picture(p, parcel));
    put(this.head, el("h2", { "data-content": true }, p.title), el("p", { "data-content": true }, `${p.what}, by ${p.by}`));
    this.count(s.big);
    put(this.sum,
      el("p", {}, `${usd(cost(p))} AI bill`),
      el("p", {}, free ? `paid by ${s.of}` : `÷ ${many(s.of, "person", "people")}`));
    const pays = next(p);
    put(this.why, this.counting !== null ? " " : free ? `At ${FREE} each it opened for everyone.` : p.closed ? "Nobody new can join."
      : !even ? `${p.count} in, ${p.first - p.count} to go. ${this.mine ? "You get" : `${p.by} gets`} it until then.`
      : inside || this.mine ? "It falls each time someone joins." : `The ${p.count} in get ${usd(now(p) - pays, "down")} back each.`);
    put(this.act, this.said ? el("p", { role: this.said.bad ? "alert" : "status" }, this.said.text) : null, this.button(p, parcel, free || inside));
    this.names(p, s, inside);
    put(this.facts, this.details(p, parcel, inside, back?.doubts ?? false));
    put(this.foot, el("button", { type: "button", class: "link", "data-key": "copy", onclick: () => void this.copy() }, "Copy link"),
      this.mine && !p.closed ? el("button", { type: "button", class: "link", "data-key": "close", onclick: () => this.close() }, "Close it") : null,
      this.shop.sample ? el("small", {}, "A sample, no real money.") : null);
  }

  private picture(p: Post, x: Parcel | undefined): HTMLElement {
    if (x?.front) return el("img", { src: x.front.picture, alt: `${p.what}: the picture ${p.by} posted`, decoding: "async" });
    const gone = x?.file === "gone" ? "These files are gone from the network. Whoever has them can post them again." : x?.file === "unreachable" ? "The picture can’t be reached right now." : x?.file === "odd" ? "This isn’t a set. Leave it alone." : "";
    return el("p", {}, gone);
  }
  private button(p: Post, x: Parcel | undefined, has: boolean): HTMLElement {
    const no = x !== undefined && (x.file === "gone" || x.file === "odd");
    if (this.mine) return el("button", { type: "button", class: "go", "data-key": "act", onclick: () => void this.copy() }, "Copy the link");
    if (has) return el("button", { type: "button", class: "go", "data-key": "act", disabled: no, onclick: () => void this.get() }, "Get the files");
    if (p.closed) return el("button", { type: "button", class: "go", "data-key": "act", disabled: true }, `${p.by} closed this`);
    return el("button", { type: "button", class: "go", "data-key": "act", disabled: no, onclick: () => this.join() }, no ? "Files are gone" : `Join for ${share(next(p))}`);
  }

  /** The share, counting down when it falls. */
  private count(to: bigint | null): void {
    const from = this.shown;
    this.shown = to;
    if (to === null) { this.big.textContent = "Free"; return; }
    if (from === null || from === to || calm() || this.counting !== null) { this.big.textContent = share(to); return; }
    const began = performance.now();
    const step = (t: number) => {
      if (this.shown !== to) return;
      const k = Math.min(1, (t - began) / STEP), e = 1 - (1 - k) ** 3;
      this.big.textContent = share(from + (((to - from) * BigInt(Math.round(e * 1000))) / 1000n));
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  private names(p: Post, s: Sum, inside: boolean): void {
    const me = this.shop.state.get().me, few = this.all || s.names.length <= FEW + 1 ? s.names : s.names.slice(0, FEW), each = this.counting !== null ? s.big : p.count === 0 ? null : now(p);
    const { standing } = this.shop.state.get(), mine = standing[p.id];
    this.heads.hidden = s.names.length === 0;
    put(this.heads, el("span", {}, `${s.names.length} in`), el("span", {}, "each has paid"));
    put(this.none, s.names.length === 0 ? el("p", { class: "none" }, this.mine ? "Nobody yet. Send the link to someone who’d use it." : `Nobody yet. The first ${p.first} pay ${p.by} back.`) : null);
    put(this.rest, few.length < s.names.length ? el("button", { type: "button", class: "link", "data-key": "all", onclick: () => { this.all = true; this.update(); } }, `${s.names.length - few.length} more`) : null);
    const fresh = this.seen, before = new Map([...this.list.children].map((x) => [(x as HTMLElement).dataset.who, x]));
    this.list.replaceChildren(...few.map((x) => {
      const row = (before.get(x.who) as HTMLElement | undefined) ?? el("li", { "data-who": x.who }), own = x.who === me && inside, got = own && mine ? mine.paid - now(p) : 0n;
      row.classList.toggle("you", own);
      put(row, el("span", { "data-content": true }, x.name), own && got > 0n ? el("em", {}, `${usd(got, "down")} came back`) : null, el("span", {}, each === null ? "" : share(each)));
      return row;
    }));
    this.seen = new Set(s.names.map((x) => x.who));
    if (fresh && !calm()) {
      const added = few.filter((x) => !fresh.has(x.who)).length;
      if (added > 0) this.drop(added);
    }
  }
  /** The newest names drop in, and the rest make room. */
  private drop(n: number): void {
    const h = 44 * n;
    [...this.list.children].forEach((x, i) => {
      x.getAnimations().forEach((a) => a.cancel());
      x.animate(i < n ? [{ transform: `translateY(${-h}px)`, opacity: 0 }, { transform: "none", opacity: 1 }] : [{ transform: `translateY(${-h}px)` }, { transform: "none" }], { duration: this.counting === null ? STEP : 200, easing: getComputedStyle(document.documentElement).getPropertyValue("--spring") || "ease-out" });
    });
  }

  private details(p: Post, x: Parcel | undefined, inside: boolean, doubts: boolean): HTMLElement[] {
    const fold = (key: string, k: string, v: string, ...body: (Node | string | null)[]) => { const was = this.facts.querySelector<HTMLDetailsElement>(`details[data-key="${key}"]`)?.open; return el("details", { "data-key": key, open: was ?? false, ontoggle: (e) => { if ((e.target as Element).isConnected) this.update(); } }, el("summary", { "data-key": `fold-${key}` }, el("span", {}, k), el("span", {}, v)), el("div", {}, ...body)); };
    const files = x?.front?.files ?? [], left = freeFrom(p) - p.count;
    return [
      fold("cost", "What it cost", usd(cost(p)), el("p", { "data-content": true }, p.bill), el("p", {}, `${p.by}’s own figure, and never paid more than that.${this.mine || p.count < p.first ? ` ${usd(covered(p))} of it is back.` : ""}`)),
      files.length ? fold("inside", "What’s inside", `${many(files.length, "file")}, ${size(x!.size)}`, !this.facts.querySelector('details[data-key="inside"][open]') ? null : el("div", { class: "files", tabindex: 0, role: "region", "aria-label": "The files" }, el("ul", { "data-content": true }, files.map((f) => el("li", {}, el("span", {}, f.name), el("span", {}, size(f.size))))))) : null,
      fold("may", "What you may do", "Use it in anything", el("p", {}, "Sold or free. Just don’t sell the files by themselves.")),
      isFree(p) ? null : fold("falls", "When it’s free", `${many(left, "person", "people")} from now`, el("p", {}, `At ${FREE} each it opens for everyone. Whoever paid more gets the difference back.`)),
      p.doubts > 0 || inside ? fold("doubt", "Not what was shown?", p.doubts ? `${p.doubts} of ${p.count} say so` : "Nobody says so", inside ? el("button", { type: "button", class: "link", "data-key": "say", onclick: () => this.doubt(!doubts) }, doubts ? "Take it back" : "Say so") : el("p", {}, "Only people who have the files can say this.")) : null,
    ].filter((n): n is HTMLDetailsElement => n !== null);
  }

  // ------------------------------------------------------------ what each tap does

  private get post(): Post { return this.shop.find(this.id)!; }
  private join(): void {
    const p = this.post;
    const pays = next(p), even = p.count >= p.first, x = this.shop.state.get().parcels[p.id];
    this.ways.ask({
      title: `Join ${p.title}`,
      name: { value: this.name.value, keep: (v) => { this.name.value = v; } },
      rows: [
        ["You pay", `${share(pays)}, in test money`],
        ["Who gets it", even ? `The ${p.count} in, ${usd(now(p) - pays, "down")} each` : `${p.by}, until ${usd(cost(p))} is covered`],
        ["When others join", "Part of yours comes back"],
        ["You get", x?.front ? `${many(x.front.files.length, "file")}, ${size(x.size)}, right away` : "The files, right away"],
        ["Everyone can see", "This name, your account and what you paid"],
        ["Undo", "No"],
      ],
      yes: `Pay ${share(pays)}`,
      first: () => this.shop.fetch(p.id),
      call: () => this.shop.join(this.shop.find(p.id) ?? p, this.name.value),
      done: async () => { await this.shop.keepName(this.name.value); this.said = null; await this.shop.moved(p.id); },
    });
  }
  private async get(): Promise<void> {
    const p = this.post;
    this.said = { text: "Fetching the files." };
    this.update();
    try {
      const zip = await this.shop.files(p.id), url = URL.createObjectURL(new Blob([zip], { type: "application/zip" }));
      const a = el("a", { href: url, download: `${p.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "set"}.zip` });
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
      this.said = { text: `Saved as ${a.download}.` };
    } catch (e) { this.said = { text: trouble(toChainError(e).failure), bad: true }; }
    this.update();
  }
  private async copy(): Promise<void> {
    const link = itemLink("set", this.id);
    try { await navigator.clipboard.writeText(link); this.said = { text: "Link copied." }; } catch { this.said = { text: link }; }
    this.update();
    setTimeout(() => { if (this.said?.text === "Link copied.") { this.said = null; this.update(); } }, 2500);
  }
  private doubt(on: boolean): void {
    const p = this.post;
    this.ways.ask({ title: on ? "Not what was shown" : "Take it back", rows: [["Everyone sees", "One more person says so"]], yes: "Say so", quick: true, call: () => this.shop.doubt(p.id, on), done: () => this.shop.moved(p.id) });
  }
  private close(): void {
    const p = this.post;
    this.ways.ask({ title: `Close ${p.title}?`, rows: [["New people", "Can’t join any more"], ["The people in", "Keep the files, and what’s waiting for them"], ["Undo", "No"]], yes: "Close it", call: () => this.shop.close(p.id), done: () => this.shop.moved(p.id) });
  }

  // ------------------------------------------------------------ the opening count

  /** From the whole cost for one, down to what the next person pays. Any touch ends it. */
  play(done: () => void): void {
    const p = this.shop.find(this.id);
    if (!p || p.count < p.first) { done(); return; }
    let timer = 0;
    const end = () => { clearTimeout(timer); removeEventListener("pointerdown", end, true); removeEventListener("keydown", end, true); this.counting = null; this.update(); done(); };
    addEventListener("pointerdown", end, true);
    addEventListener("keydown", end, true);
    this.seen = null;
    this.counting = 1;
    this.update();
    const step = () => { const n = this.counting! + 1; if (n > p.count) { end(); return; } this.counting = n; this.update(); timer = window.setTimeout(step, n < 4 ? 520 : 230); };
    timer = window.setTimeout(step, 900);
  }
}
