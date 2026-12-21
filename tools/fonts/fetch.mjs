#!/usr/bin/env node
// Gets a build's fonts from their own publishers, at build time. Zero dependencies, Node 22.
//
//   node tools/fonts/fetch.mjs apps/<dir>           download, then write src/fonts.gen.css
//   node tools/fonts/fetch.mjs --check apps/<dir>   validate direction.json against the library, no network
//
// Reads apps/<dir>/direction.json `fonts` and design/type/library.json.
//   npm fonts        nothing to do: the app's package.json carries them
//   system stacks    nothing to do
//   url fonts        one file from the font's own repository, checked against its sha256
//   fontshare fonts  WOFF2 files and license text from Fontshare's kit download, written byte for byte
// Files land in public/fonts/. Neither that folder nor src/fonts.gen.css belongs in git.
// A fontshare font may list the static weights it needs: { "family": "...", "weights": [400, 700] }. Default: 400.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { brotliDecompressSync, inflateRawSync } from "node:zlib";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const FONTSHARE = "https://api.fontshare.com/v2/fonts/download/kit?f[]=";
const MAX_BYTES = 8 * 1024 * 1024;

export const slugOf = (family) => family.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const sha256 = (buf) => createHash("sha256").update(buf).digest("hex");

// ---------- the contract ----------

/** Problems that stop a font from being used at all (`refuse`) or that break the design rules (`rules`). */
export function validate(fonts, library, app) {
  const refuse = [], rules = [];
  const enabled = library.policy.classes_enabled;
  const byName = new Map(library.families.map((f) => [f.family, f]));
  if (!Array.isArray(fonts) || !fonts.length) return { refuse: ["direction.json lists no fonts. Add at least one."], rules };
  for (const font of fonts) {
    const entry = byName.get(font.family);
    if (!entry) { refuse.push(`${font.family}: not in design/type/library.json. Pick a listed family, or add it as the README there describes.`); continue; }
    if (!enabled.includes(entry.class) || entry.enabled === false) {
      refuse.push(`${font.family}: class ${entry.class} is not enabled (enabled: ${enabled.join(", ")}). Pick a class ${enabled.join(" or ")} family.`);
    }
    if (font.class !== undefined && font.class !== entry.class) rules.push(`${font.family}: direction.json says class ${font.class}, the library says ${entry.class}. Copy the library's value.`);
    if (font.role !== "display") continue;
    if (entry.tier === "default") rules.push(`${font.family}: default-tier families may not be the display face. Pick a fresh or rising one.`);
    // System stacks are on every phone already, so they do not wear out.
    const others = entry.get.system ? [] : entry.used_by.filter((u) => u.slice(0, u.lastIndexOf(":")) !== app);
    if (others.length) rules.push(`${font.family}: already used by ${others.join(", ")}. Pick a family with an empty used_by.`);
  }
  return { refuse, rules };
}

// ---------- downloading ----------

/** GET that follows redirects only while they stay on the allowed host, over https. */
export async function download(url, host, fetchImpl = fetch) {
  let at = new URL(url);
  for (let hop = 0; hop < 5; hop++) {
    if (at.protocol !== "https:" || at.host !== host) throw new Error(`refused ${at.protocol}//${at.host}: the library allows only https://${host}`);
    let res;
    for (let attempt = 1; ; attempt++) {
      try {
        res = await fetchImpl(at.href, { redirect: "manual", signal: AbortSignal.timeout(60_000) });
        if (res.status < 500) break;
        if (attempt === 3) break;
      } catch (e) { if (attempt === 3) throw e; }
      await new Promise((r) => setTimeout(r, 500 * attempt));
    }
    if (res.status >= 300 && res.status < 400) { at = new URL(res.headers.get("location"), at); continue; }
    if (res.status !== 200) throw new Error(`HTTP ${res.status} from ${at.href}`);
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length > MAX_BYTES) throw new Error(`${buf.length} bytes is over the ${MAX_BYTES} limit`);
    return buf;
  }
  throw new Error("too many redirects");
}

