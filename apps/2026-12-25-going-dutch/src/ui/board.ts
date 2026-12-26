// The board: one row for every set, with what the next person pays at its end. The set in hand opens
// in place, and under its share stand the people who paid for it.

import { cost, covered, freeFrom, isFree, next, now, share as shareAt, type Person, type Post } from "../domain/split.ts";
import { isSoon, keptTill } from "../domain/keep.ts";
import { itemLink } from "../site.ts";
import type { Parcel, Shop } from "../state/shop.ts";
import { calm, el, put, said, STEP } from "./el.ts";
import { day, FREE, kinds, many, priceOf, share, size, trouble, usd } from "./lines.ts";
import { toChainError } from "../chain/errors.ts";
import type { Ask } from "./sheet.ts";

const SAMPLE = "Sample, no real money";

export interface Ways { ask(a: Ask): void; open(id: number | null): void; post(): void }
const FEW = 24;
/** Before you are in, one row of names is enough. */
const ROW = 4;
/** How long what comes back runs along the names. */
const WAVE = 900;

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
  private end = el("p", { class: "end-note" });
  private items = new Map<number, HTMLLIElement>();
  private open: Open | null = null;
  id: number | null = null;

  constructor(shop: Shop, ways: Ways, name: { value: string }) {
    this.shop = shop; this.ways = ways; this.name = name;
    this.el.append(el("header", { class: "top" }, el("h1", {}, "Going Dutch"), this.top), this.note, this.rows, this.end);
  }

  /** Opens one set and shuts the other, moving the rows between the two. */
  show(id: number | null, first = false): void {
    if (id === this.id && !first) return;
    const move = () => { this.id = id; this.open = null; this.update(); };
    const doc = document as Document & { startViewTransition?(f: () => void): unknown };
    if (first || calm() || !doc.startViewTransition) move(); else doc.startViewTransition(move);
  }
  update(): void {
    const { net, why, list, missing } = this.shop.state.get(), { total, ids } = this.shop.waiting();
    put(this.top,
      total > 0n ? el("button", { type: "button", class: "chip", "data-key": "take", onclick: () => this.take(ids, total) }, `Collect ${usd(total, "down")}`) : null,
      net === "ready" && list.length > 0 ? el("button", { type: "button", class: "link", "data-key": "post", onclick: () => this.ways.post() }, "Post yours") : null);
    const none = this.shop.sample && (this.id === null || net !== "ready" || list.length === 0 || missing.includes(this.id));
    put(this.end, net === "ready" && list.length > 0 ? el("span", {}, "Need something else? Ask for it in Chats.") : null, none ? el("span", {}, SAMPLE) : null);
    const lost = this.id !== null && missing.includes(this.id);
    put(this.note,
      net === "offline" ? plain(null, why?.code === "no-host" ? "Not in the app" : "No connection", why?.code === "no-host" ? "Open this link in the Polkadot app." : "The sets need one.", el("button", { type: "button", class: "go", "data-key": "again", onclick: () => this.shop.again() }, "Try again"))
      : lost ? el("p", { role: "status" }, "There’s no set at that link. Here are the others.")
      : net === "ready" && list.length === 0 ? plain("./sets/harbor-boats.webp", "Made something with AI?", "Post it, and the people who use it pay your AI bill together.", el("button", { type: "button", class: "go", onclick: () => this.ways.post() }, "Post yours"))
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
    const inside = this.shop.isIn(p.id) || this.shop.isMine(p), sum = isFree(p) ? `${usd(cost(p))}, paid by ${p.count}` : p.count < p.first ? `${usd(cost(p))} ÷ ${p.first}, ${p.count} in` : `${usd(cost(p))} ÷ ${inside ? p.count : p.count + 1}`;
    const parcel = this.shop.state.get().parcels[p.id];
    return el("button", { type: "button", class: "line", "data-key": `set-${p.id}`, "aria-expanded": "false", onclick: () => this.ways.open(p.id) },
      el("span", { class: "thumb" }, parcel?.front ? el("img", { src: parcel.tile ?? parcel.front.picture, alt: "", decoding: "async" }) : null),
      el("span", { class: "what" }, el("b", { "data-content": true }, p.title), el("small", {}, this.shop.isMine(p) ? `Yours, ${sum}` : inside ? `You’re in, ${sum}` : isFree(p) || p.count < p.first ? sum : `${sum} people`)),
      el("span", { class: "end" }, inside && !isFree(p) ? share(now(p)) : priceOf(p)));
  }
  private take(ids: number[], total: bigint): void {
    const { list, standing } = this.shop.state.get();
    this.ways.ask({
      title: `Collect ${usd(total, "down")}`,
      rows: ids.map((id) => { const p = list.find((x) => x.id === id)!, s = standing[id]!; return [p.title, `${usd(s.paid - shareAt(p, p.count) - s.taken, "down")}, from ${many(p.count - 1, "other")}`] as const; }),
      yes: `Collect ${usd(total, "down")}`, quick: true, call: () => this.shop.collect(ids), done: () => this.shop.moved(null),
    });
  }
  /** The count that opens the sample: the whole cost, and how it falls as people come in. */
  play(done: () => void): void { if (this.open) this.open.play(done); else done(); }
  ready(): Promise<unknown> { return Promise.all([...this.el.querySelectorAll("img")].map((i) => i.decode().catch(() => undefined))); }
}

