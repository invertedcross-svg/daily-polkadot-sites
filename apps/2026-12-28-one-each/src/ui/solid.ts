// The things in the scene, built from flat faces: a person, a table, and what can be given away.
// Each face carries one of three tones, light from the upper left, worked out once when it is built.

const C30 = Math.cos(Math.PI / 6);
export type P3 = readonly [number, number, number];
export type RGB = readonly [number, number, number];
export const rgb = (hex: string): RGB => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as unknown as RGB;

export interface Face { at: P3[]; tone: number; /** A color of its own, or null to take the thing's. */ own: RGB | null }
export interface Solid { faces: Face[]; /** Radius of its shadow, or 0. */ shadow: number }

const tone = ([x, y, z]: P3): number => { const k = z * 0.55 - (x - y) * C30 * 0.6 + 0.35; return k > 0.55 ? 1.05 : k > 0.05 ? 0.84 : 0.64; };
function face(at: P3[], own: RGB | null): Face {
  const [a, b, c] = at as [P3, P3, P3];
  const [u, v] = [[b[0] - a[0], b[1] - a[1], b[2] - a[2]], [c[0] - a[0], c[1] - a[1], c[2] - a[2]]] as [P3, P3];
  const m: P3 = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  const l = Math.hypot(...m) || 1;
  return { at, own, tone: tone([m[0] / l, m[1] / l, m[2] / l]) };
}

/** Rings of `n` corners, one above another: [radius, height] from the bottom up. */
function lathe(rings: readonly (readonly [number, number])[], n: number, own: RGB | null = null, x = 0, y = 0): Face[] {
  const out: Face[] = [];
  const p = (r: number, z: number, i: number): P3 => { const a = (2 * Math.PI * (i + 0.5)) / n; return [x + r * Math.cos(a), y + r * Math.sin(a), z]; };
  for (let k = 0; k + 1 < rings.length; k++) {
    const [[r0, z0], [r1, z1]] = [rings[k]!, rings[k + 1]!];
    for (let i = 0; i < n; i++) out.push(face(r1 > 0.001 ? [p(r0, z0, i), p(r0, z0, i + 1), p(r1, z1, i + 1), p(r1, z1, i)] : [p(r0, z0, i), p(r0, z0, i + 1), [x, y, z1]], own));
  }
  const [r, z] = rings.at(-1)!;
  if (r > 0.001) out.push(face(Array.from({ length: n }, (_, i) => p(r, z, i)), own));
  return out;
}
function box(x: number, y: number, z: number, w: number, d: number, h: number, own: RGB | null = null): Face[] {
  const [X, Y, Z] = [x + w, y + d, z + h];
  return [face([[x, Y, z], [x, Y, Z], [X, Y, Z], [X, Y, z]], own), face([[X, y, z], [X, Y, z], [X, Y, Z], [X, y, Z]], own), face([[x, y, Z], [X, y, Z], [X, Y, Z], [x, Y, Z]], own)];
}
/** A flat outline in x and z, given some thickness: seen from the front left. */
function slab(outline: readonly (readonly [number, number])[], y: number, d: number, own: RGB | null = null): Face[] {
  const out: Face[] = [];
  outline.forEach(([ax, az], i) => { const [bx, bz] = outline[(i + 1) % outline.length]!; out.push(face([[ax, y + d, az], [ax, y, az], [bx, y, bz], [bx, y + d, bz]], own)); });
  out.push(face(outline.map(([ox, oz]): P3 => [ox, y + d, oz]).reverse(), own));
  return out;
}

const PERSON: Solid = { shadow: 0.3, faces: [...lathe([[0.3, 0], [0.19, 0.86]], 10), ...lathe([[0.1, 0.88], [0.2, 0.95], [0.245, 1.08], [0.2, 1.21], [0.12, 1.28], [0, 1.31]], 10)] };
/** Longer than it is wide. */
const long = (faces: Face[]): Face[] => faces.map((f) => ({ ...f, at: f.at.map(([x, y, z]): P3 => [x * 1.4, y * 0.9, z]) }));
/** Its front is a step darker than its top, or the two would be one white shape. */
const TABLE: Solid = { shadow: 0, faces: box(0, 0, 0, 1, 1, 1).map((f, i) => (i === 0 ? { ...f, tone: 0.88 } : f)) };

