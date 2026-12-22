// Searches a museum or library collection and writes candidates the builder can look at:
//   <out>/<source>-<slug>.json: per item its id, title, maker, date, rights statement, image size and page,
//   <out>/<source>-<slug>.jpg: a contact sheet (at most 400 kB) with each id printed under its picture.
// Only items whose own record passes the rights test in fetch.mjs appear.
//   node tools/photos/search.mjs met "lobster medium:Prints" --n 24 --out search
// A query of the form "id:<id>" writes one image large, under a 0 to 1000 grid, for drawing a cut-out path.
// Add "box:x0,y0,x1,y1" to zoom in; the grid keeps the coordinates of the whole image.
//   node tools/photos/search.mjs pexels "id:5530168 box:200,300,600,700" --out search
// Pexels and Unsplash answer searches only with an API key, so for them only "id:" works.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";
import { COLLECTIONS, COMMONS_PROPS, download, getJson, isMain, original } from "./fetch.mjs";

const MAX_SHEET = 400_000;

// "lobster medium:Prints genre:"Wood engravings"" -> { words: "lobster", filters: { medium: "Prints", ... } }
export function parseQuery(q) {
  const filters = {};
  const words = q.replace(/(^|\s)([a-z]+):(?:"([^"]*)"|(\S+))/g, (_, s, k, quoted, bare) => { filters[k] = quoted ?? bare; return " "; }).replace(/\s+/g, " ").trim();
  return { words, filters };
}
export const slugOf = (q) => q.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60).replace(/-$/, "") || "all";

const enc = encodeURIComponent;
const params = (o) => Object.entries(o).filter(([, v]) => v !== undefined && v !== "").map(([k, v]) => `${enc(k)}=${enc(v)}`).join("&");

// Runs `work` over `items`, a few at a time, and stops once `n` results have passed.
async function gather(items, n, work, stats, lanes = 5) {
  const good = [];
  let next = 0;
  await Promise.all(Array.from({ length: lanes }, async () => {
    while (next < items.length && good.filter(Boolean).length < n) {
      const at = next++;
      try {
        const r = await work(items[at]);
        stats.checked++;
        if (r.refused) stats.refused[r.refused] = (stats.refused[r.refused] ?? 0) + 1; else good[at] = r;
      } catch (e) { stats.failed++; console.warn(`  ${items[at]?.id ?? items[at]}: ${e.message}`); }
    }
  }));
  return good.filter(Boolean).slice(0, n);
}

async function byId(source, ids, n, stats) {
  const c = COLLECTIONS[source];
  return gather(ids, n, async (id) => c.parse(await getJson(c.url(id))), stats);
}

