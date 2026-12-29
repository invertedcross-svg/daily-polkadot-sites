// The shore's shape, shared by the shader and by the tide lines drawn on the sand, so a line lies the
// way the water did when it left it.

/** The same hash as `hash` in sea.ts: a number in [0, 1] from two whole numbers and a seed. */
function hash(x: number, y: number, seed: number): number {
  const q = (Math.imul(x, 1597334673) ^ Math.imul(y, 0xe35e67b1 | 0) ^ Math.imul(seed, 0xa6ca9d49 | 0)) >>> 0;
  let n = Math.imul(q, 1597334673) >>> 0;
  n = (n ^ (n >>> 15)) >>> 0;
  n = Math.imul(n, 0x85ebca6b | 0) >>> 0;
  return ((n ^ (n >>> 13)) >>> 0) / 4294967295;
}
function noise(x: number, y: number, seed: number): number {
  const [ix, iy] = [Math.floor(x), Math.floor(y)];
  const [fx, fy] = [x - ix, y - iy];
  const [u, v] = [fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy)];
  return (hash(ix, iy, seed) * (1 - u) + hash(ix + 1, iy, seed) * u) * (1 - v) + (hash(ix, iy + 1, seed) * (1 - u) + hash(ix + 1, iy + 1, seed) * u) * v;
}
function folds(x: number, y: number, seed: number): number {
  let [sum, a] = [0, 0.5];
  for (let i = 0; i < 3; i++) { sum += a * noise(x, y, seed + i); [x, y] = [1.6 * x + 1.2 * y + 3.1, -1.2 * x + 1.6 * y + 1.7]; a *= 0.5; }
  return sum;
}
/** How far the shore stands from its mean, in px, `p` px along it. */
export const shore = (p: number, scale: number, t = 2.5): number => { const u = p / scale; return 52 * (folds(u * 0.9 + 0.3, 0.4 + t * 0.03, 1) - 0.45) + 10 * Math.sin(u * 1.9 + 1.1); };

const LONG = 1500;
/** How long a line takes to reach its full weight. style.css starts it this far off screen where it runs off the edge. */
const LEAD = 80;
/** A line the tide left: the shore's own curve, flatter the older it is. `turn` picks another stretch of shore. */
export function tideLine(flat: number, weight: number, down: boolean, turn = 0): SVGSVGElement {
  const NS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(NS, "svg");
  const path = document.createElementNS(NS, "path");
  const [there, back]: [string[], string[]] = [[], []];
  for (let p = 0; p <= LONG; p += 10) {
    const q = 24 + shore(p + turn * 470, down ? 150 : 120) * flat, half = (weight / 2) * Math.min(1, 0.1 + p / LEAD);
    const point = (v: number) => (down ? `${v.toFixed(1)} ${p}` : `${p} ${v.toFixed(1)}`);
    there.push(point(q - half));
    back.unshift(point(q + half));
  }
  path.setAttribute("d", `M${there.join("L")}L${back.join("L")}Z`);
  svg.append(path);
  svg.setAttribute("width", String(down ? 48 : LONG));
  svg.setAttribute("height", String(down ? LONG : 48));
  svg.setAttribute("class", down ? "tide down" : "tide");
  svg.setAttribute("aria-hidden", "true");
  return svg;
}