/** The dark card with one thing to say and one thing to press. */
const plain = (picture: string | null, title: string, text: string, act: HTMLElement): HTMLElement => el("div", { class: picture ? "card" : "card bare" }, picture ? el("div", { class: "pic" }, el("img", { src: picture, alt: "24 small boats, as an example" })) : null, el("div", { class: "side" }, el("div", { class: "name", role: picture ? null : "alert" }, el("h2", {}, title), el("p", {}, text)), el("div", { class: "act" }, act)));

// ---------------------------------------------------------------- the open row

class Open {
  readonly el = el("article", { class: "open" });
  private card = el("div", { class: "card" });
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
  private facts = el("div", { class: "facts" });
  private why = el("p", { class: "why" });
  private foot = el("nav", { class: "foot", "aria-label": "More" });
  private all = false;
  private said: { text: string; bad?: boolean } | null = null;
  private counting: number | null = null;
  private shown: bigint | null = null;
  private each = el("span");
  private eachWas: bigint | null = null;
  private seen: Set<string> | null = null;

  constructor(shop: Shop, ways: Ways, name: { value: string }, id: number) {
    this.shop = shop; this.ways = ways; this.name = name; this.id = id;
    const shut = el("button", { type: "button", class: "shut", "aria-label": "Close", "data-key": "shut", onclick: () => ways.open(null) });
    this.el.append(
      this.card, el("div", { class: "people" }, this.none, this.heads, this.list), el("div", { class: "more" }, this.facts, this.foot));
    this.card.append(this.pic, el("div", { class: "side" }, this.head, shut, el("div", { class: "cost-now" }, this.big, this.sum), this.why, this.act, shop.sample ? el("p", { class: "small" }, SAMPLE) : null));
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
    const { parcels, people: all, standing, until, now: time } = this.shop.state.get(), parcel = parcels[p.id], s = this.now(p, all[p.id] ?? []);
    const inside = this.shop.isIn(p.id), free = isFree(p), even = p.count >= p.first || this.counting !== null, back = standing[p.id];
    const gone = parcel?.file === "gone", goes = until[p.id], soon = !gone && (inside || this.mine) && goes !== undefined && isSoon(goes, time);
    const warn = p.doubts * 4 >= p.count && p.doubts > 0 && !gone && !inside && !this.mine;
    this.card.classList.toggle("bare", gone);
    this.card.classList.toggle("warn", warn);
    put(this.pic, gone ? null : this.picture(p, parcel));
    put(this.head, el("h2", { "data-content": true }, p.title), el("p", { "data-content": true }, `${p.what}, by ${p.by}`));
    if (gone) { this.shown = null; this.big.textContent = "Gone"; } else this.count(s.big);
    put(this.sum, gone ? null : [el("p", {}, `${usd(cost(p))} AI bill`), el("p", {}, free ? `paid by ${s.of}` : `÷ ${many(s.of, "person", "people")}`)]);
    const pays = next(p), got = back ? back.paid - now(p) : 0n, wait = back ? got - back.taken : 0n;
    put(this.why, this.counting !== null ? " " : gone ? `Nobody kept the files up.${free || p.closed ? "" : inside || this.mine ? " No one new can join, so no more money comes back." : " No one new can join."}`
      : warn ? `Careful: ${p.doubts} of ${p.count} who paid say it isn’t what was shown.`
      : soon ? `The files go on ${day(goes)}${free || p.closed ? "." : ", and then no one new can join."}`
      : free ? "Anyone can have it now." : p.closed ? "This set has ended. Nobody new can join."
      : this.mine ? (even ? `Your ${usd(cost(p))} is paid back.` : `${p.count} of the first ${p.first} are in. They pay you back.`)
      : inside && wait > 0n ? `${usd(wait, "down")} has come back to you. Collect it above.` : inside && got > 0n ? `${usd(got, "down")} has come back to you so far.`
      : inside ? "Chats tells you when money comes back." : even ? "Part comes back as others join." : `${p.count} of the first ${p.first} are in. They pay ${p.by} back.`);
    put(this.act, this.said ? el("p", { role: this.said.bad ? "alert" : "status" }, this.said.text) : null, this.button(p, parcel, free || inside), soon ? el("button", { type: "button", class: "go more-time", "data-key": "keep", onclick: () => void this.keep() }, `Keep them till ${day(keptTill(time))}`) : null);
    this.names(p, s, inside);
    put(this.facts, this.details(p, parcel, inside, back?.doubts ?? false, soon));
    put(this.foot, el("button", { type: "button", class: "link", "data-key": "copy", hidden: this.mine, onclick: () => void this.copy() }, "Copy the link"),
      this.mine && !p.closed ? el("button", { type: "button", class: "link", "data-key": "close", onclick: () => this.close() }, "End this set") : null);
  }

