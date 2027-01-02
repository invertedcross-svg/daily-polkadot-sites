// Takes the thing out of its photo when the wall behind it is plain, on this phone, with no service.
// It fits a smooth color to the edges of the photo, calls everything else the thing, and softens the
// line between. A busy room can't be done this way, so then the photo stays whole.

import type { Picture } from "../domain/poster.ts";
import { plain } from "../domain/fit.ts";

export interface Made { picture: Picture; image: Uint8Array }
const SIDE = 1100, LOOK = 260, MOST = 190_000, BANDS = 48;

/** Lightness counts less than hue, so a shadow on the wall stays wall. */
const L = 0.42, H = 1.5;
type Fit = Float64Array[];
const basis = (x: number, y: number): number[] => [1, x, y, x * x, x * y, y * y];

/** Least squares over some pixels: a smooth wall color for each of the three channels. */
function wall(px: Uint8ClampedArray, w: number, h: number, use: Uint8Array): Fit | null {
  const n = 6, A = Array.from({ length: n }, () => new Float64Array(n + 3));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    if (!use[i]) continue;
    const b = basis((x / w) * 2 - 1, (y / h) * 2 - 1);
    for (let r = 0; r < n; r++) { for (let c = 0; c < n; c++) A[r]![c]! += b[r]! * b[c]!; for (let k = 0; k < 3; k++) A[r]![n + k]! += b[r]! * px[i * 4 + k]!; }
  }
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(A[r]![c]!) > Math.abs(A[p]![c]!)) p = r;
    if (Math.abs(A[p]![c]!) < 1e-6) return null;
    [A[c], A[p]] = [A[p]!, A[c]!];
    for (let r = 0; r < n; r++) if (r !== c) { const k = A[r]![c]! / A[c]![c]!; for (let j = c; j < n + 3; j++) A[r]![j]! -= k * A[c]![j]!; }
  }
  return [0, 1, 2].map((k) => Float64Array.from({ length: n }, (_, r) => A[r]![n + k]! / A[r]![r]!));
}
function far(px: Uint8ClampedArray, i: number, f: Fit, x: number, y: number): number {
  const b = basis(x, y), d = [0, 0, 0];
  for (let k = 0; k < 3; k++) { let v = 0; for (let j = 0; j < 6; j++) v += f[k]![j]! * b[j]!; d[k] = px[i * 4 + k]! - v; }
  const l = 0.3 * d[0]! + 0.59 * d[1]! + 0.11 * d[2]!, rg = d[0]! - d[1]!, by = d[2]! - (d[0]! + d[1]!) / 2;
  const v = 0.3 * px[i * 4]! + 0.59 * px[i * 4 + 1]! + 0.11 * px[i * 4 + 2]!, hue = Math.hypot(rg, by);
  // A little darker than the wall and the same hue: the thing's shadow on it.
  const shade = l < 0 && hue < 9 && v > (v - l) * 0.5 ? 0.4 : 1;
  return Math.hypot(l * L * shade, rg * H, by * H);
}
const median = (a: number[]): number => a.sort((x, y) => x - y)[a.length >> 1] ?? 0;

/** Which pixels of a small copy are the thing. Null when there is no plain wall, or nothing in front of it. */
export function findThing(px: Uint8ClampedArray, w: number, h: number): { mask: Uint8Array; fit: Fit; cut: number } | null {
  const use = new Uint8Array(w * h), m = Math.max(3, Math.round(Math.min(w, h) * 0.05));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (x < m || x >= w - m || y < m || (y >= h - m && (x < w * 0.25 || x > w * 0.75))) use[y * w + x] = 1;
  let f = wall(px, w, h, use);
  if (!f) return null;
  const edge: number[] = [], d = new Float32Array(w * h);
  for (let round = 0; round < 6; round++) {
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) d[y * w + x] = far(px, y * w + x, f!, (x / w) * 2 - 1, (y / h) * 2 - 1);
    if (round === 0) {
      for (let i = 0; i < use.length; i++) if (use[i]) edge.push(d[i]!);
      if (median(edge) > 9) return null; // patterned, or a room
    }
    const keep = 14 - round;
    for (let i = 0; i < use.length; i++) use[i] = d[i]! < keep ? 1 : 0;
    const next = wall(px, w, h, use);
    if (!next) break;
    f = next;
  }
  const cut = Math.max(13, median(edge) * 3.2), raw = Uint8Array.from(d, (v) => (v > cut ? 1 : 0));
  // The biggest piece, and any other at least a twentieth of it.
  const id = new Int32Array(w * h), sizes = [0], stack: number[] = [];
  for (let s = 0; s < raw.length; s++) {
    if (!raw[s] || id[s]) continue;
    const n = sizes.length; let size = 0; stack.push(s); id[s] = n;
    while (stack.length) { const p = stack.pop()!, x = p % w; size++; for (const q of [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, p - w, p + w]) if (q >= 0 && q < raw.length && raw[q] && !id[q]) { id[q] = n; stack.push(q); } }
    sizes.push(size);
  }
  // A smaller piece that runs off the photo is a dark corner or the floor, not the thing.
  const off = new Set<number>();
  for (let x = 0; x < w; x++) for (const i of [x, (h - 1) * w + x]) off.add(id[i]!);
  for (let y = 0; y < h; y++) for (const i of [y * w, y * w + w - 1]) off.add(id[i]!);
  const top = Math.max(...sizes), mask = id.map((n) => (n && (sizes[n] === top || (sizes[n]! >= top / 20 && !off.has(n))) ? 1 : 0)) as unknown as Int32Array;
  const out = Uint8Array.from(mask), share = out.reduce((a, b) => a + b, 0) / out.length;
  // A thing fills some of the photo and leaves some wall. Its sides don't run off the edges.
  let sides = 0;
  for (let y = 0; y < h; y++) sides += out[y * w]! + out[y * w + w - 1]!;
  return share < 0.04 || share > 0.8 || sides > h * 0.3 ? null : { mask: out, fit: f, cut };
}

