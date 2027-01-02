// The picture: two flights of stairs that cross. One step is one minute. The white flight goes down as the
// money leaves the person who put it in, the dark one goes up as it reaches the other. The front edge of
// every step is the chart's own line, so the drawing is exact. Everything here is flat faces, seen from
// above and a little from the right: a pure function, so the tests and the pictures can use it too.

export interface Face { points: readonly (readonly [number, number])[]; fill: string }
export interface Colors { ground: string; yours: string; theirs: string; now: string }
export interface Flight {
  /** The height of each minute's step, from the top, in pixels. The last one runs to `right`. */
  tops: readonly number[];
  /** Where each step begins. */
  lefts: readonly number[];
  right: number;
  /** Downstairs to the right, or up. */
  down: boolean;
  /** The flight this is a part of: its lower edge runs on past the cut. */
  whole?: Flight;
}
/** How far the back of the stairs stands to the right of and above the front, and how thick they are. */
export interface Depth { x: number; y: number; thick: number }

export const mix = (a: string, b: string, t: number): string => {
  const c = (s: string, i: number) => parseInt(s.slice(1 + i * 2, 3 + i * 2), 16);
  return `#${[0, 1, 2].map((i) => Math.round(c(a, i) * (1 - t) + c(b, i) * t).toString(16).padStart(2, "0")).join("")}`;
};

/** The part of a flight between two places. */
export function cut(f: Flight, from: number, to: number): Flight | null {
  if (to - from < 0.01) return null;
  const tops: number[] = [], lefts: number[] = [];
  f.lefts.forEach((x, i) => {
    const end = f.lefts[i + 1] ?? f.right;
    if (end <= from + 0.01 || x >= to - 0.01) return;
    tops.push(f.tops[i]!); lefts.push(Math.max(from, x));
  });
  return tops.length === 0 ? null : { ...f, tops, lefts, right: Math.min(to, f.right), whole: f.whole ?? f };
}

/** The lower edge runs straight through the inner corner of each step. This is its height under `x`, without the thickness. */
function under(f: Flight, x: number): number {
  const { tops, lefts, right, down } = f.whole ?? f, n = tops.length;
  const found = lefts.findIndex((_, i) => x <= (lefts[i + 1] ?? right)), i = found < 0 ? n - 1 : found;
  // The last step may be a short one: the edge keeps its slope.
  const from = lefts[i]!, end = lefts[i + 1] ?? (i > 0 ? Math.max(right, from * 2 - lefts[i - 1]!) : right), t = Math.max(0, Math.min(1, (x - from) / (end - from)));
  const [a, b] = down ? [tops[i]!, tops[i + 1] ?? tops[i]!] : [tops[i - 1] ?? tops[i]!, tops[i]!];
  return a + (b - a) * t;
}
/** The side of the flight: the steps above, and one straight edge below them. */
export function side(f: Flight, d: Depth): [number, number][] {
  const over = f.tops.flatMap((y, i): [number, number][] => [[f.lefts[i]!, y], [f.lefts[i + 1] ?? f.right, y]]);
  const below = [...f.lefts, f.right].map((x): [number, number] => [x, under(f, x) + d.thick]);
  return [...over, ...below.reverse()];
}

export interface Tones { top: string; side: string; riser: string; end: string }
export function flight(f: Flight, d: Depth, t: Tones): Face[] {
  const out: Face[] = [], n = f.tops.length, back = (x: number, y: number): [number, number] => [x + d.x, y - d.y];
  for (let i = 0; i < n; i++) {
    const x = f.lefts[i]!, end = f.lefts[i + 1] ?? f.right, y = f.tops[i]!;
    out.push({ points: [[x, y], [end, y], back(end, y), back(x, y)], fill: t.top });
    const next = f.tops[i + 1];
    if (next !== undefined && next > y) out.push({ points: [[end, y], [end, next], back(end, next), back(end, y)], fill: t.riser });
  }
  const last = f.tops[n - 1]!, low = under(f, f.right) + d.thick;
  out.push({ points: [[f.right, last], [f.right, low], back(f.right, low), back(f.right, last)], fill: t.end });
  out.push({ points: side(f, d), fill: t.side });
  return out;
}

