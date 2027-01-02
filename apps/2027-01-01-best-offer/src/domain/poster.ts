// What the seller says about a thing, and its photo. It is kept in one file, and the contract keeps
// the file's fingerprint, so a seller can't change the picture once offers are in.

import { plain, type Outline } from "./fit.ts";

export const COLORS = { lime: "#c6f11f", sky: "#6cc5ff", pink: "#ff9fce", yellow: "#ffd400" } as const;
export type Color = keyof typeof COLORS;
export interface Words {
  /** Who sells: a shop, a school, a person. */
  by: string;
  note: string;
  /** Where to collect it. */
  place: string;
  color: Color;
}
export interface Picture {
  /** True when the thing was cut out of its background. */
  cut: boolean;
  outline: Outline;
}
export interface Poster extends Words { picture: Picture | null; image: Uint8Array | null }

export const THING_MAX = 40, BY_MAX = 28, NOTE_MAX = 90, PLACE_MAX = 48;
const BAD = /[\u0000-\u001f\u007f\u200e\u200f\u202a-\u202e\u2066-\u2069]/g;
/** One line, no control characters, not too long, no half characters. */
export const tidy = (text: string, max: number): string => [...text.replace(BAD, " ").replace(/\s+/g, " ").trim()].slice(0, max).join("").trim();

const inUnit = (a: unknown): a is number[] => Array.isArray(a) && a.length > 0 && a.length <= 64 && a.every((x) => typeof x === "number" && x >= 0 && x <= 1);

export function packPoster(p: Poster): Uint8Array {
  const o = p.picture?.outline;
  const head = new TextEncoder().encode(JSON.stringify([1, p.by, p.note, p.place, p.color, p.picture && o ? [p.picture.cut ? 1 : 0, Number(o.ratio.toFixed(4)), o.left, o.right] : 0]));
  const image = p.image ?? new Uint8Array();
  const out = new Uint8Array(2 + head.length + image.length);
  new DataView(out.buffer).setUint16(0, head.length);
  out.set(head, 2);
  out.set(image, 2 + head.length);
  return out;
}
/** Null for anything that isn't a poster: anyone can name any file. */
export function unpackPoster(bytes: Uint8Array): Poster | null {
  try {
    const n = new DataView(bytes.buffer, bytes.byteOffset).getUint16(0);
    const r = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes.subarray(2, 2 + n))) as unknown[];
    if (r[0] !== 1 || ![r[1], r[2], r[3]].every((x) => typeof x === "string")) return null;
    const image = bytes.slice(2 + n), pic = r[5];
    let picture: Picture | null = null;
    if (Array.isArray(pic) && image.length > 0) {
      const [cut, ratio, left, right] = pic as unknown[];
      if (typeof ratio !== "number" || !(ratio > 0.05 && ratio < 20)) return null;
      picture = cut === 1 && inUnit(left) && inUnit(right) ? { cut: true, outline: { ratio, left, right } } : { cut: false, outline: plain(ratio) };
    }
    return {
      by: tidy(r[1] as string, BY_MAX), note: tidy(r[2] as string, NOTE_MAX), place: tidy(r[3] as string, PLACE_MAX),
      color: typeof r[4] === "string" && Object.hasOwn(COLORS, r[4]) ? (r[4] as Color) : "lime", picture, image: picture ? image : null,
    };
  } catch { return null; }
}