const canvas = (w: number, h: number) => { const c = document.createElement("canvas"); [c.width, c.height] = [w, h]; return c; };
const bytes = async (c: HTMLCanvasElement, type: string, q: number): Promise<Blob | null> => new Promise((r) => c.toBlob(r, type, q));
async function small(c: HTMLCanvasElement, clear: boolean): Promise<Uint8Array | null> {
  for (const k of [1, 0.8, 0.62, 0.48, 0.36]) {
    const s = k === 1 ? c : canvas(Math.round(c.width * k), Math.round(c.height * k));
    if (s !== c) s.getContext("2d")!.drawImage(c, 0, 0, s.width, s.height);
    for (const q of [0.82, 0.66]) { const b = await bytes(s, clear ? "image/webp" : "image/jpeg", q); if (b && b.size <= MOST) return new Uint8Array(await b.arrayBuffer()); }
  }
  return null;
}

/** The photo as it goes on a poster. `whole` keeps the background. Null when it isn't a picture. */
export async function make(file: Blob, whole = false): Promise<Made | null> {
  try {
    const img = await createImageBitmap(file, { imageOrientation: "from-image" }), k = Math.min(1, SIDE / Math.max(img.width, img.height));
    const c = canvas(Math.round(img.width * k), Math.round(img.height * k)), g = c.getContext("2d", { willReadFrequently: true })!;
    g.drawImage(img, 0, 0, c.width, c.height);
    const cut = whole ? null : takeOut(c);
    if (cut) { const image = await small(cut.canvas, true); if (image) return { image, picture: { cut: true, outline: cut.outline } }; }
    // A whole photo stands in a tall window, so a wide one loses its sides.
    const w = Math.min(c.width, c.height * 0.95), t = canvas(Math.round(w), c.height);
    t.getContext("2d")!.drawImage(c, (c.width - w) / 2, 0, w, c.height, 0, 0, t.width, t.height);
    const image = await small(t, false);
    return image ? { image, picture: { cut: false, outline: plain(t.width / t.height) } } : null;
  } catch { return null; }
}
function takeOut(c: HTMLCanvasElement) {
  const k = LOOK / Math.max(c.width, c.height), s = canvas(Math.round(c.width * k), Math.round(c.height * k)), sg = s.getContext("2d")!;
  sg.imageSmoothingQuality = "high";
  sg.drawImage(c, 0, 0, s.width, s.height);
  const found = findThing(sg.getImageData(0, 0, s.width, s.height).data, s.width, s.height);
  if (!found) return null;
  const { width: w, height: h } = c, g = c.getContext("2d")!, im = g.getImageData(0, 0, w, h), a = new Float32Array(w * h);
  const near = (x: number, y: number) => { const sx = Math.min(s.width - 1, Math.floor(x * k)), sy = Math.min(s.height - 1, Math.floor(y * k)); for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (found.mask[(sy + dy) * s.width + sx + dx]) return true; return false; };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { if (!near(x, y)) continue; const t = (far(im.data, y * w + x, found.fit, (x / w) * 2 - 1, (y / h) * 2 - 1) - found.cut * 0.75) / (found.cut * 0.7); a[y * w + x] = Math.min(1, Math.max(0, t)); }
  // Inside stays solid: only the outermost pixels may be soft.
  const sx = (x: number) => Math.min(s.width - 1, Math.floor(x * k)), sy = (y: number) => Math.min(s.height - 1, Math.floor(y * k));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const X = sx(x), Y = sy(y); let all = true; for (let dy = -1; dy <= 1 && all; dy++) for (let dx = -1; dx <= 1; dx++) if (!found.mask[(Y + dy) * s.width + X + dx]) { all = false; break; } if (all) a[y * w + x] = 1; }
  let [x0, y0, x1, y1] = [w, h, 0, 0];
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x, v = (a[i]! * 2 + a[i - 1]! + a[i + 1]! + a[i - w]! + a[i + w]!) / 6, t = Math.min(1, Math.max(0, (v - 0.42) / 0.45));
    im.data[i * 4 + 3] = Math.round(t * 255);
    if (t > 0.5) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  }
  for (let x = 0; x < w; x++) { im.data[x * 4 + 3] = 0; }
  for (let y = 0; y < h; y++) { im.data[y * w * 4 + 3] = 0; im.data[(y * w + w - 1) * 4 + 3] = 0; }
  if (x1 - x0 < 40 || y1 - y0 < 40) return null;
  g.putImageData(im, 0, 0);
  const W = x1 - x0 + 1, H2 = y1 - y0 + 1, out = canvas(W, H2), left: number[] = [], right: number[] = [];
  out.getContext("2d")!.drawImage(c, x0, y0, W, H2, 0, 0, W, H2);
  for (let b = 0; b < BANDS; b++) {
    let [l, r] = [W, 0];
    for (let y = Math.floor((b * H2) / BANDS); y < Math.floor(((b + 1) * H2) / BANDS); y++) for (let x = 0; x < W; x++) if (im.data[((y + y0) * w + x + x0) * 4 + 3]! > 128) { l = Math.min(l, x); r = Math.max(r, x + 1); }
    left.push(Number((l / W).toFixed(3)));
    right.push(Number((r / W).toFixed(3)));
  }
  return { canvas: out, outline: { ratio: W / H2, left, right } };
}