/** The light comes from the upper left: what faces up is brightest, what faces right is darkest. `faint` is for steps that haven't happened. */
export function tones(c: Colors, down: boolean, faint = false): Tones {
  const wall = mix(c.ground, c.yours, 0.34);
  const t: Tones = down
    ? { top: c.theirs, side: mix(c.theirs, c.ground, 0.34), riser: wall, end: wall }
    : { top: mix(c.yours, c.ground, 0.5), side: c.yours, riser: c.yours, end: mix(c.yours, c.ground, 0.2) };
  if (!faint) return t;
  const pale = (x: string, by: number) => mix(x, c.ground, by), by = down ? 0.62 : 0.74;
  return { top: pale(t.top, by), side: pale(t.side, by), riser: pale(t.riser, by), end: pale(t.end, by) };
}

export interface Picture {
  /** The scale's width, and the canvas: how far it starts to the left, and how wide it is in all. */
  w: number; left: number; all: number; height: number;
  /** How much has moved at each minute, from 0 to 1. */
  moved: readonly number[];
  /** Minutes between two long marks. */
  step: number;
  colors: Colors;
  /** The clock, and how much has moved by it. */
  at: number; share: number;
  /** Up to where the steps are real, and up to where somebody has said yes. Null: all of them. */
  solid: number | null; until: number | null;
  /** No clock. */
  still: boolean;
}
type Pen = Pick<CanvasRenderingContext2D, "beginPath" | "moveTo" | "lineTo" | "closePath" | "fill" | "stroke" | "fillRect" | "rect" | "clip" | "save" | "restore" | "arc" | "ellipse" | "fillText"> & { -readonly [K in "fillStyle" | "strokeStyle" | "lineWidth" | "globalAlpha" | "font" | "textAlign" | "textBaseline"]: CanvasRenderingContext2D[K] };

