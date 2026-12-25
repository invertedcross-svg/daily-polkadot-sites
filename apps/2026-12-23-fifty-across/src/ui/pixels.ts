// Small pictures, drawn pixel by pixel. "x" takes the text color, "o" is white, "y" is the sun.

const ART = {
  close: ["xx...xx", ".xx.xx.", "..xxx..", ".xx.xx.", "xx...xx"],
  left: ["...x", "..xx", ".xxx", "xxxx", ".xxx", "..xx", "...x"],
  right: ["x...", "xx..", "xxx.", "xxxx", "xxx.", "xx..", "x..."],
  list: ["xx.xxxxxxx", "..........", "xx.xxxxxxx", "..........", "xx.xxxxxxx"],
  up: ["...x...", "..xxx..", ".xxxxx.", "xxxxxxx"],
  down: ["xxxxxxx", ".xxxxx.", "..xxx..", "...x..."],
  erase: ["...xxxxxxx", "..xx.xx.xx", ".xxxx..xxx", "xxxxxxxxxx", ".xxxx..xxx", "..xx.xx.xx", "...xxxxxxx"],
  lock: ["..xxxx..", ".xx..xx.", ".xx..xx.", "xxxxxxxx", "xyyyyyyx", "xyyxxyyx", "xyyxxyyx", "xyyyyyyx", "xxxxxxxx"],
  file: ["xxxxxxx...", "xoooooxx..", "xoxxxoxxx.", "xoooooooox", "xoxxxxxxox", "xoooooooox", "xoxxxxxxox", "xoooooooox", "xoxxxxooox", "xoooooooox", "xxxxxxxxxx"],
  coin: ["..xxxx..", ".xyyyyx.", "xyyxxyyx", "xyxyyyyx", "xyxyyyyx", "xyyxxyyx", ".xyyyyx.", "..xxxx.."],
  warn: [".....xx.....", "....xyyx....", "....xyyx....", "...xyyyyx...", "...xyxxyx...", "..xyyxxyyx..", "..xyyxxyyx..", ".xyyyyyyyyx.", ".xyyyxxyyyx.", "xyyyyyyyyyyx", "xxxxxxxxxxxx"],
  pen: ["........xx", ".......xyx", "......xyx.", ".....xyx..", "....xyx...", "...xyx....", "..xyx.....", ".xxx......", ".xx.......", "xxxxxxxxxx"],
} as const;
export type Art = keyof typeof ART;

const FILL: Record<string, string> = { x: "currentColor", o: "#ffffff", y: "var(--sun)" };
const NS = "http://www.w3.org/2000/svg";

function svg(w: number, h: number, px: number, paths: [string, string][]): SVGSVGElement {
  const el = document.createElementNS(NS, "svg");
  const box = { width: w * px, height: h * px, viewBox: `0 0 ${w} ${h}`, "shape-rendering": "crispEdges", "aria-hidden": "true" };
  for (const [k, v] of Object.entries(box)) el.setAttribute(k, String(v));
  for (const [fill, d] of paths) {
    const p = document.createElementNS(NS, "path");
    p.setAttribute("fill", fill);
    p.setAttribute("d", d);
    el.append(p);
  }
  return el;
}

export function art(name: Art, px = 2): SVGSVGElement {
  const rows: readonly string[] = ART[name];
  const by = new Map<string, string>();
  rows.forEach((r, y) => [...r].forEach((c, x) => { if (c !== ".") by.set(c, `${by.get(c) ?? ""}M${x} ${y}h1v1h-1z`); }));
  return svg(rows[0]!.length, rows.length, px, [...by].map(([c, d]) => [FILL[c]!, d]));
}

/** A puzzle in small: black squares, empty ones, filled ones, and the locked half in gray. */
export function thumb(shape: string, width: number, open: number, letters: readonly string[], px: number): SVGSVGElement {
  const w = width * 2 + 2, height = (shape.length / width) * 2 + 2;
  const paths: Record<string, string> = { "#ffffff": "", "var(--sun)": "", "var(--shade)": "" };
  [...shape].forEach((c, i) => {
    if (c === "#") return;
    const fill = letters[i] ? "var(--sun)" : i >= open ? "var(--shade)" : "#ffffff";
    paths[fill] += `M${(i % width) * 2 + 1} ${Math.floor(i / width) * 2 + 1}h2v2h-2z`;
  });
  return svg(w, height, px, [["var(--ink)", `M0 0h${w}v${height}h-${w}z`], ...Object.entries(paths)]);
}

/** A checker of two colors as a background image: how a 1990s screen drew gray. */
export function checker(a: string, b: string, size = 2): string {
  const c = document.createElement("canvas");
  c.width = size * 2;
  c.height = size * 2;
  const g = c.getContext("2d");
  if (!g) return "none";
  g.fillStyle = a;
  g.fillRect(0, 0, size * 2, size * 2);
  g.fillStyle = b;
  g.fillRect(0, 0, size, size);
  g.fillRect(size, size, size, size);
  return `url(${c.toDataURL()})`;
}