export const SEARCH = {
  met: {
    filters: ["medium", "department"],
    async find({ words, filters }, n, stats) {
      const url = `https://collectionapi.metmuseum.org/public/collection/v1.1/search?${params({ hasImages: true, medium: filters.medium, departmentId: filters.department, q: words || "*", limit: Math.min(100, n * 3), offset: 0 })}`;
      const d = await getJson(url);
      stats.total = d.total;
      return byId("met", d.objectIDs ?? [], n, stats);
    },
  },
  cleveland: {
    filters: ["type"],
    async find({ words, filters }, n, stats) {
      const d = await getJson(`https://openaccess-api.clevelandart.org/api/artworks/?${params({ q: words, type: filters.type, has_image: 1, limit: n, fields: "id,title,creators,culture,creation_date,share_license_status,copyright,url,images" })}&cc0`);
      stats.total = d.info?.total;
      return gather(d.data ?? [], n, async (x) => COLLECTIONS.cleveland.parse(x), stats);
    },
  },
  wellcome: {
    filters: ["genre"],
    async find({ words, filters }, n, stats) {
      const d = await getJson(`https://api.wellcomecollection.org/catalogue/v2/images?${params({ query: words, "source.genres.label": filters.genre, pageSize: Math.min(100, n) })}&locations.license=pdm,cc-0&include=source.contributors`);
      stats.total = d.totalResults;
      return gather(d.results ?? [], n, async (x) => { const r = COLLECTIONS.wellcome.parse(x); if (!r.refused) await COLLECTIONS.wellcome.more(r); return r; }, stats);
    },
  },
  rijksmuseum: {
    filters: ["type", "technique", "material", "creator", "description"],
    async find({ words, filters }, n, stats) {
      const d = await getJson(`https://data.rijksmuseum.nl/search/collection?${params({ title: words, ...filters, imageAvailable: true })}`);
      stats.total = d.partOf?.totalItems;
      return byId("rijksmuseum", (d.orderedItems ?? []).map((o) => o.id.split("/").pop()).slice(0, n * 3), n, stats);
    },
  },
  commons: {
    filters: ["category"],
    async find({ words, filters }, n, stats) {
      const api = "https://commons.wikimedia.org/w/api.php?action=query&format=json&";
      const pages = async (generator) => {
        const d = await getJson(`${api}${generator}&${COMMONS_PROPS}`);
        if (d.error) throw new Error(d.error.info);
        return Object.values(d.query?.pages ?? {}).sort((a, b) => (a.index ?? 0) - (b.index ?? 0));
      };
      const inCategory = (c) => pages(params({ generator: "categorymembers", gcmtype: "file", gcmlimit: 50, gcmtitle: `Category:${c}` }));
      let found = [];
      if (filters.category) found = await inCategory(filters.category);
      else try {
        found = await pages(params({ generator: "search", gsrnamespace: 6, gsrlimit: 50, gsrsearch: `${words} filetype:bitmap` }));
      } catch (e) {
        // File search is often refused as "too busy". Category names still answer.
        const [, names] = await getJson(`https://commons.wikimedia.org/w/api.php?${params({ action: "opensearch", format: "json", namespace: 14, limit: 5, search: words })}`);
        stats.note = `File search failed (${e.message}) Used these categories instead: ${names.join("; ") || "none matched"}`;
        for (const c of names) if (found.length < n * 3) found.push(...await inCategory(c.replace(/^Category:/, "")));
      }
      found = [...new Map(found.map((p) => [p.pageid, p])).values()];
      stats.total = found.length;
      return gather(found, n, async (p) => COLLECTIONS.commons.parse(p), stats);
    },
  },
};

// The Met's records don't give the image size: read it from the first bytes of the file.
async function measure(source, r) {
  if (r.width || !r.image) return;
  try { const m = await sharp(await download(r.image, COLLECTIONS[source].hosts, { range: "bytes=0-65535" }), { failOn: "none" }).metadata(); r.width = m.width; r.height = m.height; } catch { /* left empty */ }
}
async function measureIiif(source, r) {
  if (r.width || !r.iiif) return;
  try { const i = await getJson(`${r.iiif}/info.json`); r.width = i.width; r.height = i.height; } catch { /* left empty */ }
}

// ---------------------------------------------------------------- pictures

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
async function label(w, h, body) {
  const png = await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" font-family="DejaVu Sans, Liberation Sans, Helvetica, Arial, sans-serif">${body}</svg>`)).png().toBuffer();
  if ((await sharp(png).stats()).channels[3].max === 0) throw new Error("no font to print the ids with: install one (fonts-dejavu-core)");
  return png;
}
async function underLimit(pipe, limit = MAX_SHEET) {
  const raw = await pipe.png({ compressionLevel: 1 }).toBuffer();
  for (const scale of [1, 0.85, 0.7, 0.55]) for (const quality of [82, 70, 58, 46]) {
    const { width } = await sharp(raw).metadata();
    const jpg = await sharp(raw).resize({ width: Math.round(width * scale) }).jpeg({ quality, mozjpeg: true }).toBuffer();
    if (jpg.length <= limit) return jpg;
  }
  throw new Error("the sheet doesn't fit in 400 kB: ask for fewer items");
}

