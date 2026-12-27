// The two lines and the bar: one clock seen from both sides. White is the caller's money, dark is the
// seller's, on every screen and for whoever is looking. Every step in the lines is one whole minute,
// because only whole minutes count. The figures under them are cut where the money is.

import { costOf, lasts } from "../domain/meter.ts";
import { money, minutes, NB } from "../domain/words.ts";
import { fill, h, still } from "./h.ts";

export interface View {
  rate: bigint; free: number; limit: bigint;
  /** Whole minutes on the clock. */
  minute: number;
  /** Where the line stands between two minutes, for a clock that is running. */
  exact?: number;
  /** Over the lines, each in its line's color: what one side put in, and what the other gets. */
  from: string; to: string;
  /** Under the two sums. */
  dark: string; white: string;
  /** The sums when they are not the clock's: a seller may end it for less. */
  paid?: bigint;
  /** Minutes at which the clock stands still. Lines past it are thin, because nobody has said yes to them. */
  until?: number;
  /** In the space the lines leave on the right: who can end it. */
  note?: string;
  /** Nothing has started: the lines alone say how it will go. */
  waiting?: boolean;
  /** Only the price is told: no clock on the lines. With `until`, they break off there. */
  still?: boolean;
  /** It's over: the two sums have parted. */
  parted?: boolean;
}

const POINTS = 240;
const EASE = (t: number) => 1 - (1 - t) ** 3;
const MOVE = 200;
/** Minutes between two figures on the scale. */
const stepOf = (span: number): number => [5, 10, 20, 30, 60, 120, 240].find((n) => span / n <= 5.5) ?? 600;

export class Instrument {
  readonly el: HTMLElement;
  private canvas = h("canvas", { "aria-hidden": "true" });
  private plot = h("div", { class: "plot" });
  private ends = h("div", { class: "ends" });
  private scale = h("div", { class: "scale", "aria-hidden": "true" });
  private grip = h("div", { class: "grip" });
  private white = h("div", { class: "white" });
  private dark = h("div", { class: "dark", "aria-hidden": "true" });
  private note = h("p", { class: "note" });
  /** Blue, from the minute down to where the money splits: the two are seldom level. */
  private join = h("div", { class: "join", "aria-hidden": "true" });
  /** The sum of a block that is too narrow for it. */
  private loose = h("p", { class: "loose", "aria-hidden": "true" });
  private bar = h("div", { class: "bar" }, this.white, this.dark, this.loose, this.join);
  private v: View | null = null;
  private shape: number[] = [];
  private from: number[] = [];
  private began = 0;
  private frame = 0;
  private move: ((n: number) => void) | null;

  /** `move` is called when the person drags the clock. Without it the line only shows where it is. */
  constructor(move: ((n: number) => void) | null = null, /** A control in the space the lines leave on the left. */ inside: HTMLElement | null = null) {
    this.move = move;
    this.plot.append(this.canvas, this.scale, this.grip, this.note);
    if (inside) { inside.addEventListener("pointerdown", (e) => e.stopPropagation()); this.plot.append(inside); }
    this.el = h("section", { class: "instrument", "aria-label": "The money, minute by minute" }, this.ends, this.plot, this.bar);
    new ResizeObserver(() => this.draw()).observe(this.canvas);
    if (move) this.listen();
  }

