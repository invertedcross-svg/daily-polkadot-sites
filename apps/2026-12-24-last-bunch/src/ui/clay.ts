// The price, rolled from clay. Each figure was modeled in 3D and lit ahead of time (clay/), at five
// heights from tall to pressed flat. This draws them on one canvas: the whole number large, the
// cents at its shoulder, and it moves only when the price or a thumb does.

import plan from "./clay.json" with { type: "json" };
import { still } from "./h.ts";

/** Width, height, baseline, left edge and advance in px, and px per unit of figure size. */
type Piece = { w: number; h: number; base: number; left: number; adv: number; tall: number; ppu: number };
const PIECES = plan as Record<string, Piece>;
const LEVELS = [0, 25, 50, 75, 100] as const;

const cache = new Map<string, Promise<HTMLImageElement>>();
const ready = new Map<string, HTMLImageElement>();
function load(key: string): Promise<HTMLImageElement> {
  let p = cache.get(key);
  if (!p) {
    p = (async () => {
      const img = new Image();
      img.src = `./clay/${key}.webp`;
      await img.decode();
      ready.set(key, img);
      return img;
    })();
    cache.set(key, p);
    p.catch(() => cache.delete(key));
  }
  return p;
}

export type Tint = "coral" | "leaf";
export interface Figure {
  /** "8.00", or "?" */
  text: string;
  /** 1 stands tall, 0 is pressed flat. */
  height: number;
  tint: Tint;
}
interface Placed { key: string; x: number; y: number; size: number }
/** `first` is the figure a thumb is pressed into. */
interface Row { glyphs: Placed[]; first: Placed | null; width: number; tall: number; shoulder: number; cents: number }

const GAP = 0.17;
const CENTS = 0.43;
const DOLLAR = 0.37;

/** Where each piece goes, in units: x to the right, y up from the line the number stands on. */
function lay(f: Figure): Row {
  const level = LEVELS[Math.round(Math.min(1, Math.max(0, f.height)) * 4)];
  const key = (c: string) => (c === "?" ? "c-ask" : f.tint === "leaf" ? `g-${c}` : `c${level}-${c}`);
  const [whole, cents = ""] = f.text.split(".");
  const glyphs: Placed[] = [];
  // The ink starts at 0. A roll of clay is as wide on each side of its line.
  let x = cents ? 0 : 0.1, tall = 0, first: Placed | null = null;
  for (const c of whole) tall = Math.max(tall, PIECES[key(c)]?.tall ?? 0);
  if (cents) {
    // Without its sign, 8.00 beside a countdown reads as a time.
    const sign = f.tint === "leaf" ? "g-dollar" : "c-dollar", p = PIECES[sign];
    glyphs.push({ key: sign, x: 0.03, y: tall - p.tall * DOLLAR - 0.02, size: DOLLAR });
    // 1 and 7 reach out to the left at the height of the sign.
    x = p.adv * DOLLAR + (/^[17]/.test(whole) ? 0.24 : 0.1);
  }
  // The arm of a 4 reaches out on both sides, so it stands a little further off.
  let before = "";
  for (const c of whole) { const p = PIECES[key(c)]; if (!p) continue; if (before && (c === "4" || before === "4")) x += 0.1; before = c; const at = { key: key(c), x, y: 0, size: 1 }; first ??= at; glyphs.push(at); x += p.adv + GAP; }
  const shoulder = x + 0.08;
  x = shoulder;
  let was = "";
  for (const c of cents) {
    // The second 0 of 00 was rolled by itself: no two pieces carry the same thumbprint.
    const twin = `${key(c)}b`, own = c === was && twin in PIECES ? twin : key(c), p = PIECES[own];
    was = c;
    if (!p) continue;
    glyphs.push({ key: own, x, y: tall - p.tall * CENTS, size: CENTS });
    x += (p.adv + GAP) * CENTS;
  }
  return { glyphs, first, width: x, tall, shoulder, cents: cents ? tall * CENTS : 0 };
}

/** A spring that passes its mark by 6% and settles in `ms`. */
function spring(t: number, ms: number): number {
  const s = Math.min(1, t / ms) * 4;
  return t >= ms ? 1 : 1 - Math.exp(-s) * (Math.cos(s * 1.117) + 0.895 * Math.sin(s * 1.117));
}
const SAG = 0.17;
const FLATTEN = 120, RISE = 380, RELEASE = 420, PRESS = 80;