/** Draws the stairs, the pane of glass that is the clock, and a dollar on each flight. */
export function picture(g: Pen, o: Picture): void {
  const { w, height, left, all, moved, step, colors: c, at, share } = o, { ground, yours, theirs, now } = c;
  const span = moved.length, tick = 14, x = (m: number) => (m / span) * w;

  // The scale: a mark for each minute, or for each five when minutes would touch.
  const every = w / span >= 6 ? 1 : w / (span / 5) >= 6 ? 5 : 30;
  g.fillStyle = yours;
  for (let m = 0; m <= span; m += every) g.fillRect(x(m) - 1, height - tick, 2, m % step === 0 ? tick : tick / 2);

  // Two flights of stairs, a step for each minute, or for a few where a minute is too thin to see.
  const wide = Math.max(17, Math.min(34, w * 0.055)), d: Depth = { x: wide, y: wide * 0.58, thick: Math.max(8, Math.min(17, height * 0.042)) };
  const coin = wide * 0.56, top = o.still ? d.y + 2 : coin * 2 + 4, deep = height - tick - 8 - d.thick - top;
  const group = Math.max(1, Math.ceil(4 / (w / span)));
  // The last landing is half a step, so the stairs' far end stands clear of the screen's edge.
  const end = x(span - Math.max(0.5, Math.min(span / 20, group / 2)));
  const starts = moved.map((_, m) => m).filter((m) => m % group === 0);
  const make = (down: boolean): Flight => ({ down, right: end, lefts: starts.map(x), tops: starts.map((m) => top + deep * (down ? moved[m]! : 1 - moved[m]!)) });
  const flights = [make(false), make(true)];
  const paint = (faces: readonly Face[]) => {
    for (const f of faces) {
      g.beginPath();
      f.points.forEach(([px, py], i) => (i === 0 ? g.moveTo(px, py) : g.lineTo(px, py)));
      g.closePath();
      g.fillStyle = g.strokeStyle = f.fill;
      g.fill();
      g.lineWidth = 0.5; // closes the hair between two faces
      g.stroke();
    }
  };
  const part = (from: number, to: number, faint = false, cutBlue = false) => flights.flatMap((f) => {
    const k = cut(f, from, to);
    return k ? flight(k, d, { ...tones(c, f.down, faint), ...(cutBlue ? { end: now } : {}) }) : [];
  });

  // Past where it stopped, or where the caller has said yes to, nothing stands as if it happened.
  const px = x(at), solid = o.solid === null ? end : x(o.solid), last = o.until === null ? end : Math.max(solid, x(o.until));
  g.save();
  g.beginPath();
  g.rect(-left, 0, all, height - tick - 3);
  g.clip();
  const shade = mix(ground, yours, 0.12);
  for (const f of flights) {
    const k = cut(f, 0, solid);
    if (k) paint([{ points: side(k, d).map(([a, b]) => [a + d.x * 1.25, b + d.y * 1.7] as const), fill: shade }]);
  }
  const glass = (gx: number, from: number, to: number, strength: number) => {
    g.globalAlpha = strength;
    paint([{ points: [[gx, from], [gx, to], [gx + d.x, to - d.y], [gx + d.x, from - d.y]], fill: now }]);
    g.globalAlpha = 1;
  };
  if (o.still) { paint(part(0, solid)); g.restore(); return; }

  // This minute is a pane of glass through both flights. What lies behind it is seen from the right, so it comes first.
  paint(part(0, Math.min(px, solid), false, solid <= px));
  glass(px, d.y, height, 0.26);
  if (solid > px) paint(part(px, solid));
  if (last > solid) {
    paint(part(solid, last, true));
    const s = moved[Math.min(moved.length - 1, Math.floor(o.until! + 1e-6))]!, ys = [top + deep * s, top + deep * (1 - s)];
    glass(last, Math.min(...ys) - 6, Math.max(...ys) + d.thick + 6, 0.26);
    g.fillStyle = now;
    g.fillRect(last - 1, Math.min(...ys) - 6, 2, Math.abs(ys[0]! - ys[1]!) + d.thick + 12);
  }
  g.restore();
  g.fillStyle = now;
  g.fillRect(px - 1.5, d.y, 3, height - d.y);

  // A dollar on each: one on its way down, one on its way up.
  for (const down of [false, true]) {
    const y = top + deep * (down ? share : 1 - share), cx = px + d.x * 0.45, cy = y - d.y * 0.4 - coin, thick = coin * 0.34;
    g.fillStyle = yours;
    g.globalAlpha = 0.28;
    g.beginPath(); g.ellipse(cx + coin * 0.5, y - d.y * 0.34, coin * 1.1, coin * 0.24, 0, 0, 7); g.fill();
    g.globalAlpha = 1;
    g.fillStyle = down ? mix(ground, yours, 0.42) : mix(yours, ground, 0.5);
    g.beginPath(); g.arc(cx + thick, cy, coin, 0, 7); g.fill();
    g.fillRect(cx, cy - coin, thick, coin * 2);
    g.fillStyle = down ? theirs : yours;
    g.beginPath(); g.arc(cx, cy, coin, 0, 7); g.fill();
    g.strokeStyle = down ? mix(theirs, ground, 0.55) : mix(yours, ground, 0.35);
    g.lineWidth = Math.max(1, coin * 0.09);
    g.beginPath(); g.arc(cx, cy, coin * 0.82, 0, 7); g.stroke();
    g.fillStyle = down ? yours : theirs;
    g.font = `700 ${coin * 1.5}px "Smooch Sans Variable", "Smooch Sans", sans-serif`;
    g.textAlign = "center";
    g.textBaseline = "alphabetic";
    g.fillText("$", cx, cy + coin * 0.5);
  }
}