const [LEAF, PAPER, STEEL, CRUST] = ["#4c9a5b", "#f6f4ee", "#c9d3dc", "#8a4a1d"].map(rgb) as [RGB, RGB, RGB, RGB];
/** What can be given away, each about 0.4 across, standing on the ground at the middle. */
export const THINGS: { name: string; solid: Solid }[] = [
  { name: "loaf", solid: { shadow: 0.21, faces: [...long(lathe([[0.15, 0], [0.19, 0.08], [0.16, 0.17], [0.06, 0.22]], 8)), ...[-0.11, 0, 0.11].flatMap((x) => box(x - 0.012, -0.07, 0.2, 0.024, 0.14, 0.03, CRUST))] } },
  { name: "ticket", solid: { shadow: 0.16, faces: [...slab([[-0.24, 0], [0.24, 0], [0.24, 0.28], [-0.24, 0.28]], -0.03, 0.06), ...slab([[0.08, 0], [0.12, 0], [0.12, 0.28], [0.08, 0.28]], 0.03, 0.005, PAPER)] } },
  { name: "key", solid: { shadow: 0.12, faces: [...slab([[-0.045, 0], [0.13, 0], [0.13, 0.05], [0.045, 0.05], [0.045, 0.1], [0.1, 0.1], [0.1, 0.15], [0.045, 0.15], [0.045, 0.24], [-0.045, 0.24]], -0.03, 0.06), ...slab(Array.from({ length: 8 }, (_, i) => { const a = (Math.PI * (2 * i + 1)) / 8; return [0.13 * Math.cos(a), 0.34 + 0.13 * Math.sin(a)] as const; }), -0.03, 0.06), ...slab(Array.from({ length: 6 }, (_, i) => { const a = (Math.PI * (2 * i + 1)) / 6; return [0.05 * Math.cos(a), 0.36 + 0.05 * Math.sin(a)] as const; }), 0.03, 0.004, rgb("#1d1430"))] } },
  { name: "box", solid: { shadow: 0.2, faces: [...box(-0.18, -0.18, 0, 0.36, 0.36, 0.28), ...box(-0.19, -0.05, 0, 0.38, 0.1, 0.29, PAPER)] } },
  { name: "jar", solid: { shadow: 0.17, faces: [...lathe([[0.15, 0], [0.17, 0.06], [0.17, 0.22], [0.12, 0.28]], 10), ...lathe([[0.13, 0.28], [0.13, 0.35]], 10, STEEL)] } },
  { name: "plant", solid: { shadow: 0.17, faces: [...lathe([[0.11, 0], [0.16, 0.18]], 8), ...lathe([[0.03, 0.18], [0.2, 0.3], [0.13, 0.44], [0, 0.56]], 7, LEAF)] } },
  { name: "book", solid: { shadow: 0.2, faces: [...box(-0.2, -0.15, 0, 0.4, 0.3, 0.05), ...box(-0.18, -0.14, 0.05, 0.37, 0.28, 0.07, PAPER), ...box(-0.2, -0.15, 0.12, 0.4, 0.3, 0.05)] } },
  { name: "ball", solid: { shadow: 0.17, faces: lathe([[0.06, 0], [0.15, 0.05], [0.19, 0.17], [0.15, 0.29], [0.06, 0.34]], 9) } },
];
export const COLORS = ["#dd8a43", "#ef6a5b", "#7a5cd6", "#2f9e6e", "#2f62c9", "#f6f4ee"];
export const SOLIDS = { person: PERSON, table: TABLE } as const;

/** Triangles for the graphics card: x y z, tone, r g b, and whether the color is its own. */
export function triangles(faces: readonly Face[]): Float32Array {
  const out: number[] = [];
  for (const f of faces) for (let i = 1; i + 1 < f.at.length; i++) for (const p of [f.at[0]!, f.at[i]!, f.at[i + 1]!]) out.push(...p, f.tone, ...(f.own ?? [1, 1, 1]), f.own ? 1 : 0);
  return new Float32Array(out);
}