/** Minimal zip reader: [{ name, data() }] for stored and deflated entries. */
export function unzip(buf) {
  let end = buf.length - 22;
  while (end >= 0 && buf.readUInt32LE(end) !== 0x06054b50) end--;
  if (end < 0) throw new Error("not a zip file");
  const out = [];
  for (let i = 0, at = buf.readUInt32LE(end + 16), n = buf.readUInt16LE(end + 10); i < n; i++) {
    if (buf.readUInt32LE(at) !== 0x02014b50) throw new Error("damaged zip directory");
    const method = buf.readUInt16LE(at + 10), size = buf.readUInt32LE(at + 20);
    const nameLen = buf.readUInt16LE(at + 28), local = buf.readUInt32LE(at + 42);
    out.push({
      name: buf.toString("utf8", at + 46, at + 46 + nameLen),
      data() {
        const start = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
        const raw = buf.subarray(start, start + size);
        if (method === 0) return raw;
        if (method === 8) return inflateRawSync(raw, { maxOutputLength: MAX_BYTES });
        throw new Error(`zip method ${method} is not supported`);
      },
    });
    at += 46 + nameLen + buf.readUInt16LE(at + 30) + buf.readUInt16LE(at + 32);
  }
  return out;
}

/** The WOFF2 files in a Fontshare kit, with weight and style read from the kit's own CSS. */
export function readKit(zip) {
  const files = unzip(zip);
  const css = files.filter((f) => /\/WEB\/css\/[^/]+\.css$/.test(f.name)).map((f) => f.data().toString("utf8")).join("\n");
  const faces = [];
  for (const [, body] of css.matchAll(/@font-face\s*\{([^}]*)\}/g)) {
    const file = body.match(/fonts\/([^'")]+\.woff2)/)?.[1];
    const zipped = file && files.find((f) => f.name.endsWith(`/WEB/fonts/${file}`));
    if (!zipped) continue;
    faces.push({ file: basename(file), weight: body.match(/font-weight:\s*([^;]+);/)?.[1].trim() ?? "400", style: body.match(/font-style:\s*([^;]+);/)?.[1].trim() ?? "normal", data: zipped.data() });
  }
  const license = files.find((f) => /\/License\/.+\.txt$/.test(f.name));
  if (!faces.length) throw new Error("the kit holds no WOFF2 files");
  if (!license) throw new Error("the kit holds no license text");
  return { faces, license: license.data() };
}

// ---------- metrics for the fallback faces ----------

const WOFF2_TAGS = ("cmap head hhea hmtx maxp name OS/2 post cvt_ fpgm glyf loca prep CFF_ VORG EBDT EBLC gasp hdmx kern LTSH PCLT VDMX vhea vmtx BASE GDEF GPOS GSUB " +
  "EBSC JSTF MATH CBDT CBLC COLR CPAL SVG_ sbix acnt avar bdat bloc bsln cvar fdsc feat fmtx fvar gvar hsty just lcar mort morx opbd prop trak Zapf Silf Glat Gloc Feat Sill").split(" ");

function tablesOf(buf) {
  const tables = {};
  if (buf.toString("latin1", 0, 4) !== "wOF2") {
    for (let i = 0; i < buf.readUInt16BE(4); i++) {
      const at = 12 + i * 16, start = buf.readUInt32BE(at + 8);
      tables[buf.toString("latin1", at, at + 4)] = { data: buf.subarray(start, start + buf.readUInt32BE(at + 12)), transformed: false };
    }
    return tables;
  }
  let at = 48;
  const base128 = () => { let v = 0, b; do { b = buf[at++]; v = v * 128 + (b & 127); } while (b & 128); return v; };
  const dir = [];
  for (let i = 0; i < buf.readUInt16BE(12); i++) {
    const flags = buf[at++], known = flags & 63, version = flags >> 6;
    const tag = known === 63 ? buf.toString("latin1", at, (at += 4)) : WOFF2_TAGS[known];
    const length = base128();
    const transformed = tag === "glyf" || tag === "loca" ? version !== 3 : version !== 0;
    dir.push({ tag, transformed, length: transformed ? base128() : length });
  }
  const raw = brotliDecompressSync(buf.subarray(at, at + buf.readUInt32BE(20)));
  let from = 0;
  for (const t of dir) { tables[t.tag] = { data: raw.subarray(from, from + t.length), transformed: t.transformed }; from += t.length; }
  return tables;
}

function glyphLookup(cmap) {
  let best;
  for (let i = 0; i < cmap.readUInt16BE(2); i++) {
    const start = cmap.readUInt32BE(4 + i * 8 + 4), format = cmap.readUInt16BE(start);
    const unicode = cmap.readUInt16BE(4 + i * 8) === 0 || cmap.readUInt16BE(4 + i * 8) === 3;
    if (unicode && (format === 4 || format === 12) && !(best?.format > format)) best = { format, t: cmap.subarray(start) };
  }
  if (!best) return () => 0;
  const { t } = best;
  if (best.format === 12) return (code) => {
    for (let i = 0, at = 16; i < t.readUInt32BE(12); i++, at += 12) if (code >= t.readUInt32BE(at) && code <= t.readUInt32BE(at + 4)) return t.readUInt32BE(at + 8) + code - t.readUInt32BE(at);
    return 0;
  };
  return (code) => {
    const seg = t.readUInt16BE(6);
    for (let i = 0; i < seg; i += 2) {
      if (t.readUInt16BE(14 + i) < code) continue;
      const start = t.readUInt16BE(16 + seg + i);
      if (start > code) return 0;
      const delta = t.readUInt16BE(16 + 2 * seg + i), rangeAt = 16 + 3 * seg + i, range = t.readUInt16BE(rangeAt);
      if (!range) return (code + delta) & 0xffff;
      const glyph = t.readUInt16BE(rangeAt + range + 2 * (code - start));
      return glyph ? (glyph + delta) & 0xffff : 0;
    }
    return 0;
  };
}

// English letter frequency, with the space. Average width by these weights predicts line breaks.
const FREQUENCY = { a: 8.2, b: 1.5, c: 2.8, d: 4.3, e: 12.7, f: 2.2, g: 2, h: 6.1, i: 7, j: 0.15, k: 0.77, l: 4, m: 2.4, n: 6.7, o: 7.5, p: 1.9, q: 0.095, r: 6, s: 6.3, t: 9.1, u: 2.8, v: 0.98, w: 2.4, x: 0.15, y: 2, z: 0.074, " ": 18 };
// The same average, measured on the fonts phones and desktops carry (units per em).
const LOCAL = {
  sans: [["fallback", "Arial", 0.44704], ["fallback android", "Roboto", 0.44942]],
  serif: [["fallback", "Georgia", 0.44587], ["fallback android", "Noto Serif", 0.48636]],
};

/** Average width, ascent, descent and line gap of a TTF, OTF or WOFF2, in units per em. Default instance if variable. */
export function metricsOf(buf) {
  const t = tablesOf(buf), hhea = t.hhea.data, upm = t.head.data.readUInt16BE(18), long = hhea.readUInt16BE(34);
  const glyph = glyphLookup(t.cmap.data), hmtx = t.hmtx;
  const advance = (g) => { const i = Math.min(g, long - 1); return hmtx.data.readUInt16BE(hmtx.transformed ? 1 + i * 2 : i * 4); };
  let sum = 0, total = 0;
  for (const [ch, w] of Object.entries(FREQUENCY)) {
    const g = glyph(ch.codePointAt(0));
    if (!g) throw new Error(`no glyph for "${ch}"`);
    sum += advance(g) * w; total += w;
  }
  return { width: sum / total / upm, ascent: hhea.readInt16BE(4) / upm, descent: -hhea.readInt16BE(6) / upm, gap: hhea.readInt16BE(8) / upm };
}

// ---------- CSS ----------

const pct = (n) => `${(n * 100).toFixed(1)}%`;

export function cssFor(entry, faces) {
  const serif = entry.type.some((t) => t === "serif" || t === "slab");
  const out = faces.map((f) => `@font-face { font-family: "${entry.family}"; src: url("/fonts/${f.name}") format("${f.format}"); font-weight: ${f.weight}; font-style: ${f.style}; font-display: swap; }`);
  const stack = [`"${entry.family}"`];
  const main = faces.find((f) => f.style === "normal") ?? faces[0];
  let measured = true;
  try {
    const m = metricsOf(main.data);
    for (const [suffix, local, width] of LOCAL[serif ? "serif" : "sans"]) {
      const r = m.width / width, name = `${entry.family} ${suffix}`;
      out.push(`@font-face { font-family: "${name}"; src: local("${local}"); size-adjust: ${pct(r)}; ascent-override: ${pct(m.ascent / r)}; descent-override: ${pct(m.descent / r)}; line-gap-override: ${pct(m.gap / r)}; }`);
      stack.push(`"${name}"`);
    }
  } catch (e) {
    measured = false;
    out.push(`/* ${entry.family}: no matched fallback, its metrics could not be read (${e.message.replaceAll("*/", "")}) */`);
  }
  out.push(`:root { --font-${slugOf(entry.family)}: ${stack.join(", ")}, ${serif ? "serif" : "sans-serif"}; }`);
  return { css: out.join("\n"), measured };
}

const weightRange = (entry) => {
  const axis = entry.axes.map((a) => a.match(/^wght (\d+)-(\d+)$/)).find(Boolean);
  return axis ? `${axis[1]} ${axis[2]}` : entry.styles.match(/\d+/)?.[0] ?? "400";
};

async function facesFor(font, entry, dir, fetchImpl) {
  const slug = slugOf(entry.family);
  if (entry.get.url) {
    const { url, sha256: want, format } = entry.get;
    const name = `${slug}.${format}`, path = join(dir, name);
    let data = want && existsSync(path) ? readFileSync(path) : null, cached = true;
    if (!data || sha256(data) !== want) { data = await download(url, new URL(url).host, fetchImpl); cached = false; }
    if (want && sha256(data) !== want) throw new Error(`sha256 is ${sha256(data)}, the library expects ${want}. The file changed upstream: inspect it before updating the library.`);
    writeFileSync(path, data);
    return { faces: [{ name, data, weight: weightRange(entry), style: "normal", format: format === "ttf" ? "truetype" : format === "otf" ? "opentype" : format }], from: cached ? "cache" : new URL(url).host, unchecked: !want };
  }
  const weights = font.weights ?? [400];
  if (!weights.every((w) => Number.isInteger(w))) throw new Error("weights must be whole numbers");
  const kit = readKit(await download(`${FONTSHARE}${encodeURIComponent(`${entry.get.fontshare}@${weights.join(",")}`)}`, "api.fontshare.com", fetchImpl));
  const missing = weights.filter((w) => !kit.faces.some((f) => Number(f.weight) === w));
  if (missing.length) throw new Error(`Fontshare has no weight ${missing.join(", ")}. The library lists ${entry.styles}.`);
  writeFileSync(join(dir, `${slug}-LICENSE.txt`), kit.license);
  const faces = kit.faces.map((f) => { writeFileSync(join(dir, f.file), f.data); return { name: f.file, data: f.data, weight: f.weight, style: f.style, format: "woff2" }; });
  return { faces, from: "api.fontshare.com" };
}

// ---------- command ----------

export async function run(argv, { library, fetchImpl = fetch, log = console.log } = {}) {
  const check = argv.includes("--check"), target = argv.find((a) => !a.startsWith("--"));
  if (!target) { log("usage: node tools/fonts/fetch.mjs [--check] apps/<dir>"); return 2; }
  const app = resolve(target), contract = join(app, "direction.json");
  if (!existsSync(contract)) { log(`${basename(app)}: no direction.json, nothing to do`); return 0; }
  library ??= JSON.parse(readFileSync(join(ROOT, "design/type/library.json"), "utf8"));
  const fonts = JSON.parse(readFileSync(contract, "utf8")).fonts;
  const { refuse, rules } = validate(fonts, library, basename(app));
  const problems = check ? [...refuse, ...rules] : refuse;
  for (const p of problems) log(`FAIL  ${p}`);
  if (problems.length) return 1;
  if (check) { log(`ok    ${fonts.length} fonts match the library`); return 0; }

  const pkgPath = join(app, "package.json");
  const pkg = existsSync(pkgPath) ? JSON.parse(readFileSync(pkgPath, "utf8")) : {};
  const deps = { ...pkg.dependencies, ...pkg.devDependencies };
  const dir = join(app, "public/fonts"), css = [];
  const byName = new Map(library.families.map((f) => [f.family, f]));
  let failed = 0;
  const seen = new Set();
  for (const font of fonts) {
    const entry = byName.get(font.family);
    if (seen.has(font.family)) continue; // one family can hold two roles
    seen.add(font.family);
    if (entry.get.system) { log(`ok    ${font.family}: system stack, nothing to fetch`); continue; }
    if (entry.get.npm) {
      if (deps[entry.get.npm]) log(`ok    ${font.family}: npm ${entry.get.npm}@${deps[entry.get.npm]}`);
      else { failed++; log(`FAIL  ${font.family}: run npm install --package-lock-only -E ${entry.get.npm}@${entry.get.version} in the app (it writes package.json and the lockfile, and downloads no code)`); }
      continue;
    }
    try {
      mkdirSync(dir, { recursive: true });
      const got = await facesFor(font, entry, dir, fetchImpl);
      const made = cssFor(entry, got.faces);
      css.push(made.css);
      const kb = Math.round(got.faces.reduce((n, f) => n + f.data.length, 0) / 1024);
      log(`ok    ${font.family}: ${got.faces.length} file(s), ${kb} KB from ${got.from}${got.unchecked ? ", no sha256 on record" : ""}${made.measured ? "" : ", no matched fallback"}`);
    } catch (e) { failed++; log(`FAIL  ${font.family}: ${e.message}`); }
  }
  if (failed) return 1;
  if (css.length) {
    mkdirSync(join(app, "src"), { recursive: true });
    writeFileSync(join(app, "src/fonts.gen.css"), `/* Written by tools/fonts/fetch.mjs at build time. Do not edit or commit. */\n${css.join("\n")}\n`);
  }
  return 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exitCode = await run(process.argv.slice(2));
