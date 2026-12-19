// Fetches the photos an app lists in apps/<dir>/photos.json and writes web-ready files:
//   public/photos/<name>-<width>.avif and .webp for each width, never wider than the original,
//   public/photos/<name>-full.jpg for the one photo marked "og": true (the share image),
//   src/photos.gen.json: per photo, its widths, aspect ratio, a 24px blurred placeholder (data URL)
//   and the dominant colour, so the page can paint a placeholder before the photo arrives.
// Each entry in photos.json (RECIPE.md section 3c):
//   { "name": "hero-terrace", "source": "pexels", "id": 11794317,
//     "page": "https://www.pexels.com/photo/...", "photographer": "...", "profile": "https://...",
//     "licence": "https://www.pexels.com/license/", "alt": "...", "use": "where and why",
//     "focus": "50% 60%", "widths": [640, 1024, 1600], "og": false }
// Only Pexels and Unsplash are allowed sources; the download URL is built from the id, never taken
// from the file, so a photos.json can't point the workflow at another host.
// Usage (in CI): node tools/photos/fetch.mjs apps/<dir>
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";

const dir = process.argv[2];
if (!dir || !/^apps\/[a-z0-9-]+$/.test(dir)) { console.error("Usage: fetch.mjs apps/<dir>"); process.exit(2); }
const list = JSON.parse(readFileSync(join(dir, "photos.json"), "utf8"));
const outDir = join(dir, "public", "photos");
mkdirSync(outDir, { recursive: true });

function sourceUrl(p) {
  if (p.source === "pexels" && /^\d+$/.test(String(p.id))) return `https://images.pexels.com/photos/${p.id}/pexels-photo-${p.id}.jpeg?cs=srgb&fm=jpg&w=3200`;
  if (p.source === "unsplash" && /^[A-Za-z0-9_-]+$/.test(String(p.id))) return `https://unsplash.com/photos/${p.id}/download?force=true&w=3200`;
  throw new Error(`${p.name}: source must be pexels or unsplash with a plain id`);
}

const gen = {};
for (const p of list) {
  if (!/^[a-z0-9-]+$/.test(p.name)) throw new Error(`bad name ${p.name}`);
  for (const k of ["photographer", "page", "licence", "alt", "use"]) if (!p[k]) throw new Error(`${p.name}: ${k} is required`);
  const url = sourceUrl(p);
  console.log(`Fetching ${p.name} from ${p.source} (${p.id})`);
  const res = await fetch(url, { redirect: "follow", headers: { "user-agent": "daily-sites-photos/1.0" } });
  if (!res.ok) throw new Error(`${p.name}: HTTP ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  const img = sharp(buf).rotate();
  const meta = await img.metadata();
  const w0 = meta.width, h0 = meta.height;
  const widths = (p.widths ?? [640, 1024, 1600]).filter((w) => w <= w0);
  if (!widths.length) widths.push(w0);
  for (const w of widths) {
    const r = sharp(buf).rotate().resize({ width: w, withoutEnlargement: true });
    await r.clone().avif({ quality: 52, effort: 6 }).toFile(join(outDir, `${p.name}-${w}.avif`));
    await r.clone().webp({ quality: 74, effort: 6 }).toFile(join(outDir, `${p.name}-${w}.webp`));
  }
  // A JPEG only for the photo used as the share image (og:image), which some apps can't read as AVIF.
  if (p.og) await sharp(buf).rotate().resize({ width: 1600, withoutEnlargement: true }).jpeg({ quality: 78, mozjpeg: true }).toFile(join(outDir, `${p.name}-full.jpg`));
  const tiny = await sharp(buf).rotate().resize({ width: 24 }).blur(1.2).webp({ quality: 40 }).toBuffer();
  const { dominant } = await sharp(buf).stats();
  gen[p.name] = {
    widths, ratio: +(w0 / h0).toFixed(4), focus: p.focus ?? "50% 50%", alt: p.alt,
    placeholder: `data:image/webp;base64,${tiny.toString("base64")}`,
    colour: `rgb(${dominant.r} ${dominant.g} ${dominant.b})`,
    credit: { photographer: p.photographer, profile: p.profile ?? null, page: p.page, source: p.source },
  };
}
writeFileSync(join(dir, "src", "photos.gen.json"), JSON.stringify(gen, null, 2) + "\n");
console.log(`Wrote ${Object.keys(gen).length} photos to ${outDir} and src/photos.gen.json`);
if (!existsSync(join(dir, "public", "photos", "CREDITS.md"))) console.warn("::warning::public/photos/CREDITS.md is missing (RECIPE.md section 3c)");
