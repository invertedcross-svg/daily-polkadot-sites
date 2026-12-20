// Art-directed photographs (docs/design-standard.md, section 4). Each photo in photos.json is
// fetched and encoded by the "Fetch photos" workflow into public/photos as AVIF and WebP at a few
// widths, with a 24px blurred placeholder and its dominant colour in src/photos.gen.json. The
// placeholder paints first, the photo fades in over it once decoded, and nothing shifts.

import gen from "../photos.gen.json";
import { h } from "./dom.ts";

export type PhotoName = keyof typeof gen;
type Info = { widths: number[]; ratio: number; focus: string; alt: string; placeholder: string; colour: string; credit: { photographer: string; profile: string | null; page: string; source: string } };
const PHOTOS = gen as Record<string, Info>;

export interface PhotoOpts {
  /** The sizes attribute: how wide the photo is drawn at each breakpoint. */
  sizes?: string;
  /** For the largest image on the first screen: load first, never lazily. */
  eager?: boolean;
  /** Purely atmospheric photos behind text are silent to screen readers; the words carry the meaning. */
  decorative?: boolean;
  /** Override the focal point from photos.json (object-position). */
  focus?: string;
  /** A different photo, by name, for narrow screens (a tall crop from the same shoot). */
  narrow?: PhotoName;
  className?: string;
}

const srcset = (name: string, type: "avif" | "webp") =>
  PHOTOS[name].widths.map((w) => `./photos/${name}-${w}.${type} ${w}w`).join(", ");

/** A <picture> filling its box (object-fit: cover), with its placeholder behind it. */
export function photo(name: PhotoName, o: PhotoOpts = {}): HTMLElement {
  const p = PHOTOS[name];
  const sizes = o.sizes ?? "100vw";
  const narrow = o.narrow ? PHOTOS[o.narrow] : null;
  const widest = p.widths[p.widths.length - 1];
  const img = h("img", {
    src: `./photos/${name}-${widest}.webp`,
    srcset: srcset(name, "webp"),
    sizes,
    alt: o.decorative ? "" : p.alt,
    width: String(widest),
    height: String(Math.round(widest / p.ratio)),
    loading: o.eager ? "eager" : "lazy",
    decoding: "async",
    fetchpriority: o.eager ? "high" : "auto",
    style: `object-position:${o.focus ?? p.focus}`,
  });
  const done = () => frame.classList.add("is-loaded");
  img.addEventListener("load", done, { once: true });
  img.addEventListener("error", done, { once: true });
  const frame = h("figure.photo", {
    class: o.className,
    style: `--ph:url("${p.placeholder}");--ph-colour:${p.colour}`,
  },
    h("picture",
      narrow && o.narrow ? h("source", { media: "(max-width: 719px)", type: "image/avif", srcset: srcset(o.narrow, "avif"), sizes }) : null,
      narrow && o.narrow ? h("source", { media: "(max-width: 719px)", type: "image/webp", srcset: srcset(o.narrow, "webp"), sizes }) : null,
      h("source", { type: "image/avif", srcset: srcset(name, "avif"), sizes }),
      img,
    ),
  );
  if (narrow && o.narrow) frame.style.setProperty("--focus-narrow", narrow.focus);
  if (img.complete && img.naturalWidth) queueMicrotask(done);
  return frame;
}

/** One line crediting the photographers of the photos named, for the footer. */
export function credits(names: PhotoName[]): string {
  const people = [...new Set(names.map((n) => PHOTOS[n].credit.photographer))];
  const list = people.length > 1 ? `${people.slice(0, -1).join(", ")} and ${people[people.length - 1]}` : people[0];
  return `Photographs by ${list}, on Pexels.`;
}
