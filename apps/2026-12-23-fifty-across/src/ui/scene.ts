// The winter morning behind the windows, drawn pixel by pixel from a palette of 24 colors. The sun
// stands higher the more letters are in the grid. Pure: a size and a number give the same picture.

export const PALETTE: readonly string[] = [
  // the sky, from night to sunrise
  "#1b2c4d", "#24426a", "#305880", "#3f6c8c", "#5f8a9f", "#8da9ab", "#c3bda4", "#eec48c", "#fdb768", "#ffd75e",
  // the sun's face, its light on snow
  "#fff3c4", "#ffe6c2",
  // hills from far to near
  "#7f98a8", "#56728a", "#38536c",
  // trees, walls, fence
  "#1d3344", "#6d3f45", "#432b36",
  // snow in shadow, snow, snow in light
  "#93b0c4", "#c4d8e2", "#e9f1f2",
  // a lit window, smoke, a star
  "#ffc233", "#b4c3cb", "#dfe8ea",
];
const [SUN, FACE, GLOW, FAR, MID, NEAR, PINE, WALL, DARK, SHADE, SNOW, LIGHT, LAMP, SMOKE, STAR] = [9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23] as const;

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
/** Rounds up or down by position, so two flat colors read as the one between them. */
const dither = (level: number, x: number, y: number): number => Math.floor(level + (BAYER[(y & 3) * 4 + (x & 3)]! + 0.5) / 16);
/** A number in [0, 1) that is always the same for the same x. */
const hash = (n: number): number => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };

export interface Scene { width: number; height: number; /** The row where sky meets land. */ horizon: number; /** The sun's column. */ sunX: number; /** The sun's row, where it must stay in view. */ sunY?: number; /** False where windows would cut the cottage in half. */ house?: boolean }