  private picture(p: Post, x: Parcel | undefined): HTMLElement {
    if (x?.front) return el("img", { src: x.front.picture, alt: `${p.what}: the picture ${p.by} posted`, decoding: "async" });
    const gone = x?.file === "unreachable" ? "The picture can’t be reached right now." : x?.file === "odd" ? "This isn’t a set. Leave it alone." : "";
    return el("p", {}, gone);
  }
  private button(p: Post, x: Parcel | undefined, has: boolean): HTMLElement {
    const no = x !== undefined && (x.file === "gone" || x.file === "odd");
    if (this.mine) return el("button", { type: "button", class: "go", "data-key": "act", onclick: () => void this.copy() }, "Copy the link");
    if (has) return el("button", { type: "button", class: "go", "data-key": "act", disabled: no, onclick: () => void this.get() }, "Download");
    if (p.closed) return el("button", { type: "button", class: "go", "data-key": "act", disabled: true }, `${p.by} ended this`);
    return el("button", { type: "button", class: "go", "data-key": "act", disabled: no, onclick: () => this.join() }, no ? "Nothing to get" : `Download for ${share(next(p))}`);
  }

  /** The share, counting down when it falls. */
  private count(to: bigint | null): void {
    const from = this.shown;
    this.shown = to;
    if (to === null) { this.big.textContent = "Free"; return; }
    if (from === null || from === to || calm() || this.counting !== null) { this.big.textContent = share(to); return; }
    this.roll(from, to, (v) => { if (this.shown === to) this.big.textContent = share(v); }, STEP);
  }
  /** One sum running down to another. */
  private roll(from: bigint, to: bigint, show: (v: bigint) => void, ms: number): void {
    const began = performance.now();
    show(from);
    const step = (t: number) => {
      const k = Math.min(1, Math.max(0, t - began) / ms), e = 1 - (1 - k) ** 2;
      show(k === 1 ? to : from + (((to - from) * BigInt(Math.round(e * 1000))) / 1000n));
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  private names(p: Post, s: Sum, inside: boolean): void {
    const me = this.shop.state.get().me, most = inside || this.mine ? FEW : ROW, few = this.all || s.names.length <= most + 1 ? s.names : s.names.slice(0, most), each = this.counting !== null ? s.big : p.count === 0 ? null : now(p);
    this.heads.hidden = s.names.length === 0;
    put(this.heads, el("span", {}, many(s.names.length, "person", "people")), this.each);
    const was = this.eachWas, say = (v: bigint) => `paid ${v < 1_000_000n ? usd(v) : share(v)} each`;
    this.eachWas = each;
    if (each === null) this.each.textContent = "";
    else if (was === null || was <= each || calm() || this.counting !== null) this.each.textContent = say(each);
    else this.roll(was, each, (v) => { this.each.textContent = say(v); }, WAVE);
    put(this.none, s.names.length === 0 ? el("p", { class: "none" }, this.mine ? "Nobody yet. Send the link to someone who’d use it." : `Nobody yet. The first ${p.first} pay ${p.by} back.`) : null);
    const more = few.length < s.names.length ? el("button", { type: "button", class: "link", "data-key": "all", "aria-label": `Show ${s.names.length - few.length} more`, onclick: () => { this.all = true; this.update(); } }, `+${s.names.length - few.length}`) : null;
    const fresh = this.seen, before = new Map([...this.list.children].map((x) => [(x as HTMLElement).dataset.who, x]));
    this.list.replaceChildren(...few.map((x) => {
      const row = (before.get(x.who) as HTMLElement | undefined) ?? el("li", { "data-who": x.who, "data-content": true }), own = x.who === me && inside;
      row.classList.toggle("you", own);
      row.classList.toggle("long", x.name.length > 7);
      if (row.firstChild?.textContent !== x.name) row.textContent = x.name;
      return row;
    }), ...(more ? [el("li", {}, more)] : []));
    this.seen = new Set(s.names.map((x) => x.who));
    if (fresh && !calm()) {
      const added = few.filter((x) => !fresh.has(x.who)).length;
      if (added > 0) this.drop(added, was !== null && each !== null && was > each ? usd(was - each, "down") : "");
    }
  }
  /** The newest names arrive, and then what each brought back runs along the others, one by one. */
  private drop(n: number, brings: string): void {
    const easing = getComputedStyle(document.documentElement).getPropertyValue("--spring") || "ease-out", rows = ([...this.list.children] as HTMLElement[]).filter((x) => x.dataset.who), gap = Math.min(70, WAVE / rows.length);
    rows.forEach((x, i) => {
      x.getAnimations({ subtree: true }).forEach((a) => a.cancel());
      if (i < n) x.animate([{ scale: ".6", opacity: 0 }, { scale: "1", opacity: 1 }], { duration: this.counting === null ? STEP : 200, easing });
      else if (brings && this.counting === null) {
        const tag = el("i", { class: "back", "aria-hidden": "true" }, `+${brings}`);
        x.append(tag);
        const when = { duration: 700, delay: STEP / 2 + (i - n) * gap };
        x.animate([{}, { color: "transparent", offset: .1 }, { color: "transparent", offset: .88 }, {}], when); // the name makes room
        tag.animate([{ opacity: 0 }, { opacity: 1, offset: .12 }, { opacity: 1, offset: .74 }, { opacity: 0, offset: .88 }, { opacity: 0 }], { ...when, fill: "both" }).finished.catch(() => undefined).finally(() => tag.remove());
      }
    });
  }

  private details(p: Post, x: Parcel | undefined, inside: boolean, doubts: boolean, soon: boolean): HTMLElement[] {
    const fold = (key: string, k: string, v: Node | string, ...body: (Node | string | null | Node[])[]) => { const was = this.facts.querySelector<HTMLDetailsElement>(`details[data-key="${key}"]`)?.open; return el("details", { "data-key": key, open: was ?? false, ontoggle: (e) => { if ((e.target as Element).isConnected) this.update(); } }, el("summary", { "data-key": `fold-${key}` }, el("span", {}, k), typeof v === "string" ? el("span", {}, v) : v), was ? el("div", {}, ...body) : null); };
    const { until, now: time } = this.shop.state.get(), goes = until[p.id], files = x?.front?.files ?? [], left = freeFrom(p) - p.count, short = p.bill.length <= 34;
    return [
      files.length ? fold("inside", "Inside", kinds(files.map((f) => f.name)), el("p", {}, `${size(x!.size)}, posted ${day(p.at)}.`), el("p", { "data-content": true }, ...files.flatMap((f, i) => [el("span", { class: "file" }, i < files.length - 1 ? `${f.name},` : f.name), " "]))) : null,
      x?.file === "gone" ? null : fold("stay", "Files stay till", goes ? el("span", { "data-content": true }, day(goes)) : "no answer yet", el("p", {}, p.closed || isFree(p) ? "Then they go, unless someone keeps them up. That takes one yes in the app, and gives them two weeks." : "Everyone who joins keeps them up, for two weeks from that day. If no one joins, anyone who’s in can."),
        (inside || this.mine || isFree(p)) && !soon ? el("button", { type: "button", class: "link", "data-key": "keep", onclick: () => void this.keep() }, `Keep them till ${day(keptTill(time))}`) : null),
      fold("may", "Terms", "any use", el("p", {}, "A game, a film, a print, even to sell. Just don’t sell the files by themselves.")),
      fold("cost", "Bill", short ? el("span", { "data-content": true }, p.bill) : "", short ? null : el("p", { "data-content": true }, `${p.bill}.`), el("p", {}, this.mine ? "Your own figure. You never get more than this back." : `${p.by}’s own figure. Nobody ever pays ${p.by} more than this.`)),
      isFree(p) || x?.file === "gone" || p.closed ? null : fold("falls", "When it’s free", `after ${many(left, "more person", "more people")}`, el("p", {}, `Once it’s down to ${FREE} each, anyone can have it. Whoever paid more gets the difference back.`)),
      p.doubts > 0 || inside ? fold("doubt", "Something wrong?", p.doubts ? `${p.doubts} of ${p.count} say so` : "warn others", inside ? [el("p", {}, "If the files aren’t what the picture shows, say so. Everyone will see how many did."), el("button", { type: "button", class: "link", "data-key": "say", onclick: () => this.doubt(!doubts) }, doubts ? "Take it back" : "Say so")] : el("p", {}, "They have the files, and say these aren’t what the picture shows.")) : null,
    ].filter((n): n is HTMLDetailsElement => n !== null);
  }

  // ------------------------------------------------------------ what each tap does

  private get post(): Post { return this.shop.find(this.id)!; }
  private join(): void {
    const p = this.post;
    const pays = next(p), even = p.count >= p.first, { parcels, until, now: time } = this.shop.state.get(), x = parcels[p.id], due = this.shop.due(p.id), till = day(due ? keptTill(time) : until[p.id]!);
    let kept = true;
    this.ways.ask({
      title: `Get ${p.title}`,
      name: { value: this.name.value, keep: (v) => { this.name.value = v; } },
      rows: [
        ["You pay", `${share(pays)}, in test money`],
        ["Who splits it", even ? `Polkadot, so ${p.by} can’t keep it` : `Polkadot, not ${p.by}`],
        ["Who gets it", even ? `The ${p.count} in, ${usd(now(p) - pays, "down")} each` : `${p.by}, until ${usd(cost(p))} is covered`],
        ["When others join", even ? "Part of yours comes back" : `After ${p.first}, part returns`],
        ["You get", `${x?.front ? many(x.front.files.length, "file") : "The files"}, up till ${till}`],
        ...(due ? [["In the app", "Yes to keep them up, then yes to pay"] as const] : []),
        ["Public", "Your account, this name"],
        ["Undo", "No"],
      ],
      yes: `Pay ${share(pays)}`,
      first: () => this.shop.fetch(p.id),
      ...(due ? { before: async () => { kept = await this.shop.keepUp(p.id); } } : {}),
      call: () => this.shop.join(this.shop.find(p.id) ?? p, this.name.value),
      done: async () => { await this.shop.keepName(this.name.value); this.said = kept ? null : { text: "The files couldn’t be kept up longer, so download them today." }; await this.shop.moved(p.id); },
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
  /** Whoever has the files can store them again, for two weeks from now. */
  private async keep(): Promise<void> {
    this.said = { text: "Storing the files again." };
    this.update();
    try { await this.shop.renew(this.id); this.said = { text: `The files stay till ${day(this.shop.state.get().until[this.id]!)}.` }; }
    catch (e) { const f = toChainError(e); this.said = { text: trouble(f.failure, f.sent), bad: true }; }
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
    this.ways.ask({ title: `End ${p.title}?`, rows: [["New people", "Can’t get it any more"], ["The people in", "Keep the files"], ["Your money", "Stays yours"], ["Undo", "No"]], yes: "End it", grave: true, call: () => this.shop.close(p.id), done: () => this.shop.moved(p.id) });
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
