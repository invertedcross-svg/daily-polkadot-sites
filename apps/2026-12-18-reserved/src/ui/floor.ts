import { s } from "./dom.ts";

/** The tables drawn from above, as the room might be laid: twos and fours round, sixes and eights
 *  long, a dot for each chair. A table just added springs in. */
export function floorPlan(tables: number[], before: Map<number, number>): SVGSVGElement {
  const seen = new Map<number, number>();
  const cols = 6, cell = 56, w = cols * cell;
  const rows = Math.max(1, Math.ceil(tables.length / cols));
  const svg = s("svg", { viewBox: `0 0 ${w} ${rows * cell}`, class: "floor-pic", role: "img", "aria-label": `${tables.length} tables: ${tables.join(", ")} seats` });
  tables.forEach((seats, i) => {
    const k = (seen.get(seats) ?? 0) + 1;
    seen.set(seats, k);
    const cx = (i % cols) * cell + cell / 2;
    const cy = Math.floor(i / cols) * cell + cell / 2;
    const g = s("g", { class: `tbl${k > (before.get(seats) ?? 0) ? " new" : ""}`, style: `transform-origin:${cx}px ${cy}px;--i:${i}` });
    const chairs: [number, number][] = [];
    if (seats <= 4) {
      const r = seats === 2 ? 9 : 12;
      g.append(s("circle", { cx, cy, r, class: "top" }));
      for (let c = 0; c < seats; c++) { const a = (Math.PI * 2 * c) / seats + (seats === 2 ? 0 : Math.PI / 4); chairs.push([cx + Math.cos(a) * (r + 7), cy + Math.sin(a) * (r + 7)]); }
    } else {
      const len = seats === 6 ? 30 : 38, wd = 14;
      g.append(s("rect", { x: cx - len / 2, y: cy - wd / 2, width: len, height: wd, rx: 4, class: "top" }));
      const per = seats / 2;
      for (let c = 0; c < per; c++) { const x = cx - len / 2 + (len / per) * (c + 0.5); chairs.push([x, cy - wd / 2 - 6], [x, cy + wd / 2 + 6]); }
    }
    for (const [x, y] of chairs) g.append(s("circle", { cx: x, cy: y, r: 2.6, class: "chair" }));
    svg.append(g);
  });
  return svg;
}
