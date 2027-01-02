// The poster itself: the name, a full-width bar for each offer, and the thing in front of both. Each
// bar is one shut offer: a dollar sign, a black block where the number is, and when it came.

import { inOrder, type Offer, type Seen } from "../domain/lot.ts";
import { onDesktop, onPhone, plain, type Outline } from "../domain/fit.ts";
import { COLORS, type Color, type Poster } from "../domain/poster.ts";
import { money } from "../domain/say.ts";
import { stamp } from "../domain/when.ts";
import { calm, el, put, said } from "./el.ts";
import { measure, middle } from "./text.ts";

/** Units across and down, and the size of one unit in px. */
export interface Frame { wide: boolean; w: number; h: number; u: number }
export const PANEL = 400;
const ROWS = 8, STEP = 90;
/** Where the bars start, and how far apart they are. */
export const BARS = { phone: { top: 318, each: 28 }, wide: { top: 402 } } as const;

export function frame(): Frame {
  const vw = document.documentElement.clientWidth, vh = innerHeight, wide = vw >= 900;
  const u = wide ? Math.min(1.7, Math.max(0.72, Math.min(vw / 1280, vh / 800))) : Math.min(1.6, vw / 390);
  return { wide, u, w: vw / u, h: Math.max(wide ? 800 : 0, vh / u) };
}

interface Row { amount: bigint | null; text: string; data?: boolean; mark?: "best" | "blank" | "yours" | "stuck"; key: string }
export interface Shown { offers: readonly Offer[]; seen: readonly Seen[] | null; best: number; me: string | null }

export class Stage {
  readonly el: HTMLElement;
  private name = el("h1", { class: "name" });
  private bars = el("ol", { class: "bars" });
  private img = el("img", { class: "thing", alt: "", decoding: "sync" });
  private url = "";
  private outline: Outline = plain(1);
  private cut = true;
  private title = "";
  private opening = 0;
  private timer = 0;
  private was: readonly Seen[] | null | undefined = undefined;
  /** Runs when the last number is out. */
  onOpen: () => void = () => undefined;

  constructor() { this.el = el("div", { class: "stage" }, this.bars, this.name, this.img); }

  /** Resolves when the picture is ready to paint. */
  async set(title: string, p: Poster | null): Promise<void> {
    this.title = title;
    const { picture, image } = p ?? { picture: null, image: null };
    if (picture && image) {
      [this.outline, this.cut] = [picture.outline, picture.cut];
      const next = URL.createObjectURL(new Blob([image as Uint8Array<ArrayBuffer>]));
      this.img.src = next;
      this.img.alt = title;
      if (this.url) URL.revokeObjectURL(this.url);
      this.url = next;
      await this.img.decode().catch(() => undefined);
    }
    this.img.hidden = !picture;
    this.img.classList.toggle("is-photo", !this.cut);
    this.fit();
  }
  fit(f: Frame = frame()): void {
    if (!this.title) return;
    const none = this.img.hidden;
    const o = none ? { ratio: 1, left: [1], right: [0] } : this.outline;
    const last = BARS.phone.top + ROWS * BARS.phone.each;
    const p = f.wide ? onDesktop(this.title, measure, o, f.w, f.h, BARS.wide, f.w - PANEL, this.cut || none) : onPhone(this.title, measure, o, { top: BARS.phone.top, bottom: last }, this.cut || none);
    const px = (n: number) => `${(n * f.u).toFixed(2)}px`;
    this.name.style.fontSize = px(p.size);
    this.name.style.wordSpacing = `${p.gap}em`;
    this.name.setAttribute("data-content", "");
    put(this.name, p.lines.map((l, i) => el("span", { style: `top:${px(p.baselines[i]! - middle() * p.size)};left:${px((f.wide ? 30 : 15) - bearing(l) * p.size)}` }, l, i < p.lines.length - 1 ? " " : "")));
    const t = p.thing;
    // The poster's edge trims the thing: the box ends there, and shows the picture from its left.
    const x = t.x + (f.wide ? 0 : f.w - 390);
    this.img.style.cssText = `left:${px(x)};top:${px(t.y)};width:${px(Math.min(t.w, f.w - x))};height:${px(t.h)}`;
  }

  /** Draws the bars. When the numbers have just come out, they turn over one after another, lowest first. */
  draw(s: Shown): void {
    const fresh = this.was === null && s.seen !== null && s.seen.length > 0;
    this.was = s.seen;
    if (fresh && !calm()) {
      clearInterval(this.timer);
      this.opening = 1;
      const n = s.seen!.length;
      this.timer = window.setInterval(() => { this.opening++; if (this.opening > n + 1) { clearInterval(this.timer); this.opening = 0; this.onOpen(); } this.paint(s); }, STEP);
    }
    this.paint(s);
  }
  get busy(): boolean { return this.opening > 0; }

  private paint(s: Shown): void {
    put(this.bars, rowsOf(s, this.opening).map((r) => el("li", { class: r.mark ?? null, "data-key": r.key },
      r.mark === "blank" ? null : [el("span", { class: "sum" }, r.key === "more" ? null : r.amount === null ? ["$", el("i", { role: "img", "aria-label": "shut" })] : said(money(r.amount))), r.data ? said(r.text) : el("span", {}, r.text)])));
  }
}
/** The empty space a face leaves before a first letter, so every name hangs on the same line. */
const bearing = (line: string): number => (/^[A-Z]/.test(line) ? 0.018 : 0.03);

function rowsOf(s: Shown, opening: number): Row[] {
  let rows: Row[];
  if (s.seen && !opening) {
    const order = inOrder(s.seen);
    rows = order.map((x) => ({
      amount: x.amount, key: String(x.place), data: x.amount !== null, text: x.amount === null ? "Won’t open" : x.who === s.me ? "You" : x.name || stamp(x.at),
      ...(x.place === s.best ? { mark: "best" as const } : x.amount === null ? { mark: "stuck" as const } : {}),
    }));
    if (rows.length > ROWS) rows = [{ amount: null, key: "more", text: `${rows.length - ROWS + 1} lower` }, ...rows.slice(rows.length - ROWS + 1)];
  } else {
    // While they turn over, each stays where it is.
    const out = new Map((s.seen ? inOrder(s.seen) : []).slice(0, Math.max(0, opening - 1)).map((x) => [x.place, x.amount]));
    rows = s.offers.map((o, i) => ({ amount: out.get(i + 1) ?? null, key: String(i + 1), data: o.who !== s.me, text: o.who === s.me ? "Yours" : stamp(o.at), ...(o.who === s.me ? { mark: "yours" as const } : {}) }));
    rows.sort((a, b) => s.offers[Number(a.key) - 1]!.at - s.offers[Number(b.key) - 1]!.at);
    if (rows.length > ROWS) rows = [{ amount: null, key: "more", text: `${rows.length - ROWS + 1} earlier` }, ...rows.slice(rows.length - ROWS + 1)];
  }
  while (rows.length < ROWS) rows[s.seen && !opening ? "unshift" : "push"]({ amount: null, text: "", mark: "blank", key: `b${rows.length}` });
  return rows;
}
export const colorOf = (c: Color | undefined): string => COLORS[c ?? "lime"];
