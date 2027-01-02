// The width of a text in the headline face, for fitting names and prices.

const FACE = "700 100px 'Mozilla Headline'";
let ctx: CanvasRenderingContext2D | null = null;
const kept = new Map<string, number>();
/** At size 1. Only right once the font has loaded. */
export function measure(text: string): number {
  const have = kept.get(text);
  if (have !== undefined) return have;
  ctx ??= document.createElement("canvas").getContext("2d");
  if (!ctx) return text.length * 0.36;
  ctx.font = FACE;
  const w = ctx.measureText(text).width / 100;
  kept.set(text, w);
  return w;
}
/** The empty space the face leaves before a line's first letter, at size 1. */
export function bearing(text: string): number {
  ctx ??= document.createElement("canvas").getContext("2d");
  if (!ctx) return 0.02;
  ctx.font = FACE;
  return -ctx.measureText(text).actualBoundingBoxLeft / 100;
}
/** How far a line's middle stands above its baseline, at size 1: a span with no line height hangs there. */
let mid: number | null = null;
export function middle(): number {
  if (mid !== null) return mid;
  ctx ??= document.createElement("canvas").getContext("2d");
  if (!ctx) return 0.33;
  ctx.font = FACE;
  const m = ctx.measureText("H");
  return (mid = (m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 200);
}
export async function loadFaces(): Promise<void> {
  await Promise.all([document.fonts.load(FACE), document.fonts.load("500 16px 'Overpass Variable'"), document.fonts.load("700 16px 'Overpass Variable'")]).catch(() => undefined);
  kept.clear();
  mid = null;
}