export class Clay {
  readonly el: HTMLCanvasElement;
  private now: { fig: Figure; set: Row } | null = null;
  private next: { fig: Figure; set: Row } | null = null;
  private back: { fig: Figure; set: Row; since: number } | null = null;
  private mark: { since: number } | null = null;
  private changed = -1e9;
  /** The next price has its pieces and its drop has begun. */
  private dropping = false;
  private released = -1e9;
  private pressed = -1e9;
  private down = false;
  private frame = 0;
  private place: { scale: number; x: number; line: number } = { scale: 1, x: 0, line: 0 };
  /** The canvas is as high as a number this tall needs, so the button stays put while the price falls. 0 for the number itself. */
  least = 0;
  private slump = 0;
  private sunk = 0;
  /** 0 when the price is fresh, 1 when it is about to fall: the clay sinks under its own weight as the time runs out. */
  set sag(v: number) {
    const s = still() ? 0 : Math.round(Math.min(1, Math.max(0, v)) * 60) / 60;
    if (s === this.slump) return;
    if (s < this.slump) this.sunk = this.slump; // it falls from where it had sunk to
    this.slump = s;
    if (!this.frame && s > 0) this.paint();
  }
  /** The margin every line of the screen keeps, px. */
  edge = 16;
  /** px kept free to the right of the whole number, for the button that stands there on a wide screen. */
  side = 0;
  /** Room for the shadow under the number, in units: less when a button stands right below. */
  foot = 0.34;
  /** Called when the shoulder moves, so words can sit under the cents. px. */
  onPlace: (at: { x: number; y: number; w: number; h: number; line: number }) => void = () => undefined;

  constructor() {
    this.el = document.createElement("canvas");
    this.el.setAttribute("aria-hidden", "true");
    new ResizeObserver(() => { this.measure(); this.paint(); }).observe(this.el);
  }

  /** Shows a price once its pieces have arrived. With `drop`, the old one is flattened and the next springs up. */
  async show(fig: Figure, drop = false): Promise<void> {
    if (this.now && same((this.next ?? this.now).fig, fig)) return;
    const set = lay(fig);
    this.next = { fig, set };
    await Promise.all(set.glyphs.map((g) => load(g.key)));
    if (this.next?.fig !== fig) return; // a newer price overtook this one
    if (!drop || still() || !this.now) { this.now = this.next; this.next = null; this.dropping = false; this.changed = -1e9; this.measure(); this.paint(); return; }
    this.changed = performance.now();
    this.dropping = true;
    this.run();
  }

  /** The money that comes back, in green under the cents. null takes it away. */
  async change(text: string | null, spring = false): Promise<void> {
    if (text === (this.back?.fig.text ?? null)) return;
    if (text === null) { this.back = null; this.paint(); return; }
    const fig: Figure = { text, height: 0.3, tint: "leaf" };
    const set = lay(fig);
    await Promise.all(set.glyphs.map((g) => load(g.key)));
    this.back = { fig, set, since: spring && !still() ? performance.now() : -1e9 };
    this.run();
  }

  /** Your own thumb, in yellow, where you said yes. */
  async thumb(on: boolean, press = false): Promise<void> {
    if (!on) { this.mark = null; this.paint(); return; }
    if (this.mark) return;
    await load("m");
    this.mark = { since: press && !still() ? performance.now() : -1e9 };
    this.run();
  }

  /** Tells the page again where the shoulder is, after the box around the canvas was rebuilt. */
  replace(): void { this.measure(); this.paint(); }

  press(on: boolean): void {
    if (on === this.down || still()) return;
    this.down = on;
    if (on) this.pressed = performance.now(); else this.released = performance.now();
    this.run();
  }

  /** Fetches the pieces of a price that is about to be needed. */
  prepare(fig: Figure): void { for (const g of lay(fig).glyphs) load(g.key).catch(() => undefined); }