  private listen(): void {
    const { plot, grip } = this;
    grip.tabIndex = 0;
    grip.setAttribute("role", "slider");
    grip.setAttribute("aria-label", "Minutes");
    grip.dataset.key = "grip";
    plot.classList.add("drags");
    const at = (e: PointerEvent) => { const r = plot.getBoundingClientRect(); this.to(Math.round(((e.clientX - r.left) / r.width) * this.span())); };
    plot.addEventListener("pointerdown", (e) => { plot.setPointerCapture(e.pointerId); at(e); });
    plot.addEventListener("pointermove", (e) => { if (plot.hasPointerCapture(e.pointerId)) at(e); });
    grip.addEventListener("keydown", (e) => {
      const by = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 5, PageDown: -5 }[e.key];
      const n = by ? this.v!.minute + by : e.key === "Home" ? 0 : e.key === "End" ? this.span() : null;
      if (n === null) return;
      e.preventDefault();
      this.to(n);
    });
  }
  private to(n: number): void {
    const next = Math.max(0, Math.min(lasts(this.v!), n));
    if (next !== this.v!.minute) this.move?.(next);
  }
  /** The scale runs one minute past the end, so the end is on it. */
  private span(): number { return lasts(this.v!) + 1; }

  set(v: View): void {
    const old = this.v;
    this.v = v;
    const total = lasts(v), span = total + 1, cost = v.paid ?? costOf(v, v.minute), at = Math.min(v.exact ?? v.minute, total) / span;
    this.shape = Array.from({ length: POINTS + 1 }, (_, i) => Number(costOf(v, Math.min(total, Math.floor((i / POINTS) * span + 1e-9))) * 10_000n / v.limit) / 10_000);
    this.from = old && !still() && (old.rate !== v.rate || old.free !== v.free || old.limit !== v.limit) ? this.now() : this.shape;
    if (this.from !== this.shape) this.began = performance.now();

    this.ends.hidden = v.from === "";
    fill(this.ends, h("span", null, v.from), h("span", null, v.to));
    this.el.classList.toggle("waiting", v.waiting === true);
    // From the start to the stop the lines keep their height, so nothing jumps when the clock does.
    this.el.classList.toggle("steady", v.exact !== undefined || v.parted === true || (v.waiting === true && !v.still));
    this.el.classList.toggle("over", v.parted === true);
    const step = stepOf(span), half = this.move ? 50 : 34;
    // A figure half behind the minute's flag reads as another figure: it steps aside.
    const wide = this.plot.clientWidth || 350, flag = v.waiting || v.parted ? -1 : Math.max(half / wide, Math.min(1 - half / wide, at));
    fill(this.scale, Array.from({ length: Math.floor(span / step) + 1 }, (_, i) => h("span", { style: `left:${(i * step / span) * 100}%`, class: Math.abs(i * step / span - flag) < (half + 14) / wide ? "off" : i * step / span > 0.97 && "end" }, i === 0 && flag < 0 ? `0${NB}min` : i * step)));
    this.plot.style.setProperty("--at", String(at));
    fill(this.note, v.note ?? null);
    // Out of the way while the clock is over it.
    this.note.classList.toggle("off", at > 0.68);
    fill(this.grip, `${this.move ? `if${NB}` : ""}${v.minute}${NB}min`);
    if (this.move) {
      this.grip.setAttribute("aria-valuemin", "0");
      this.grip.setAttribute("aria-valuemax", String(total));
      this.grip.setAttribute("aria-valuenow", String(v.minute));
      this.grip.setAttribute("aria-valuetext", `${minutes(v.minute)}: ${money(cost)} ${v.dark}, ${money(v.limit - cost)} ${v.white}`);
    }
    const [paid, back] = [money(cost), money(v.limit - cost)];
    fill(this.white, h("p", null, h("b", null, paid), h("span", null, v.dark)), h("p", null, h("b", null, back), h("span", null, v.white)));
    // The same figures in the other color, shown only where the dark side reaches (style.css, .dark).
    fill(this.dark, h("i", { "data-f": paid, "data-l": v.dark }), h("i", { "data-f": back, "data-l": v.white }));
    const long = paid.length + back.length > 9, share = Number((cost * 10_000n) / v.limit) / 100;
    const parted = v.parted === true;
    this.bar.style.setProperty("--cut", `${share}%`);
    this.bar.style.setProperty("--at", String(at));
    this.join.style.setProperty("--from", String(Math.min(at, share / 100)));
    this.join.style.setProperty("--wide", String(Math.abs(at - share / 100)));
    this.join.classList.toggle("left", at > share / 100);
    // A block too narrow for its own sum has it beside it, on the ground. Both blocks give way alike, so they stay true to each other.
    const need = ((long ? 150 : 124) / wide) * 100, tight = ((long ? 133 : 112) / wide) * 100, small = !parted ? "" : 100 - share < tight ? "back" : share < tight ? "paid" : "", k = small ? 1 - need / 100 : 1;
    this.bar.classList.toggle("slim-back", small === "back");
    this.bar.classList.toggle("slim-paid", small === "paid");
    this.bar.style.setProperty("--dark", small ? `${share * k}%` : `calc(${share}% - 9px)`);
    this.bar.style.setProperty("--white", small ? `${(100 - share) * k}%` : `calc(${100 - share}% - 9px)`);
    fill(this.loose, small && h("b", null, small === "back" ? back : paid), small && h("span", null, small === "back" ? v.white : v.dark));
    this.bar.classList.toggle("long", long);
    this.bar.classList.toggle("parted", parted);
    // The moment it stops, and not when an old call is opened: the minute's line comes down and parts them.
    if (parted && old && !old.parted) this.bar.classList.add("just");
    this.draw();
  }

  /** The shape as drawn at this moment, part of the way from the last one. */
  private now(line = 0): number[] {
    const t = this.from === this.shape ? 1 : EASE(Math.max(0, Math.min(1, (performance.now() - this.began - line * MOVE) / MOVE)));
    return t >= 1 ? this.shape : this.shape.map((y, i) => (this.from[i] ?? y) + (y - (this.from[i] ?? y)) * t);
  }

  private draw(): void {
    cancelAnimationFrame(this.frame);
    this.frame = requestAnimationFrame(() => this.paint());
  }
  private paint(): void {
    const { v, canvas } = this;
    if (!v || !canvas.clientWidth) return;
    // The canvas is wider than the lines, so a pen at either end is whole.
    const over = 10, w = canvas.clientWidth - over * 2, height = canvas.clientHeight, dpr = Math.min(2, devicePixelRatio || 1);
    if (canvas.width !== Math.round(canvas.clientWidth * dpr)) canvas.width = Math.round(canvas.clientWidth * dpr);
    if (canvas.height !== Math.round(height * dpr)) canvas.height = Math.round(height * dpr);
    const g = canvas.getContext("2d")!, css = getComputedStyle(canvas);
    const [yours, theirs, now] = ["--yours", "--theirs", "--now"].map((n) => css.getPropertyValue(n).trim()) as [string, string, string];
    g.setTransform(dpr, 0, 0, dpr, over * dpr, 0);
    g.clearRect(-over, 0, w + over * 2, height);
    const span = this.span(), tick = 14, thick = 6, top = 15, deep = height - tick - 11 - top, step = stepOf(span);
    // Where the two sums are equal the lines lie side by side, so both can be seen.
    const beside = (down: boolean, share: number) => (Math.abs(share - 0.5) > 1e-3 ? 0 : down ? -thick / 2 : thick / 2);
    const x = (m: number) => (m / span) * w;

    // The scale: a mark for each minute, or for each five when minutes would touch.
    const every = w / span >= 6 ? 1 : w / (span / 5) >= 6 ? 5 : 30;
    g.fillStyle = yours;
    for (let m = 0; m <= span; m += every) g.fillRect(x(m) - 1, height - tick, 2, m % step === 0 ? tick : tick / 2);

    // Past where it stopped, or where the caller has said yes to, nothing is drawn as if it happened.
    const solid = v.until === undefined ? span : v.exact ?? v.minute;
    const line = (shape: number[], down: boolean, color: string) => {
      const y = (i: number) => top + beside(down, shape[i]!) + deep * (down ? shape[i]! : 1 - shape[i]!);
      for (const [a, b, width] of [[0, solid, thick], [solid, v.until ?? span, 3]] as const) {
        if (b <= a) continue;
        g.save();
        g.beginPath();
        g.rect(x(a), 0, x(b) - x(a) + (b >= span ? 0 : width === thick ? thick / 2 : -1.5), height);
        g.clip();
        g.beginPath();
        for (let i = 0; i <= POINTS; i++) {
          // A step stands on its minute, not on the nearest of the points.
          const up = i > 0 && Math.abs(shape[i]! - shape[i - 1]!) > 1e-4, m = (i / POINTS) * span, px = up ? x(Math.floor(m + 1e-9)) : x(m);
          if (i === 0) g.moveTo(px, y(i)); else { if (up) g.lineTo(px, y(i - 1)); g.lineTo(px, y(i)); }
        }
        g.strokeStyle = color;
        g.lineWidth = width;
        g.stroke();
        g.restore();
      }
    };
    const white = this.now(0), dark = this.now(1);
    line(white, true, theirs);
    line(dark, false, yours);

    if (v.still) return;

    // This minute, and a pen on each line. Where the caller is asked next, the two lines are closed off.
    const at = Math.min(v.exact ?? v.minute, lasts(v)), px = x(at);
    g.fillStyle = now;
    g.fillRect(px - 1.5, 0, 3, height);
    if (v.exact !== undefined && v.until !== undefined && v.until > v.exact) {
      const s = Number(costOf(v, Math.floor(v.until + 1e-6)) * 10_000n / v.limit) / 10_000, [a, b] = [top + deep * s, top + deep * (1 - s)];
      const tall = Math.max(24, Math.abs(a - b));
      g.fillRect(x(v.until) - 1, (a + b - tall) / 2, 2, tall);
    }
    const share = Number(costOf(v, Math.floor(at)) * 10_000n / v.limit) / 10_000;
    for (const [y, color] of [[top + beside(true, share) + deep * share, theirs], [top + beside(false, share) + deep * (1 - share), yours]] as const) {
      const s = 9, cx = px;
      g.fillStyle = now;
      g.fillRect(cx - s, y - s, s * 2, s * 2);
      g.fillStyle = color;
      g.fillRect(cx - s + 3, y - s + 3, s * 2 - 6, s * 2 - 6);
    }
    if (this.from !== this.shape) { if (performance.now() - this.began < MOVE * 2) this.draw(); else this.from = this.shape; }
  }
}