/** Palette indexes, row by row. `morning` runs from 0, before dawn, to 1. */
export function paint({ width: w, height: h, horizon, sunX, sunY, house = true }: Scene, morning: number): Uint8Array {
  const px = new Uint8Array(w * h);
  const put = (x: number, y: number, c: number) => { if (x >= 0 && y >= 0 && x < w && y < h) px[y * w + x] = c; };
  const m = Math.min(1, Math.max(0, morning));

  // sky
  for (let y = 0; y < h; y++) {
    const down = Math.min(1, y / horizon);
    for (let x = 0; x < w; x++) {
      const near = Math.max(0, 1 - Math.hypot((x - sunX) / 1.6, y - horizon) / 110);
      const level = 0.3 + 2.4 * m + (3.1 + 1.6 * m) * down ** 1.7 + near * (1.7 + m);
      px[y * w + x] = Math.min(8, dither(level, x, y));
    }
  }
  // stars go out from the bottom up
  for (let k = 0; k < w / 6; k++) {
    const y = Math.floor(hash(k * 3 + 1) * horizon * 0.7);
    if (y < 26 && hash(k * 3) * w < 100) continue; // the product's name is there
    if (y / horizon < 0.62 - m * 1.1) put(Math.floor(hash(k * 3) * w), y, STAR);
  }
  // three long clouds, lit from below
  if (house) for (let k = 0; k < 4; k++) { // behind windows only their ends would show
    const cy = Math.floor(horizon * (0.34 + 0.15 * k)), cx = Math.floor(w * hash(k + 40)), half = 26 + Math.floor(hash(k + 50) * 34);
    for (let x = -half; x <= half; x++) {
      const t = x / half, lump = Math.max(Math.sqrt(Math.max(0, 1 - ((t + 0.3) / 0.45) ** 2)), 0.72 * Math.sqrt(Math.max(0, 1 - ((t - 0.35) / 0.5) ** 2)), 0.3 * (1 - t * t));
      const thick = Math.round(lump * (6 + hash(k + 60) * 4));
      for (let y = 0; y < thick; y++) { const at = Math.max(0, cy - y) * w + (((cx + x) % w) + w) % w; px[at] = Math.min(8, px[at]! + (y >= thick - 1 ? 2 : dither(1.7 - y / 6, x, cy + y))); }
    }
  }
  // the sun
  const r = 13, sy = Math.round(sunY ?? horizon + 7 - m * 62);
  for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
    const d = Math.hypot(x, y);
    if (d <= r) put(sunX + x, sy + y, d < r - 3 ? FACE : SUN);
  }

  // hills: two far ones with snow on top, then the near slope
  const ridge = (x: number, seed: number, wave: number, tall: number) => tall * (0.5 + 0.3 * Math.sin(x / wave + seed) + 0.2 * Math.sin(x / (wave * 0.37) + seed * 2.3));
  for (let x = 0; x < w; x++) {
    const far = Math.round(horizon - ridge(x, 1.3, 31, 17)), mid = Math.round(horizon + 5 - ridge(x, 4.1, 22, 12));
    for (let y = far; y < h; y++) put(x, y, y < far + 3 + (x & 1) ? (Math.abs(x - sunX) < 40 + 40 * m ? GLOW : SNOW) : dither(FAR + Math.min(0.9, (y - far) / 26), x, y));
    for (let y = mid; y < h; y++) put(x, y, y < mid + 2 ? SHADE : dither(MID + Math.min(0.9, (y - mid) / 20), x, y));
  }
  // a line of pines on the middle hill
  for (let k = 0; k < w / 5; k++) {
    const x = Math.floor(k * 5 + hash(k + 7) * 5), foot = Math.round(horizon + 8 - ridge(x, 4.1, 22, 12)), tall = 6 + Math.floor(hash(k + 70) * 7);
    if (hash(k + 90) < 0.25) continue;
    for (let y = 0; y < tall; y++) { const half = Math.floor((y % 4) / 1.6 + y / 4.5); for (let i = -half; i <= half; i++) put(x + i, foot - tall + y, i < 0 && y % 4 === 3 ? SHADE : PINE); }
    put(x, foot, PINE);
  }
  // the near field, with the light lying across it
  const field = (x: number) => Math.round(horizon + 15 + 5 * Math.sin(x / 47 + 0.6) + 2 * Math.sin(x / 13));
  for (let x = 0; x < w; x++) for (let y = field(x); y < h; y++) {
    const lit = 0.96 * Math.max(0, 1 - Math.abs(x - sunX + (y - horizon) * 0.3) / (16 + (y - horizon) * 0.8)) * (0.15 + 0.85 * m);
    const depth = (y - field(x)) / Math.max(1, h - horizon);
    put(x, y, y === field(x) ? LIGHT : dither(lit, x, y) ? GLOW : dither(SHADE + Math.min(1.9, 0.25 + depth * 1.5 + m * 0.7), x, y));
  }
  if (!house) return px;
  // a cottage with somebody already up
  const hx = Math.round(w * 0.24), hy = field(hx) + 2;
  for (let y = 0; y < 13; y++) for (let x = 0; x < 24; x++) put(hx + x, hy - y, x === 0 || x === 23 || y === 12 ? DARK : WALL);
  for (let y = 0; y < 10; y++) for (let x = -2 + y; x < 26 - y; x++) put(hx + x, hy - 13 - y, y > 7 || x < y || x > 23 - y ? LIGHT : y % 3 === 0 ? SHADE : SNOW);
  for (let y = 0; y < 7; y++) for (let x = 0; x < 4; x++) put(hx + 17 + x, hy - 20 - y, y === 6 ? LIGHT : DARK);
  for (const wx of [4, 14]) for (let y = 0; y < 5; y++) for (let x = 0; x < 6; x++) put(hx + wx + x, hy - 4 - y, x === 3 || y === 2 ? DARK : LAMP);
  for (let k = 0; k < 26; k++) { const x = hx + 19 + Math.round(Math.sin(k / 4 + m * 9) * (k / 9) - k / 7); if (hash(k + Math.round(m * 60)) > k / 34) { put(x, hy - 28 - k, SMOKE); put(x + 1, hy - 28 - k, SMOKE); } }
  // a fence running toward us
  for (let k = 0; k < 24; k++) {
    const x = hx + 34 + Math.round(k * k * 1.7 + k * 7), y = field(Math.min(w - 1, x)) + 3 + Math.round(k * k * 0.8), tall = 5 + k;
    for (let i = 0; i < tall; i++) for (let j = 0; j <= (k > 4 ? 1 : 0); j++) put(x + j, y - i, i === tall - 1 ? LIGHT : PINE);
    const nx = hx + 34 + Math.round((k + 1) ** 2 * 1.7 + (k + 1) * 7), ny = field(Math.min(w - 1, nx)) + 3 + Math.round((k + 1) ** 2 * 0.8);
    for (let i = x; i <= nx; i++) { const y2 = Math.round(y - tall * 0.55 + ((ny - (tall + 1) * 0.55 - y + tall * 0.55) * (i - x)) / (nx - x)); put(i, y2, PINE); }
  }
  return px;
}

const RGB = PALETTE.map((c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)) as [number, number, number]);

/** The scene as image data, for one small canvas that CSS scales up by whole numbers. */
export function colors(px: Uint8Array): Uint8ClampedArray<ArrayBuffer> {
  const out = new Uint8ClampedArray(px.length * 4);
  px.forEach((c, i) => { const [r, g, b] = RGB[c]!; out.set([r, g, b, 255], i * 4); });
  return out;
}
