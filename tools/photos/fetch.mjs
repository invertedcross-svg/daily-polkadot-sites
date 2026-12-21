// Fetches the images an app lists in apps/<dir>/photos.json and writes web-ready files:
//   public/photos/<name>-<width>.avif and .webp for each width, never wider than the original,
//   public/photos/<name>-full.jpg for the one photo marked "og": true (the share image),
//   src/photos.gen.json: per photo, its widths, aspect ratio, a 24px blurred placeholder (data URL),
//   the dominant colour, so the page can paint a placeholder before the photo arrives, and the credit.
// Stock photo entry ("pexels", "unsplash"; the builder supplies the credit):
//   { "name": "hero-terrace", "source": "pexels", "id": 11794317,
//     "page": "https://www.pexels.com/photo/...", "photographer": "...", "profile": "https://...",
//     "licence": "https://www.pexels.com/license/", "alt": "...", "use": "where and why",
//     "focus": "50% 60%", "widths": [640, 1024, 1600], "og": false }
// Collection entry ("met", "cleveland", "wellcome", "rijksmuseum", "commons"): name, source, id, alt and use.
// The script asks the collection for that id, refuses it unless the record says public domain or CC0,
// and takes the credit from the record.
// Any entry may add "cutout" (an SVG path in a 0 to 1000 box over the image), "shadow": true, and
// "treat": "threshold" (PNG) or "duotone", with "colors". design/assets.md explains all of them.
// The download URL is built from the source and id, never taken from the file, and collection images
// must sit on that collection's own image host, so a photos.json can't point the workflow elsewhere.
// Usage (in CI): node tools/photos/fetch.mjs apps/<dir>
import { readFileSync, writeFileSync, mkdirSync, existsSync, realpathSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import sharp from "sharp";

const UA = { "user-agent": "daily-sites-photos/1.0" };
const KIB = 1024;
// Budgets from design/mediums.md (entries photo and archive), applied to the file a phone picks.
const BUDGET = { photo: { phone: 1024, limit: 180 * KIB, say: "180 KiB" }, cutout: { phone: 640, limit: 80_000, say: "80 kB" } };
const LONG_EDGE = 3200;
const CREDITS_MARK = "<!-- Written by tools/photos/fetch.mjs. Delete this line to keep your own edits. -->";

// ---------------------------------------------------------------- requests

export async function request(url, { headers = {}, tries = 3 } = {}) {
  for (let i = 1; ; i++) {
    let res, err;
    try { res = await fetch(url, { redirect: "follow", headers: { ...UA, ...headers }, signal: AbortSignal.timeout(90_000) }); } catch (e) { err = e; }
    if (res?.ok) return res;
    const retry = err || res.status === 429 || res.status >= 500;
    if (!retry || i >= tries) throw err ?? new Error(`HTTP ${res.status} from ${new URL(url).host}`);
    const wait = Number(res?.headers.get("retry-after")) || 2 ** i;
    if (wait > 60) throw new Error(`HTTP ${res.status} from ${new URL(url).host}, which asks to wait ${wait} s`);
    await new Promise((r) => setTimeout(r, wait * 1000));
  }
}
export const getJson = async (url) => (await request(url)).json();

export function checkHost(url, hosts) {
  const u = new URL(url);
  if (u.protocol !== "https:" || !hosts.includes(u.host)) throw new Error(`image host ${u.host} isn't on the list for this source`);
  return u.href;
}
export async function download(url, hosts, headers) {
  if (hosts) checkHost(url, hosts);
  const res = await request(url, { headers });
  if (hosts) checkHost(res.url || url, hosts);
  return Buffer.from(await res.arrayBuffer());
}

// ---------------------------------------------------------------- collections
// parse(json) turns one API record into { id, title, maker, date, collection, page, rights, rightsUrl,
// width, height, image, thumb, refused }. refused is null only when the item's own rights field passes.

const CC0 = "https://creativecommons.org/publicdomain/zero/1.0/";
const PDM = "https://creativecommons.org/publicdomain/mark/1.0/";
const arr = (x) => (x == null ? [] : Array.isArray(x) ? x : [x]);
const text = (s) => String(s ?? "").replace(/<[^>]*>/g, " ").replace(/&nbsp;|&#160;/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/\s+/g, " ").trim();
const english = (x) => { // Rijksmuseum text: {en, nl}, a list of {@language, @value}, or a string
  if (x == null || typeof x === "string") return x ?? "";
  if (!Array.isArray(x) && (x.en || x.nl)) return arr(x.en ?? x.nl)[0];
  const l = arr(x); const hit = l.find((v) => v["@language"] === "en") ?? l[0];
  return hit?.["@value"] ?? (typeof hit === "string" ? hit : "");
};
const LABEL = "http://www.w3.org/2004/02/skos/core#prefLabel";

async function iiif(base, hosts, edge = LONG_EDGE) {
  checkHost(base, hosts);
  const info = await getJson(`${base}/info.json`);
  const scale = Math.min(1, edge / Math.max(info.width, info.height));
  return { width: info.width, height: info.height, image: `${base}/full/${Math.round(info.width * scale)},/0/default.jpg` };
}

export const COLLECTIONS = {
  met: {
    id: /^\d+$/, hosts: ["images.metmuseum.org", "images2.metmuseum.org"],
    url: (id) => `https://collectionapi.metmuseum.org/public/collection/v1/objects/${id}`,
    parse(d) {
      return {
        id: String(d.objectID), title: text(d.title) || d.objectName, maker: d.artistDisplayName || d.culture || "", date: d.objectDate || "",
        collection: "The Metropolitan Museum of Art", page: d.objectURL,
        rights: d.isPublicDomain === true ? "Public domain, open access (CC0)" : "", rightsUrl: CC0,
        width: null, height: null, image: d.primaryImage || null, thumb: d.primaryImageSmall || null,
        refused: d.isPublicDomain !== true ? "isPublicDomain is not true" : !d.primaryImage ? "the record has no image" : null,
      };
    },
  },
  cleveland: {
    id: /^\d+$/, hosts: ["openaccess-cdn.clevelandart.org"],
    url: (id) => `https://openaccess-api.clevelandart.org/api/artworks/${id}`,
    parse(json) {
      const d = json.data ?? json, im = d.images ?? {}, big = im.print ?? im.web;
      return {
        id: String(d.id), title: text(d.title), maker: d.creators?.[0]?.description || arr(d.culture)[0] || "", date: d.creation_date || "",
        collection: "The Cleveland Museum of Art", page: d.url,
        rights: d.share_license_status === "CC0" ? "CC0" : "", rightsUrl: CC0,
        width: Number(big?.width) || null, height: Number(big?.height) || null, image: big?.url ?? null, thumb: im.web?.url ?? null,
        refused: d.share_license_status !== "CC0" ? `share_license_status is ${d.share_license_status || "empty"}` : d.copyright ? "the record names a copyright holder" : !big ? "the record has no image" : null,
      };
    },
  },
  wellcome: {
    id: /^[a-z0-9]{8}$/, hosts: ["iiif.wellcomecollection.org"],
    url: (id) => `https://api.wellcomecollection.org/catalogue/v2/images/${id}?include=source.contributors`,
    parse(d) {
      const loc = arr(d.locations).find((l) => l.locationType?.id === "iiif-image"), lic = loc?.license?.id;
      const open = !arr(loc?.accessConditions).some((c) => c.status && c.status.id !== "open");
      const base = loc?.url?.replace(/\/info\.json$/, "");
      const makers = arr(d.source?.contributors).map((c) => c.agent?.label).filter(Boolean);
      return {
        id: d.id, title: text(d.source?.title), maker: (makers[0] ?? "").replace(/\.$/, ""), date: "", collection: "Wellcome Collection",
        page: `https://wellcomecollection.org/works/${d.source?.id}/images?id=${d.id}`,
        rights: { pdm: "Public Domain Mark", "cc-0": "CC0" }[lic] ?? "", rightsUrl: lic === "cc-0" ? CC0 : PDM,
        width: null, height: null, image: null, iiif: base, thumb: base ? `${base}/full/300,/0/default.jpg` : null,
        work: d.source?.id, refused: !["pdm", "cc-0"].includes(lic) ? `license is ${lic ?? "empty"}` : !open ? "access is not open" : null,
      };
    },
    // The date sits on the work, not on the image.
    async more(r) {
      const w = await getJson(`https://api.wellcomecollection.org/catalogue/v2/works/${r.work}?include=production`);
      r.date = w.production?.[0]?.dates?.[0]?.label ?? "";
    },
  },
  rijksmuseum: {
    id: /^\d+$/, hosts: ["iiif.micr.io"],
    url: (id) => `https://data.rijksmuseum.nl/${id}?_profile=edm-framed&_mediatype=application/ld%2Bjson`,
    parse(d) {
      const o = arr(d.aggregatedCHO)[0] ?? {}, rights = typeof d.edmRights === "string" ? d.edmRights : d.edmRights?.id ?? "";
      const kind = rights.match(/^https?:\/\/creativecommons\.org\/publicdomain\/(mark|zero)\/1\.0\/?$/)?.[1];
      const base = arr(d.isShownBy)[0]?.id?.match(/^(https:\/\/[^/]+\/[A-Za-z0-9]+)\/full\//)?.[1] ?? null;
      return {
        id: String(o.id ?? "").split("/").pop(), title: text(english(o.title)), maker: english(arr(o.creator)[0]?.[LABEL]), date: english(o.created),
        collection: "Rijksmuseum", page: arr(d.isShownAt)[0]?.id ?? o.id,
        rights: { mark: "Public Domain Mark", zero: "CC0" }[kind] ?? "", rightsUrl: kind === "zero" ? CC0 : PDM,
        width: null, height: null, image: null, iiif: base, thumb: base ? `${base}/full/300,/0/default.jpg` : null,
        refused: !kind ? `edmRights is ${rights || "empty"}` : !base ? "the record has no image" : null,
      };
    },
  },
  commons: {
    id: /^\d+$/, hosts: ["thumb.wikimedia.org"], // upload.wikimedia.org (the originals) answers 429 to a plain request
    url: (id) => `https://commons.wikimedia.org/w/api.php?action=query&format=json&pageids=${id}&${COMMONS_PROPS}`,
    parse(json) {
      const p = json.query ? Object.values(json.query.pages)[0] : json, i = p?.imageinfo?.[0];
      if (!i) return { id: String(p?.pageid ?? ""), refused: "no such file" };
      const m = Object.fromEntries(Object.entries(i.extmetadata ?? {}).map(([k, v]) => [k, v.value]));
      const cc0 = m.License === "cc0", pd = /^pd($|-)/.test(m.License ?? "") && m.Copyrighted === "False";
      // Wikimedia renders fixed widths only, each narrower than the original.
      const wide = [3840, 1920, 1280, 960].find((w) => w < i.width);
      const at = (w) => {
        const u = i.thumburl?.split("?")[0] ?? "", o = i.url.split("?")[0];
        if (/\d+px-[^/]*$/.test(u)) return u.replace(/\d+px-(?=[^/]*$)/, `${w}px-`);
        return `${o.replace("//upload.wikimedia.org/wikipedia/commons/", "//thumb.wikimedia.org/wikipedia/commons/thumb/")}/${w}px-${o.split("/").pop()}`;
      };
      return {
        id: String(p.pageid), title: text(m.ObjectName) || p.title.replace(/^File:|\.\w+$/g, ""), maker: text(m.Artist), date: text(m.DateTimeOriginal).replace(/^Unknown date$/i, ""),
        collection: "Wikimedia Commons", page: i.descriptionurl, rights: cc0 ? "CC0" : pd ? "Public domain" : "", rightsUrl: cc0 ? CC0 : i.descriptionurl,
        width: i.width, height: i.height, image: wide ? at(wide) : null, thumb: wide ? at(330) : null,
        refused: !(cc0 || pd) ? `license is ${m.LicenseShortName || "empty"}` : m.Restrictions ? `restricted: ${m.Restrictions}` : !/^image\//.test(i.mime) ? "not an image" : !wide ? "narrower than 961 px" : null,
      };
    },
  },
};
export const COMMONS_PROPS = "prop=imageinfo&iiprop=url%7Csize%7Cmime%7Cextmetadata&iiurlwidth=3840";

// One item's record, with the full-size image URL filled in. Throws when the rights test fails.
export async function collectionItem(source, id) {
  const c = COLLECTIONS[source];
  if (!c.id.test(String(id))) throw new Error(`${source}: bad id ${id}`);
  const r = c.parse(await getJson(c.url(id)));
  if (r.refused) throw new Error(`${source} ${id}: refused, ${r.refused}`);
  if (r.id !== String(id)) throw new Error(`${source} ${id}: the collection answered with item ${r.id || "(none)"}`);
  if (c.more) await c.more(r);
  if (r.iiif) Object.assign(r, await iiif(r.iiif, c.hosts));
  return r;
}

export function stockUrl(source, id, name = source) {
  if (source === "pexels" && /^\d+$/.test(String(id))) return `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?cs=srgb&fm=jpg&w=3200`;
  if (source === "unsplash" && /^[A-Za-z0-9_-]+$/.test(String(id))) return `https://unsplash.com/photos/${id}/download?force=true&w=3200`;
  throw new Error(`${name}: source must be pexels, unsplash, ${Object.keys(COLLECTIONS).join(", ")}, with a plain id`);
}
export async function original(source, id, name) {
  if (!Object.hasOwn(COLLECTIONS, source)) return { buf: await download(stockUrl(source, id, name)), record: null };
  const record = await collectionItem(source, id);
  return { buf: await download(record.image, COLLECTIONS[source].hosts), record };
}

// ---------------------------------------------------------------- photos.json

export function checkEntry(p) {
  if (!/^[a-z0-9-]+$/.test(p.name ?? "")) throw new Error(`bad name ${p.name}`);
  const need = Object.hasOwn(COLLECTIONS, p.source) ? ["id", "alt", "use"] : ["photographer", "page", "licence", "alt", "use"];
  for (const k of need) if (!p[k]) throw new Error(`${p.name}: ${k} is required`);
  if (!Object.hasOwn(COLLECTIONS, p.source)) stockUrl(p.source, p.id, p.name);
  else if (!COLLECTIONS[p.source].id.test(String(p.id))) throw new Error(`${p.name}: bad ${p.source} id ${p.id}`);
  if (p.cutout !== undefined && !isPath(p.cutout)) throw new Error(`${p.name}: cutout must be an SVG path (commands and numbers only, starting with M, at most 20000 characters)`);
  if (p.shadow && !p.cutout) throw new Error(`${p.name}: shadow needs a cutout`);
  if (p.treat !== undefined && !["threshold", "duotone"].includes(p.treat)) throw new Error(`${p.name}: treat must be threshold or duotone`);
  const colors = p.colors ?? [];
  if (!Array.isArray(colors) || colors.some((c) => !/^#[0-9a-f]{6}$/i.test(c))) throw new Error(`${p.name}: colors must be six-digit hex values`);
  if (p.treat === "duotone" && colors.length !== 2) throw new Error(`${p.name}: duotone needs "colors": [dark, light]`);
  if (p.level !== undefined && !(p.level > 0 && p.level < 255)) throw new Error(`${p.name}: level must be between 1 and 254`);
  if (p.widths && (!Array.isArray(p.widths) || !p.widths.length || p.widths.some((w) => !Number.isInteger(w) || w < 16 || w > 4000))) throw new Error(`${p.name}: widths must be whole numbers from 16 to 4000`);
}
export const isPath = (d) => typeof d === "string" && d.length <= 20_000 && /^\s*[Mm][MmLlHhVvCcSsQqTtAaZz0-9\s,.eE+-]+$/.test(d);

// ---------------------------------------------------------------- cut-outs and treatments

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

// The image masked by the path and trimmed to the path's bounds: { png, width, height, mask, box }.
export async function cutOut(buf, path) {
  const { data, info } = await sharp(buf).rotate().resize({ width: 4000, height: 4000, fit: "inside", withoutEnlargement: true })
    .flatten({ background: "#fff" }).toColourspace("srgb").raw().toBuffer({ resolveWithObject: true });
  const { width: W, height: H, channels } = info;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 1000 1000" preserveAspectRatio="none"><path fill-rule="evenodd" d="${path}"/></svg>`;
  const mask = await sharp(Buffer.from(svg)).ensureAlpha().extractChannel(3).raw().toBuffer();
  let l = W, t = H, r = -1, b = -1;
  for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) if (mask[i]) { if (x < l) l = x; if (x > r) r = x; if (y < t) t = y; if (y > b) b = y; }
  if (r < 0) throw new Error("the cutout path covers nothing: use coordinates from 0 to 1000");
  const box = { left: l, top: t, width: r - l + 1, height: b - t + 1 };
  const m = await sharp(mask, { raw: { width: W, height: H, channels: 1 } }).extract(box).extractChannel(0).raw().toBuffer();
  const png = await sharp(data, { raw: { width: W, height: H, channels } }).extract(box)
    .joinChannel(m, { raw: { width: box.width, height: box.height, channels: 1 } }).png({ compressionLevel: 3 }).toBuffer();
  return { png, width: box.width, height: box.height, mask: m, box };
}

// A soft black silhouette on a canvas wider than the object by `pad` on every side.
export async function shadowOf(cut, objectWidth = 480) {
  const w = Math.min(objectWidth, cut.width), h = Math.max(1, Math.round((cut.height * w) / cut.width)), pad = Math.max(4, Math.round(0.08 * Math.max(w, h)));
  const small = await sharp(cut.mask, { raw: { width: cut.width, height: cut.height, channels: 1 } }).resize(w, h, { fit: "fill" }).extractChannel(0).raw().toBuffer();
  const W = w + 2 * pad, H = h + 2 * pad, wide = Buffer.alloc(W * H);
  for (let y = 0; y < h; y++) small.copy(wide, (y + pad) * W + pad, y * w, (y + 1) * w);
  const soft = await sharp(wide, { raw: { width: W, height: H, channels: 1 } }).blur(pad / 3).linear(0.45, 0).extractChannel(0).raw().toBuffer();
  const out = Buffer.alloc(W * H * 4);
  for (let i = 0; i < soft.length; i++) out[i * 4 + 3] = soft[i];
  const pct = (n) => `${+((-100 * pad) / n).toFixed(2)}%`;
  return { image: sharp(out, { raw: { width: W, height: H, channels: 4 } }), insetX: pct(w), insetY: pct(h) };
}

export function otsu(grey) { // the grey level that best splits ink from paper
  const hist = new Float64Array(256); for (const g of grey) hist[g]++;
  let sum = 0; for (let i = 0; i < 256; i++) sum += i * hist[i];
  let wB = 0, sB = 0, best = -1, first = 127, last = 127;
  for (let i = 0; i < 256; i++) {
    wB += hist[i]; if (!wB) continue; const wF = grey.length - wB; if (!wF) break;
    sB += i * hist[i]; const v = wB * wF * (sB / wB - (sum - sB) / wF) ** 2;
    if (v > best) { best = v; first = last = i; } else if (v === best) last = i;
  }
  return Math.round((first + last) / 2);
}

// One output size of a cut-out or treated image, as a sharp pipeline ready to encode.
export async function render(src, width, { treat, colors = [], level } = {}) {
  const sized = sharp(src).rotate().resize({ width, withoutEnlargement: true });
  if (!treat) return sized;
  const { data, info } = await sized.toColourspace("srgb").ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const n = info.width * info.height, grey = new Uint8Array(n), seen = [];
  for (let i = 0; i < n; i++) {
    grey[i] = Math.round(0.2126 * data[i * 4] + 0.7152 * data[i * 4 + 1] + 0.0722 * data[i * 4 + 2]);
    if (data[i * 4 + 3] > 127) seen.push(grey[i]);
  }
  if (treat === "threshold") {
    const cut = level ?? otsu(seen), ink = rgb(colors[0] ?? "#000000");
    for (let i = 0; i < n; i++) data.set([...ink, grey[i] <= cut && data[i * 4 + 3] > 127 ? 255 : 0], i * 4);
  } else {
    // Stretch the middle 98% of the tones over the two colors.
    seen.sort((a, b) => a - b);
    const lo = seen[Math.floor(seen.length * 0.01)] ?? 0, hi = seen[Math.floor(seen.length * 0.99)] ?? 255, [dark, light] = colors.map(rgb);
    for (let i = 0; i < n; i++) {
      const k = Math.min(1, Math.max(0, (grey[i] - lo) / Math.max(1, hi - lo)));
      for (let c = 0; c < 3; c++) data[i * 4 + c] = Math.round(dark[c] + (light[c] - dark[c]) * k);
    }
  }
  return sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } });
}

async function meanColour(png) { // of the opaque pixels
  const { data } = await sharp(png).resize({ width: 64 }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const s = [0, 0, 0]; let n = 0;
  for (let i = 0; i < data.length; i += 4) if (data[i + 3] > 127) { n++; for (let c = 0; c < 3; c++) s[c] += data[i + c]; }
  return s.map((v) => Math.round(v / Math.max(1, n)));
}

// ---------------------------------------------------------------- one entry

export const creditLine = (r) => [[r.title.replace(/\.$/, ""), r.maker, r.date.replace(/^\[(.*)\]$/, "$1")].filter(Boolean).join(", "), `${r.collection}, ${r.rights}`].join(". ") + ".";

export async function processPhoto(p, buf, record, outDir) {
  const special = Boolean(p.cutout || p.treat);
  const out = (file) => join(outDir, file);
  const sizes = {};
  const save = async (w, ext, pipe) => { const i = await pipe.toFile(out(`${p.name}-${w}.${ext}`)); (sizes[w] ??= {})[ext] = i.size; };
  const cut = p.cutout ? await cutOut(buf, p.cutout) : null;
  const src = cut?.png ?? buf;
  const meta = await sharp(src).metadata();
  const w0 = cut?.width ?? meta.autoOrient?.width ?? meta.width, h0 = cut?.height ?? meta.autoOrient?.height ?? meta.height;
  const widths = (p.widths ?? (cut ? [320, 640, 960] : [640, 1024, 1600])).filter((w) => w <= w0);
  if (!widths.length) widths.push(w0);
  const dropped = (p.widths ?? []).filter((w) => w > w0);
  if (dropped.length) console.warn(`${p.name}: ${dropped.join(", ")} px skipped, the ${cut ? "cut-out" : "image"} is only ${w0} px wide`);
  for (const w of widths) {
    const r = await render(src, w, p);
    if (p.treat === "threshold") await save(w, "png", r.png({ palette: true, colours: 2, dither: 0, compressionLevel: 9 }));
    else {
      await save(w, "avif", r.clone().avif({ quality: 52, effort: 6 }));
      await save(w, "webp", r.clone().webp({ quality: 74, effort: 6 }));
    }
  }
  // A JPEG only for the photo used as the share image (og:image), which some apps can't read as AVIF.
  if (p.og) await sharp(buf).rotate().resize({ width: 1600, withoutEnlargement: true }).jpeg({ quality: 78, mozjpeg: true }).toFile(out(`${p.name}-full.jpg`));

  const small = special ? await (await render(src, Math.min(widths[0], 320), p)).png().toBuffer() : buf;
  const tiny = await sharp(small).rotate().resize({ width: 24 }).blur(1.2).webp({ quality: 40 }).toBuffer();
  const colour = special ? await meanColour(small) : await sharp(buf).stats().then(({ dominant: d }) => [d.r, d.g, d.b]);
  const g = {
    widths, ratio: +(w0 / h0).toFixed(4), focus: p.focus ?? "50% 50%", alt: p.alt,
    placeholder: `data:image/webp;base64,${tiny.toString("base64")}`,
    colour: `rgb(${colour.join(" ")})`,
    credit: record
      ? { title: record.title, maker: record.maker, date: record.date, collection: record.collection, page: record.page, rights: record.rights, rightsUrl: record.rightsUrl, source: p.source, line: creditLine(record) }
      : { photographer: p.photographer, profile: p.profile ?? null, page: p.page, source: p.source },
  };
  if (special) { g.formats = p.treat === "threshold" ? ["png"] : ["avif", "webp"]; g.alpha = Boolean(cut) || p.treat === "threshold"; }
  if (p.shadow) {
    const s = await shadowOf(cut);
    await s.image.clone().avif({ quality: 45 }).toFile(out(`${p.name}-shadow.avif`));
    await s.image.clone().webp({ quality: 60, alphaQuality: 95 }).toFile(out(`${p.name}-shadow.webp`));
    g.shadow = { file: `${p.name}-shadow`, insetX: s.insetX, insetY: s.insetY };
  }
  // The file a phone picks from srcset: the first width at or above the target, in the best format.
  const b = g.alpha ? BUDGET.cutout : BUDGET.photo;
  const w = [...widths].sort((x, y) => x - y).find((x) => x >= b.phone) ?? Math.max(...widths), bytes = Math.min(...Object.values(sizes[w]));
  const over = bytes > b.limit ? `${p.name}: ${Math.round(bytes / KIB)} KiB at ${w} px, over the ${b.say} budget in design/mediums.md. Use a smaller width, a tighter cutout, or a plainer image.` : null;
  return { gen: g, phone: { width: w, bytes }, over };
}

// ---------------------------------------------------------------- the run

function creditsFile(gen) {
  const cell = (s) => String(s ?? "").replace(/\|/g, "\\|");
  const rows = Object.entries(gen).map(([name, { credit: c, alt }]) => c.photographer
    ? `| \`${name}-*\` | [${cell(alt)}](${c.page}) | ${cell(c.photographer)} | | ${c.source} | ${c.source === "pexels" ? "Pexels license" : "Unsplash license"} |`
    : `| \`${name}-*\` | [${cell(c.title)}](${c.page}) | ${cell(c.maker) || "Unknown"} | ${cell(c.date)} | ${c.collection} | [${c.rights}](${c.rightsUrl}) |`);
  return [CREDITS_MARK, "# Image credits", "", "| Files | Item | Maker | Date | Source | Rights |", "|---|---|---|---|---|---|", ...rows, ""].join("\n");
}

export async function run(dir) {
  const list = JSON.parse(readFileSync(join(dir, "photos.json"), "utf8"));
  list.forEach(checkEntry); // all of them before the first download
  if (new Set(list.map((p) => p.name)).size !== list.length) throw new Error("two entries share a name");
  const outDir = join(dir, "public", "photos");
  mkdirSync(outDir, { recursive: true });
  mkdirSync(join(dir, "src"), { recursive: true });
  const gen = {};
  let total = 0;
  for (const p of list) {
    console.log(`Fetching ${p.name} from ${p.source} (${p.id})`);
    let done;
    try {
      const { buf, record } = await original(p.source, p.id, p.name);
      done = await processPhoto(p, buf, record, outDir);
    } catch (e) { throw new Error(`${p.name}: ${e.message}`, { cause: e }); }
    gen[p.name] = done.gen;
    total += done.phone.bytes;
    console.log(`  ${done.gen.credit.line ?? done.gen.credit.photographer} | phone file ${done.phone.width} px, ${Math.round(done.phone.bytes / KIB)} KiB`);
    if (done.over) console.warn(`::warning::${done.over}`);
  }
  writeFileSync(join(dir, "src", "photos.gen.json"), JSON.stringify(gen, null, 2) + "\n");
  console.log(`Wrote ${Object.keys(gen).length} photos to ${outDir} and src/photos.gen.json (phone files: ${Math.round(total / KIB)} KiB in all)`);
  const credits = join(outDir, "CREDITS.md");
  const mine = !existsSync(credits) || readFileSync(credits, "utf8").startsWith(CREDITS_MARK);
  if (mine) writeFileSync(credits, creditsFile(gen));
  else for (const [name, g] of Object.entries(gen)) if (!readFileSync(credits, "utf8").includes(name)) console.warn(`::warning::public/photos/CREDITS.md has no row for ${name} (${g.credit.page})`);
}

export const isMain = (url) => Boolean(process.argv[1]) && url === pathToFileURL(realpathSync(process.argv[1])).href;
if (isMain(import.meta.url)) {
  const dir = process.argv[2];
  if (!dir || !/^apps\/[a-z0-9-]+$/.test(dir)) { console.error("Usage: fetch.mjs apps/<dir>"); process.exit(2); }
  await run(dir);
}