// items: [{ id, caption, thumb: Buffer | null }]
export async function contactSheet(items) {
  const cols = Math.min(4, items.length), cw = 300, ph = 280, lh = 48, gap = 12;
  const rows = Math.ceil(items.length / cols), W = cols * (cw + gap) + gap, H = rows * (ph + lh + gap) + gap;
  const layers = [];
  for (const [i, it] of items.entries()) {
    const x = gap + (i % cols) * (cw + gap), y = gap + Math.floor(i / cols) * (ph + lh + gap);
    if (it.thumb) {
      const { data, info } = await sharp(it.thumb).rotate().resize({ width: cw, height: ph, fit: "inside" }).flatten({ background: "#fff" }).toBuffer({ resolveWithObject: true });
      layers.push({ input: data, left: x + Math.floor((cw - info.width) / 2), top: y + ph - info.height });
    }
    const cap = it.caption.length > 44 ? `${it.caption.slice(0, 43)}…` : it.caption;
    layers.push({ input: await label(cw, lh, `<text x="0" y="22" font-size="20" font-weight="700">${esc(it.id)}</text><text x="0" y="41" font-size="13">${esc(cap)}</text>`), left: x, top: y + ph });
  }
  return underLimit(sharp({ create: { width: W, height: H, channels: 3, background: "#d9dcdf" } }).composite(layers));
}

// One image under a grid in the 0 to 1000 coordinates a cutout path uses.
export async function gridSheet(buf, box = [0, 0, 1000, 1000]) {
  const [x0, y0, x1, y1] = box;
  const { data, info } = await sharp(buf).rotate().flatten({ background: "#fff" }).toBuffer({ resolveWithObject: true });
  const left = Math.floor((x0 / 1000) * info.width), top = Math.floor((y0 / 1000) * info.height);
  const area = { left, top, width: Math.min(info.width - left, Math.max(1, Math.round(((x1 - x0) / 1000) * info.width))), height: Math.min(info.height - top, Math.max(1, Math.round(((y1 - y0) / 1000) * info.height))) };
  const pic = await sharp(data).extract(area).resize({ width: 1400, height: 1400, fit: "inside" }).toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = pic.info, m = 44, span = Math.max(x1 - x0, y1 - y0);
  const step = span > 500 ? 50 : span > 200 ? 20 : 10, strong = step * (step === 50 ? 2 : 5);
  let body = "";
  const line = (v, upright, at) => {
    const main = v % strong === 0, d = upright ? `x1="${at}" x2="${at}" y1="${m}" y2="${m + h}"` : `y1="${at}" y2="${at}" x1="${m}" x2="${m + w}"`;
    // A dark line with a light one inside it reads on any picture.
    body += `<line ${d} stroke="#000" stroke-opacity="${main ? 0.7 : 0.3}" stroke-width="${main ? 2.4 : 1.4}"/><line ${d} stroke="#fff" stroke-opacity="${main ? 0.95 : 0.55}" stroke-width="${main ? 1 : 0.6}"/>`;
    if (main) body += upright ? `<text x="${at}" y="${m - 10}" font-size="17" text-anchor="middle">${v}</text>` : `<text x="${m - 6}" y="${at + 6}" font-size="17" text-anchor="end">${v}</text>`;
  };
  for (let v = Math.ceil(x0 / step) * step; v <= x1; v += step) line(v, true, m + ((v - x0) / (x1 - x0)) * w);
  for (let v = Math.ceil(y0 / step) * step; v <= y1; v += step) line(v, false, m + ((v - y0) / (y1 - y0)) * h);
  const W = w + m + 24, H = h + m + 16;
  return underLimit(sharp({ create: { width: W, height: H, channels: 3, background: "#fff" } }).composite([{ input: pic.data, left: m, top: m }, { input: await label(W, H, body), left: 0, top: 0 }]));
}

// ---------------------------------------------------------------- the run

