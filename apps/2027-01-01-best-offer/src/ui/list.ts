// A seller's things, or a person's own: each one a strip of its own color with the thing on it.

import type { Listed } from "../chain/bestoffer.ts";
import { COLORS, type Poster } from "../domain/poster.ts";
import { money } from "../domain/say.ts";
import { signTime } from "../domain/when.ts";
import { breakName } from "../domain/fit.ts";
import { el, put, said } from "./el.ts";
import { go, quiet, share, type Ctx } from "./parts.ts";
import { frame } from "./stage.ts";
import { measure } from "./text.ts";

const state = (l: Listed["lot"], now: number, me: string | null): string => {
  switch (l.state) {
    case "selling": return now >= l.opensAt ? "Open now" : `${l.seller === me ? "Opens" : "Offer until"}\n${signTime(l.opensAt, now)}`;
    case "sold": case "missed": return l.buyer === me ? `Yours for ${money(l.price)}` : `Sold for ${money(l.price)}`;
    case "asked": return l.buyer === me ? "Still want it?" : "It fell through";
    case "done": return l.paid === l.price ? `Sold for ${money(l.price)}` : "It fell through";
    case "unsold": return "Nobody bought it";
    default: return "Called off";
  }
};

/** The picture at about the size it is shown, so that thin things like strings stay whole. */
async function small(b: Blob): Promise<Blob> {
  try {
    const full = await createImageBitmap(b), h = Math.min(full.height, Math.round((frame().wide ? 620 : 330) * frame().u * Math.min(devicePixelRatio, 2)));
    const bit = await createImageBitmap(b, { resizeHeight: h, resizeWidth: Math.round((full.width * h) / full.height), resizeQuality: "high" });
    const c = document.createElement("canvas");
    [c.width, c.height] = [bit.width, bit.height];
    c.getContext("2d")!.drawImage(bit, 0, 0);
    return await new Promise((r) => c.toBlob((x) => r(x ?? b), "image/png"));
  } catch { return b; }
}
/** What is still for sale comes first, the soonest on top. */
const soonest = (all: readonly Listed[], now: number): Listed[] => {
  const rank = ({ lot: l }: Listed) => (l.state === "selling" && now < l.opensAt ? l.opensAt : Infinity);
  return [...all].sort((a, b) => (rank(a) === rank(b) ? b.id - a.id : rank(a) - rank(b)));
};

export class ListPage {
  readonly el = el("section", { class: "list" });
  private ctx: Ctx;
  private posters = new Map<string, Poster | null>();
  private urls = new Map<string, string>();
  private copied = false;
  private asking = new Set<string>();

  constructor(ctx: Ctx) { this.ctx = ctx; }

  draw(title: string, groups: readonly { name: string; list: readonly Listed[] }[], sell: boolean): void {
    const { me, now } = this.ctx.w.state.get();
    const full = groups.filter((g) => g.list.length), one = full.length === 1 && full[0]!.name;
    put(this.el, el("div", { class: "head" }, el("h1", { class: "sign", "data-content": !sell }, one || title), sell && me && groups[0]!.list.length ? quiet(this.copied ? "Link copied" : "Share all", "shareall", () => void share(this.ctx.linkTo(me), "For sale").then((c) => { this.copied = c; this.ctx.draw(); })) : null),
      full.map((g) => [g.name && !one ? el("h2", {}, g.name) : null, el("div", { class: "strips" }, soonest(g.list, now).map((x) => this.strip(x, now, me, this.most(g.list))))]),
      sell ? go("Sell something", "sell", () => this.ctx.go({ at: "new" })) : null);
    for (const g of groups) for (const x of g.list) void this.fetch(x.lot.poster);
  }
  private async fetch(d: string): Promise<void> {
    if (this.asking.has(d)) return;
    this.asking.add(d);
    const p = await this.ctx.w.poster(d);
    this.posters.set(d, p);
    if (p?.image) this.urls.set(d, URL.createObjectURL(await small(new Blob([p.image as Uint8Array<ArrayBuffer>]))));
    this.ctx.draw();
  }
  /** One size for every name in a row, so they line up: the one the longest leaves room for. */
  private most(list: readonly Listed[]): number {
    const { wide, w } = frame();
    return Math.min(...list.map(({ lot: l }) => {
      const tall = (this.posters.get(l.poster)?.picture?.outline.ratio ?? 1) < 0.5, room = wide ? w / Math.min(list.length, 3) - (tall ? 250 : 64) : 210;
      return room / Math.max(...breakName(l.name, measure, 2).map(measure));
    }));
  }
  private strip(x: Listed, now: number, me: string | null, most: number): HTMLElement {
    const { lot: l } = x, p = this.posters.get(l.poster), url = this.urls.get(l.poster), o = p?.picture?.outline;
    const { wide, u } = frame(), lines = breakName(l.name, measure, 2), tall = (o?.ratio ?? 1) < 0.5, size = Math.min(wide ? 112 : 62, most);
    return el("button", { type: "button", class: `strip ${p?.picture && !p.picture.cut ? "has-photo" : ""}`, "data-key": `lot-${x.id}`, style: `--bar:${COLORS[p?.color ?? "lime"]}`, onclick: () => this.ctx.go({ at: "lot", id: x.id }) },
      url && o ? el("img", { src: url, alt: "", style: `aspect-ratio:${o.ratio}`, class: tall ? "tall" : null }) : null,
      el("span", { class: "name", style: `font-size:${(size * u).toFixed(1)}px` }, lines.map((t) => el("span", {}, said(t)))),
      el("span", { class: "when" }, state(l, now, me).split("\n").map((t) => el("span", {}, said(t)))));
  }
}
