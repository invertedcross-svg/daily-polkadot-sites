// Where the name and the thing stand on a poster. The name is set as large as it can be and the thing
// stands in front of it, covering only what the word can spare: never a whole letter, never its last
// one. The thing's own outline decides, so this works for a guitar, a sofa or a plain photo.
//
// All lengths are in poster units: a phone is 390 wide, a desktop 1280 by 800.

export interface Outline {
  /** Width over height. */
  ratio: number;
  /** The thing's left and right edge, 0 to 1 across, in equal bands from top to bottom. */
  left: readonly number[];
  right: readonly number[];
}
/** A photo that isn't cut out. */
export const plain = (ratio: number): Outline => ({ ratio, left: [0], right: [1] });

export interface Box { x: number; y: number; w: number; h: number }
export interface Poster { /** The name, broken into lines. */ lines: string[]; size: number; baselines: number[]; thing: Box; /** Extra space between words, for a thing that stands there. */ gap: number }

/** How wide a text is at size 1, in the face the name is set in. */
export type Measure = (text: string) => number;
const X_HEIGHT = 0.54, CAP = 0.7, LEAD = 0.79;

const edge = (o: Outline, side: "left" | "right", y: number): number => {
  const a = o[side], i = Math.floor(y * a.length);
  return i < 0 || i >= a.length ? (side === "left" ? 1 : 0) : a[i]!;
};
/** The leftmost the thing reaches between two heights, or Infinity where it isn't. */
export function reach(o: Outline, b: Box, from: number, to: number): number {
  let x = Infinity;
  for (let y = Math.max(from, b.y); y <= Math.min(to, b.y + b.h); y += 3) { const l = edge(o, "left", (y - b.y) / b.h); if (l < 1) x = Math.min(x, b.x + l * b.w); }
  return x;
}

/** Breaks a name into at most `most` lines of whole words, as even as they come. */
export function breakName(name: string, measure: Measure, most: number): string[] {
  const words = name.trim().split(/\s+/);
  let best: string[] = [words.join(" ")];
  const widest = (l: string[]) => Math.max(...l.map(measure));
  const walk = (from: number, lines: string[]) => {
    if (from === words.length) { if (widest(lines) < widest(best) - 1e-6) best = lines; return; }
    if (lines.length === most) return;
    for (let to = from + 1; to <= words.length; to++) walk(to, [...lines, words.slice(from, to).join(" ")]);
  };
  walk(0, []);
  return best;
}

/** On a phone: the name in the top 290, the thing at the right, from behind the form up through the bars. */
export function onPhone(name: string, measure: Measure, o: Outline, bars: { top: number; bottom: number }, cut: boolean): Poster {
  const M = 15, right = 376;
  const w = !cut ? 212 : o.ratio <= 0.5 ? 286 : o.ratio >= 0.7 ? 334 : 286 + (o.ratio - 0.5) * 240;
  let h = Math.min(690, w / o.ratio);
  const x = !cut ? 178 : o.ratio <= 0.45 ? 165 : o.ratio < 0.7 ? 206 : 166;
  // A tall thing starts at the top edge; a low one stands at the foot of the bars.
  let y = h > 424 ? 206 - (h - 424) * 0.714 : bars.bottom + 7 - h;
  // A photo that keeps its background is a block in the grid, as tall as the bars.
  if (!cut) [h, y] = [bars.bottom - bars.top, bars.top];
  const thing = { x, y, w: h * o.ratio > w || !cut ? w : h * o.ratio, h };
  const lines = breakName(name, measure, 3), top = 54, room = bars.top - 24 - top;
  let size = Math.min(141, (right - M) / Math.max(...lines.map(measure)), room / (CAP + LEAD * (lines.length - 1) + 0.13));
  const baselines = () => lines.map((_, i) => top + size * (CAP + LEAD * i));
  for (; size > 44; size -= 1) {
    const ok = lines.every((l, i) => {
      const base = baselines()[i]!, end = M + measure(l) * size, touch = reach(o, thing, base - size * X_HEIGHT, base);
      // It stands clear of the last letter, or covers the feet of the letters from below.
      return end <= touch || reach(o, thing, base - size * X_HEIGHT, base - size * 0.3) === Infinity && reach(o, thing, base - size * 0.3, base) !== Infinity;
    });
    if (ok) break;
  }
  return { lines, size, baselines: baselines(), thing, gap: 0 };
}

/** On a desktop: the name on one line across the whole width, and the thing between its words or under it. */
export function onDesktop(name: string, measure: Measure, o: Outline, width: number, height: number, bars: { top: number }, panel: number, cut: boolean): Poster {
  const M = 30, words = name.trim().split(/\s+/), full = measure(words.join(" ")), upper = o.left.map((l, i) => (o.right[i] ?? 0) - l).slice(0, Math.ceil(o.left.length * 0.25));
  // Only something slim at the top can stand between two words. Anything else stands under the name.
  const tall = cut && o.ratio < 0.5 && Math.max(...upper) < 0.5;
  let size = Math.min(334, (width - 2 * M) / (full + (tall && words.length > 1 ? 0.16 : 0)));
  const base = Math.min(306, 62 + size * CAP + Math.max(0, (bars.top - 96 - 62 - size * CAP) * 0.5));
  let gap = 0;
  const spread = (width - 2 * M) / size - full;
  const h = tall ? 1040 : cut ? Math.min((height - base) * 1.14, (panel - 330) / o.ratio) : height - bars.top, w = cut ? h * o.ratio : 470;
  let x = Math.max(300, (270 + panel) / 2 - w / 2), y = tall ? 14 : height + h * 0.06 - h;
  // A photo that keeps its background is a block in the grid: the bars end at it.
  if (!cut) [x, y] = [panel - 5 - w, bars.top];
  if (tall && words.length > 1) {
    // The neck goes into the space between two words, the one nearest the middle of the bars.
    gap = Math.min(0.32, Math.max(0.16, spread / (words.length - 1)));
    let [l, r] = [1, 0];
    for (let Y = base - size * CAP; Y <= base; Y += 6) { const at = (Y - y) / h; l = Math.min(l, edge(o, "left", at)); r = Math.max(r, edge(o, "right", at)); }
    // Halfway between the middle of all of it and the middle of the part beside the small letters.
    const low = (0.5 * (base - size * X_HEIGHT + base) - y) / h, mid = ((l + r) / 2 + (edge(o, "left", low) + edge(o, "right", low)) / 2) / 2;
    let best = Infinity, run = M;
    for (let i = 0; i < words.length - 1; i++) {
      run += measure(words[i]!) * size;
      const space = (measure(" ") + gap) * size, to = run + space / 2 - mid * w;
      run += space;
      const off = Math.abs(to + w / 2 - 500);
      if (to > 250 && to + w < panel + 40 && off < best) { best = off; x = to; }
    }
    if (best === Infinity) gap = 0;
    size = Math.min(size, (width - 2 * M) / (full + gap * (words.length - 1)));
  }
  return { lines: [words.join(" ")], size, baselines: [base], thing: { x, y, w, h }, gap };
}