export function parseBox(s) {
  if (s === undefined) return undefined;
  const b = s.split(",").map(Number);
  if (b.length !== 4 || b.some((v) => !(v >= 0 && v <= 1000)) || b[2] - b[0] < 20 || b[3] - b[1] < 20) throw new Error("box must be x0,y0,x1,y1 from 0 to 1000, at least 20 wide and high");
  return b;
}
const publicFields = ({ id, title, maker, date, collection, page, rights, rightsUrl, width, height }) => ({ id, title, maker, date, collection, page, rights, rightsUrl, width, height });

export async function search(source, query, { n = 24, out }) {
  const { words, filters } = parseQuery(query);
  const file = join(out, `${source}-${slugOf(query)}`);
  const known = Object.hasOwn(SEARCH, source), stock = source === "pexels" || source === "unsplash";
  if (!known && !stock) throw new Error(`source must be one of ${Object.keys(SEARCH).join(", ")} (or pexels and unsplash with an id: query)`);
  mkdirSync(out, { recursive: true });

  if (filters.id) {
    const box = parseBox(filters.box);
    const { buf, record } = await original(source, filters.id);
    writeFileSync(`${file}.jpg`, await gridSheet(buf, box));
    const { width, height, autoOrient } = await sharp(buf).metadata();
    const size = { width: autoOrient?.width ?? width, height: autoOrient?.height ?? height };
    writeFileSync(`${file}.json`, JSON.stringify({ source, query, grid: box ?? [0, 0, 1000, 1000], items: [record ? { ...publicFields(record), ...(record.width ? {} : size) } : { id: filters.id, ...size }] }, null, 2) + "\n");
    console.log(`Wrote ${file}.jpg (grid) and .json`);
    return 1;
  }
  if (stock) throw new Error(`${source} answers searches only with an API key. Choose photos in the browser, then use "id:<id>" here for a cut-out grid.`);
  const unknown = Object.keys(filters).filter((k) => !SEARCH[source].filters.includes(k));
  if (unknown.length) throw new Error(`${source} has no filter ${unknown.join(", ")}. It has: ${SEARCH[source].filters.join(", ")}`);
  if (!words && !Object.keys(filters).length) throw new Error("the query is empty");

  const stats = { total: 0, checked: 0, failed: 0, refused: {} };
  const found = await SEARCH[source].find({ words, filters }, n, stats);
  const thumbs = await gather(found, found.length, async (r) => {
    await measure(source, r); await measureIiif(source, r);
    let thumb = null;
    try { thumb = await download(r.thumb, COLLECTIONS[source].hosts); } catch (e) { console.warn(`  ${r.id}: no thumbnail, ${e.message}`); }
    return { id: r.id, caption: r.title, thumb };
  }, { checked: 0, failed: 0, refused: {} }, source === "commons" ? 2 : 5); // Wikimedia throttles sooner than the others
  writeFileSync(`${file}.json`, JSON.stringify({ source, query, ...stats, items: found.map(publicFields) }, null, 2) + "\n");
  if (found.length) writeFileSync(`${file}.jpg`, await contactSheet(thumbs));
  console.log(`${source} "${query}": ${stats.total ?? "?"} matches, ${stats.checked} records read, ${found.length} usable${stats.failed ? `, ${stats.failed} failed` : ""}. ${JSON.stringify(stats.refused)}`);
  if (stats.note) console.log(stats.note);
  console.log(found.length ? `Wrote ${file}.jpg and .json` : `Nothing usable. Wrote ${file}.json only; try other words.`);
  return found.length;
}

if (isMain(import.meta.url)) {
  const args = process.argv.slice(2), opt = {};
  for (const k of ["--n", "--out"]) { const i = args.indexOf(k); if (i >= 0) [, opt[k.slice(2)]] = args.splice(i, 2); }
  const n = Number(opt.n ?? 24);
  if (args.length !== 2 || !opt.out || !(Number.isInteger(n) && n >= 1 && n <= 48)) { console.error('Usage: search.mjs <source> "<query>" [--n 1..48] --out <dir>'); process.exit(2); }
  try { await search(args[0], args[1], { n, out: opt.out }); } catch (e) { console.error(`::error::${e.message}`); process.exit(1); }
}
