// A photo from the phone, made small enough to seal and keep: 960 px at most, 90 kB at most.

import { el } from "./el.ts";

type Kid = Parameters<typeof el>[2];

const SIDE = 960;
const MOST = 90_000;

export async function shrink(file: Blob): Promise<Uint8Array | null> {
  try {
    const img = await createImageBitmap(file, { imageOrientation: "from-image" });
    for (const [side, q] of [[SIDE, 0.75], [SIDE, 0.55], [720, 0.5], [540, 0.45]] as const) {
      const k = Math.min(1, side / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      [c.width, c.height] = [Math.max(1, Math.round(img.width * k)), Math.max(1, Math.round(img.height * k))];
      c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
      const out = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", q));
      if (out && out.size <= MOST) return new Uint8Array(await out.arrayBuffer());
    }
  } catch { /* not a picture this browser can read */ }
  return null;
}

/** A button that takes a photo. `on` gets null when it could not be read. */
export function photoButton(text: Kid, on: (photo: Uint8Array | null) => void): HTMLElement {
  return el("label", { class: "quiet file" }, text, el("input", { type: "file", accept: "image/*", class: "hide", onchange: (e) => {
    const f = (e.target as HTMLInputElement).files?.[0];
    if (f) void shrink(f).then(on);
  } }));
}
export function picture(photo: Uint8Array, alt: string): HTMLImageElement {
  const url = URL.createObjectURL(new Blob([photo as Uint8Array<ArrayBuffer>]));
  return el("img", { src: url, alt, class: "photo", onload: () => URL.revokeObjectURL(url) });
}