  private measure(): void {
    if (!this.now) return;
    const { set } = this.now;
    const w = this.el.clientWidth;
    this.el.style.height = "";
    // The ink of the cents ends on the same margin as the button under them.
    const wide = Math.min((w - 2 * this.edge) / (set.width - GAP * CENTS), (w - this.edge - this.side) / set.shoulder);
    if (w) this.el.style.height = `${Math.min(this.el.clientHeight, Math.ceil(wide * (Math.max(set.tall, this.least) + this.foot + 0.28) + 8))}px`;
    const hh = this.el.clientHeight;
    if (!w || !hh) return;
    const dpr = Math.min(2, devicePixelRatio || 1);
    const [cw, ch] = [Math.round(w * dpr), Math.round(hh * dpr)];
    if (this.el.width !== cw || this.el.height !== ch) { this.el.width = cw; this.el.height = ch; }
    const s = set;
    const scale = Math.min(wide, (hh - 8) / (s.tall + this.foot + 0.28));
    this.place = { scale, x: this.edge, line: hh - this.foot * scale };
    const x = this.place.x + (s.shoulder - 0.03) * scale;
    this.onPlace({ x: Math.round(x), y: Math.round(this.place.line - (s.tall - s.cents - 0.2) * scale), w: Math.round(w - x), h: Math.round(hh - (this.place.line - (s.tall - s.cents - 0.2) * scale)), line: Math.round(this.place.line) });
  }

  private run(): void {
    if (this.frame) return;
    const step = () => { this.frame = 0; if (this.paint()) this.frame = requestAnimationFrame(step); };
    step();
  }

  /** Draws one frame. True while something still moves. */
  private paint(): boolean {
    const t = performance.now();
    const g = this.el.getContext("2d");
    if (!g || !this.now) return false;
    let tall = 1, busy = false;
    const since = t - this.changed;
    if (this.dropping && this.next && since >= FLATTEN) { this.now = this.next; this.next = null; this.dropping = false; this.measure(); }
    if (since < FLATTEN + RISE) {
      tall = since < FLATTEN ? 1 - 0.86 * (since / FLATTEN) ** 2 : 0.14 + 0.86 * spring(since - FLATTEN, RISE);
      busy = true;
    }
    tall *= 1 - SAG * (this.dropping ? this.sunk : this.slump);
    if (this.down) { tall *= 1 - 0.12 * Math.min(1, (t - this.pressed) / PRESS); busy ||= t - this.pressed < PRESS; }
    else if (t - this.released < RELEASE) { tall *= 0.88 + 0.12 * spring(t - this.released, RELEASE); busy = true; }
    const dpr = this.el.width / (this.el.clientWidth || 1);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, this.el.clientWidth, this.el.clientHeight);
    g.imageSmoothingQuality = "high";
    const { scale, x, line } = this.place;
    this.draw(g, this.now.set, x, line, scale, tall);
    if (this.mark) {
      const p = PIECES.m, img = ready.get("m"), age = t - this.mark.since;
      const at = this.now.set.first, first = at && PIECES[at.key];
      if (img && at && first) {
        const pop = age < RISE ? 1.5 - 0.5 * spring(age, RISE) : 1;
        busy ||= age < RISE;
        const k = (scale * 0.84 * pop) / p.ppu;
        const [cx, cy] = [x + (at.x + first.adv * 0.52) * scale, line - first.tall * 0.52 * scale * tall];
        const lying = 0.3 + 0.7 * Math.min(1, tall); // it tips over with the figure it is pressed into
        g.drawImage(img, cx - (p.w * k) / 2, cy - (p.h * k * lying) / 2, p.w * k, p.h * k * lying);
      }
    }
    if (this.back) {
      const age = t - this.back.since, s = this.now.set, b = this.back.set;
      const room = { w: this.el.clientWidth - (x + (s.shoulder + 0.02) * scale), h: (s.tall - s.cents) * scale };
      const k = Math.min((room.w - this.edge) / b.width, (room.h - 66) / b.tall);
      this.draw(g, b, x + (s.shoulder - 0.02) * scale, line - 38, k, // its caption stands under it
         age < RISE ? spring(age, RISE) : 1);
      busy ||= age < RISE;
    }
    return busy;
  }

  private draw(g: CanvasRenderingContext2D, set: Row, x: number, line: number, scale: number, tall: number): void {
    const wide = 1 + (1 - tall) * 0.12; // clay that is pressed down goes outward
    for (const p of set.glyphs) {
      const m = PIECES[p.key], img = ready.get(p.key);
      if (!m || !img) continue;
      const k = (scale * p.size) / m.ppu;
      const mid = x + (p.x + (m.adv * p.size) / 2) * scale;
      const w = m.w * k * wide;
      g.drawImage(img, mid - ((m.left + (m.adv * m.ppu) / 2) / m.w) * w, line - p.y * scale * tall - m.base * k * tall, w, m.h * k * tall);
    }
  }
}

const same = (a: Figure, b: Figure) => a.text === b.text && a.tint === b.tint && a.height === b.height;
