// Is this build a repeat? Measures the first phone screen and compares it with the builds in
// design/ledger.jsonl. A page can pass every taste rule and still be the sixteenth copy, so this
// check compares builds with each other instead of judging one alone.
//
//   node tools/quality/sameness.mjs <app-dir> <out-dir> [--enforce]   compare, write lint/sameness.*
//   node tools/quality/sameness.mjs <app-dir> <out-dir> --record      also write this build's line
//                                                                     into design/ledger.jsonl
//   node tools/quality/sameness.mjs --pairs                           every pair in the ledger, for tuning
//
// Four measures, cheapest first:
//   contract   the measured page against apps/<dir>/direction.json: the ground's band and color, the
//              dealt hue, the dealt medium present in the first viewport, the radii, and a working
//              control with its top edge above 600 px. Fonts and sizes are type.mjs's job.
//   retired    a cream, off-white or near-black ground blocks whatever the contract says.
//   traits     seven traits of the first screen. Sharing LIMITS.traits or more with any one of the
//              last LIMITS.window builds blocks: that is one design system used twice.
//   silhouette the first screen as 39 by 84 blurred greys. A match at or above LIMITS.silhouette
//              with any earlier build blocks: that is the same page in new colors.
//
// Calibration, 21 Dec 2026: 16 builds and 10 control pages, 325 pairs.
//   traits      two different designs never shared more than 3. Two pages from one design system
//               (two GOV.UK pages) shared 6. The limit is 4.
//   silhouette  different builds matched 0.56 at most. A screen against its own dark scheme matched
//               0.8 or more in 46 of 73 cases. The limit is 0.7.
// What traits and silhouettes do not see: 14 of those 16 builds are one look to a person (pale paper,
// an intro paragraph, a card), yet share 0 to 3 traits, because the old recipe varied fonts and
// accents on purpose. That look is stopped by the retired grounds (15 of the 16 block there), the
// contract checks, the 30-word first screen and the critic's contact sheet. Tune the limits in the
// retro as the ledger grows: run --pairs and keep each limit above every pair of different designs.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const LIMITS = { window: 10, traits: 4, silhouette: 0.7, skeleton: 0.34, hue: 20, groundDelta: 0.04 };
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const LEDGER = path.join(ROOT, "design", "ledger.jsonl");

// ---------- color ----------
export function oklch([r, g, b]) {
  const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  const [R, G, B] = [lin(r), lin(g), lin(b)];
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B);
  const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
  const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const Bb = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  const C = Math.hypot(A, Bb);
  return { L, C, h: C < 0.004 ? null : (Math.atan2(Bb, A) * 180 / Math.PI + 360) % 360 };
}
export const hex = (c) => "#" + c.slice(0, 3).map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");
export function parseColor(v) { // #rgb, #rrggbb, rgb(), oklch() from a contract
  if (Array.isArray(v)) return oklch(v);
  let m = /^#([0-9a-f]{3})$/i.exec(v); if (m) return oklch([...m[1]].map((x) => parseInt(x + x, 16)));
  m = /^#([0-9a-f]{6})/i.exec(v); if (m) return oklch([0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16)));
  m = /^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/i.exec(v); if (m) return oklch([+m[1], +m[2], +m[3]]);
  m = /^oklch\(\s*([\d.]+)(%?)\s+([\d.]+)\s+([\d.]+)/i.exec(v); if (m) { const C = +m[3]; return { L: m[2] ? +m[1] / 100 : +m[1], C, h: C < 0.004 ? null : +m[4] }; }
  return null;
}
const colorDelta = (a, b) => { // distance in OKLab
  const ab = (c) => (c.h == null ? [0, 0] : [c.C * Math.cos(c.h * Math.PI / 180), c.C * Math.sin(c.h * Math.PI / 180)]);
  const [a1, b1] = ab(a), [a2, b2] = ab(b);
  return Math.hypot(a.L - b.L, a1 - a2, b1 - b2);
};
// The ground axis as measured (the table in design/README.md). Cream, off-white and near-black
// are retired: 15 of the first 16 builds sat on one of them.
export function groundBand(c, sceneShare = 0) {
  if (sceneShare >= 0.6) return "scene";
  const { L, C, h } = c;
  if (L >= 0.985 && C < 0.003) return "white";
  if (L <= 0.25 && C <= 0.03) return "nearblack";
  if (L >= 0.89 && C < 0.05) {
    if (C >= 0.004 && h != null && h >= 20 && h <= 150) return "cream"; // warm and sage papers
    return C < 0.015 ? "offwhite" : "coolpale"; // a pale ground needs a tint you can see
  }
  if (C >= 0.1 && L > 0.42) return "saturated";
  if (L <= 0.42) return "deep";
  return "midtone";
}
export const RETIRED_GROUNDS = ["cream", "offwhite", "nearblack"];

// ---------- the first screen ----------
const fam = (f) => (f ?? "").toLowerCase().replace(/\s+(variable|vf)$/, "").trim();
const ht = (o) => o.hgt ?? o.h ?? 0; // text blocks carry their height as hgt (h is the heading level)
const inFold = (o, vh) => o.y < vh && o.y + ht(o) > 0;
// Page furniture: links in the top bar or the footer. A hero wrapped in <header> is not furniture.
const chrome = (o) => o.land === "footer" || ((o.land === "header" || o.land === "nav") && o.y + ht(o) <= 110);
// Share of the first viewport covered by any of these rectangles, counting overlaps once.
function coverShare(rects, vw, vh) {
  const W = 39, H = 84, grid = new Uint8Array(W * H);
  for (const r of rects) {
    const x0 = Math.max(0, Math.floor((r.x / vw) * W)), x1 = Math.min(W, Math.ceil(((r.x + r.w) / vw) * W));
    const y0 = Math.max(0, Math.floor((r.y / vh) * H)), y1 = Math.min(H, Math.ceil(((r.y + ht(r)) / vh) * H));
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) grid[y * W + x] = 1;
  }
  return grid.reduce((n, v) => n + v, 0) / (W * H);
}
const area = (o, vw, vh) => Math.max(0, Math.min(o.x + o.w, vw) - Math.max(o.x, 0)) * Math.max(0, Math.min(o.y + ht(o), vh) - Math.max(o.y, 0));

export function fingerprint(d) {
  const { vw, vh } = d.page;
  const blocks = d.blocks.filter((b) => inFold(b, vh));
  const own = blocks.filter((b) => !b.data);
  const biggest = [...own].sort((a, b) => b.fs - a.fs)[0];
  const chars = {}; for (const b of d.blocks) if (!b.data) chars[fam(b.ff)] = (chars[fam(b.ff)] ?? 0) + b.n;
  const body = Object.entries(chars).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
  const media = d.media.filter((m) => inFold(m, vh) && m.w >= 96 && m.h >= 96);
  const mediaShare = coverShare(media, vw, vh);
  // the ground: the page color, unless one box paints most of the first viewport
  const cover = d.boxes.filter((b) => b.fill && b.fill[3] >= 0.9 && !b.pos && area(b, vw, vh) >= 0.6 * vw * vh).sort((a, b) => b.depth - a.depth)[0];
  const groundRgb = cover ? cover.fill.slice(0, 3) : d.page.ground;
  const ground = oklch(groundRgb);
  // the accent: the most chromatic fill or text color on a control, else on any box
  const tints = [];
  for (const b of d.boxes) if (inFold(b, vh) && b.fill && b.fill[3] >= 0.9) tints.push({ c: oklch(b.fill), w: b.act ? 3 : 1 });
  for (const b of blocks) tints.push({ c: oklch(b.c), w: b.act ? 2 : 0.5 });
  const accent = tints.filter((t) => t.c.C >= 0.08).sort((a, b) => b.c.C * b.w - a.c.C * a.w)[0]?.c ?? null;
  const radii = d.boxes.filter((b) => inFold(b, vh) && (b.sides || b.fill) && b.w < vw * 0.98).map((b) => (b.pill ? 99 : b.r));
  const bucket = (r) => (r >= 99 ? "pill" : r === 0 ? "0" : r <= 4 ? "1-4" : r <= 10 ? "5-10" : r <= 20 ? "11-20" : "21+");
  const counts = {}; for (const r of radii) counts[bucket(r)] = (counts[bucket(r)] ?? 0) + 1;
  const radius = Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0] ?? "none";
  const controls = d.controls.filter((c) => !chrome(c) && c.y < 600); // top edge above 600 px: reachable under the app's bar
  return {
    display: fam(biggest?.ff) || null, displayPx: biggest ? Math.round(biggest.fs) : 0, body,
    // a drawing in SVG sits on the page ground, so only a photo, video, canvas or background image makes a scene
    ground: hex(groundRgb), groundBand: groundBand(ground, coverShare(media.filter((m) => m.kind !== "svg"), vw, vh)), groundLCh: [round(ground.L, 3), round(ground.C, 3), ground.h == null ? null : Math.round(ground.h)],
    accent: accent ? Math.round(accent.h) : null, radius, mediaShare: round(mediaShare, 2),
    mediaBand: mediaShare === 0 ? "none" : mediaShare < 0.25 ? "some" : mediaShare < 0.6 ? "half" : "most",
    skeleton: skeleton(d), words: own.reduce((s, b) => s + b.t.split(/\s+/).filter(Boolean).length, 0), controls: controls.length,
    sil: d.page.sil ?? null,
  };
}
const round = (n, p) => Math.round(n * 10 ** p) / 10 ** p;

// What the first viewport holds, top to bottom, as a short string: "bar h p btn fig". Two pages
// with the same string have the same bones whatever their colors.
export function skeleton(d) {
  const { vw, vh } = d.page, items = [];
  for (const b of d.boxes) if ((b.land === "header" || b.pos) && b.w >= vw * 0.9 && b.y < 8 && b.h < 130) { items.push({ y: -1, k: "bar" }); break; }
  for (const m of d.media) if (inFold(m, vh) && m.w >= 96 && m.h >= 96) items.push({ y: m.y, k: area(m, vw, vh) >= 0.6 * vw * vh ? "scene" : "fig" });
  for (const c of d.controls) {
    if (chrome(c)) continue;
    items.push({ y: c.y, k: /^(input|select|textarea)$/.test(c.tag) || c.role === "slider" ? "field" : "btn" });
  }
  for (const b of d.blocks) {
    if (!inFold(b, vh) || b.act || chrome(b)) continue;
    items.push({ y: b.y, k: b.data ? "data" : b.h ? "h" : b.t.split(/\s+/).length >= 8 ? "p" : "t" });
  }
  const out = [];
  for (const it of items.sort((a, b) => a.y - b.y)) if (out[out.length - 1] !== it.k) out.push(it.k);
  return out.join(" ");
}
export function skeletonDistance(a, b) {
  const s = a.split(" ").filter(Boolean), t = b.split(" ").filter(Boolean);
  if (!s.length && !t.length) return 0;
  const row = Array.from({ length: t.length + 1 }, (_, i) => i);
  for (let i = 1; i <= s.length; i++) {
    let prev = row[0]; row[0] = i;
    for (let j = 1; j <= t.length; j++) { const tmp = row[j]; row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (s[i - 1] === t[j - 1] ? 0 : 1)); prev = tmp; }
  }
  return row[t.length] / Math.max(s.length, t.length);
}
// How alike two first screens are in outline, from -1 to 1. Each 39 by 84 grey map is turned into
// "ink": the distance of every cell from the page's most common grey. A dark copy of a light page
// then matches it, as does the same layout in new colors.
function ink(b64) {
  const g = Buffer.from(b64, "base64"), hist = new Uint32Array(32);
  for (const v of g) hist[v >> 3]++;
  const ground = hist.indexOf(Math.max(...hist)) * 8 + 4;
  return Float32Array.from(g, (v) => Math.abs(v - ground));
}
export function silhouetteMatch(a, b) {
  if (!a || !b) return null;
  const x = ink(a), y = ink(b);
  if (x.length !== y.length || !x.length) return null;
  let sx = 0, sy = 0; for (let i = 0; i < x.length; i++) { sx += x[i]; sy += y[i]; }
  const mx = sx / x.length, my = sy / y.length; let num = 0, dx = 0, dy = 0;
  for (let i = 0; i < x.length; i++) { const u = x[i] - mx, v = y[i] - my; num += u * v; dx += u * u; dy += v * v; }
  return dx && dy ? num / Math.sqrt(dx * dy) : 0;
}
const hueGap = (a, b) => (a == null || b == null ? null : Math.min(Math.abs(a - b), 360 - Math.abs(a - b)));

// Which of the seven traits two first screens share.
export function shared(a, b) {
  const out = [];
  if (a.display && a.display === b.display) out.push(`display face ${a.display}`);
  if (a.body && a.body === b.body && a.body !== a.display) out.push(`text face ${a.body}`);
  if (a.groundBand === b.groundBand) out.push(`${a.groundBand} ground`);
  const g = hueGap(a.accent, b.accent); if (g != null && g <= LIMITS.hue) out.push(`accent hue (${a.accent} and ${b.accent})`);
  if (a.radius === b.radius && a.radius !== "none") out.push(`corner radius ${a.radius}`);
  if (a.mediaBand === b.mediaBand) out.push(`image share (${a.mediaBand})`);
  if (a.skeleton && b.skeleton && skeletonDistance(a.skeleton, b.skeleton) <= LIMITS.skeleton) out.push(`first-screen order (${b.skeleton})`);
  return out;
}

export const readLedger = (file = LEDGER) => (fs.existsSync(file) ? fs.readFileSync(file, "utf8").split("\n").filter((l) => l.trim()).map((l) => JSON.parse(l)) : []);

// ---------- command line ----------
const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const args = process.argv.slice(2);
  if (args.includes("--pairs")) {
    const led = readLedger().filter((e) => e.measured);
    const rows = [];
    for (let i = 0; i < led.length; i++) for (let j = i + 1; j < led.length; j++) {
      const s = shared(led[i].measured, led[j].measured), sil = silhouetteMatch(led[i].measured.sil, led[j].measured.sil);
      rows.push({ a: led[i].app.slice(11), b: led[j].app.slice(11), traits: s.length, sil: sil == null ? null : round(sil, 2), skel: round(skeletonDistance(led[i].measured.skeleton, led[j].measured.skeleton), 2), same: led[i].look && led[i].look === led[j].look ? led[i].look : "" });
    }
    rows.sort((x, y) => y.traits - x.traits || (y.sil ?? 0) - (x.sil ?? 0));
    console.log("a | b | traits shared | silhouette | skeleton distance | same known look");
    for (const r of rows) console.log(`${r.a} | ${r.b} | ${r.traits} | ${r.sil ?? "-"} | ${r.skel} | ${r.same}`);
    process.exit(0);
  }
  const [appDir, outDir] = args.filter((a) => !a.startsWith("--"));
  if (!appDir || !outDir) { console.error("Usage: sameness.mjs <app-dir> <out-dir> [--enforce] [--record]"); process.exit(2); }
  const app = path.basename(path.resolve(appDir));
  const read = (f) => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, "utf8")) : null);
  const quality = read(path.join(appDir, "quality.json")) ?? { states: [{ name: "start" }] };
  const first = quality.states[0].name;
  const dump = read(path.join(outDir, "dom", `${first}-phone-light.json`));
  const lintDir = path.join(outDir, "lint"); fs.mkdirSync(lintDir, { recursive: true });
  if (!dump) { const msg = `sameness: no page dump for the first state (${first}-phone-light.json) in ${outDir}/dom. Run the Quality checks first.`; fs.writeFileSync(path.join(lintDir, "sameness.md"), msg + "\n"); console.log(msg); process.exit(args.includes("--enforce") ? 1 : 0); }
  const fp = fingerprint(dump);
  const contract = read(path.join(appDir, "direction.json"));
  const site = read(path.join(appDir, "site.json")) ?? {};
  const ledger = readLedger().filter((e) => e.app !== app);
  const findings = [];
  const add = (id, level, where, got, limit, fix) => findings.push({ id, level, where, got, limit, fix });

  // contract
  if (contract) {
    const want = (contract.palette ?? []).find((p) => p.name === "ground") ?? contract.palette?.[0];
    const wc = want && parseColor(want.value), gc = parseColor(fp.ground);
    if (wc && colorDelta(wc, gc) > LIMITS.groundDelta && fp.groundBand !== "scene") add("contract-ground", "block", "first screen", `${fp.ground} on screen`, `${want.value} in direction.json`, "Paint the ground the contract names, or change the contract before building further.");
    const axisGround = contract.axes?.ground;
    if (axisGround && axisGround !== "split" && fp.groundBand !== axisGround) add("contract-ground-axis", "block", "first screen", `measured ground is ${fp.groundBand}`, `axis says ${axisGround}`, "The ground color must sit in the band the draw dealt. Cream and near-black are retired.");
    // the dealt medium has to be on the first screen, not saved for a later one
    // (dom and plates are plain boxes, which every page has, so they are not measured)
    const NEED = { svg: [["svg"], 0.1], canvas: [["canvas"], 0.1], shader: [["canvas"], 0.1], "3d": [["canvas"], 0.1], sprite: [["canvas", "img", "bg", "svg"], 0.05], photo: [["img", "bg", "video"], 0.1], archive: [["img", "bg"], 0.1], video: [["video"], 0.1], map: [["canvas", "svg", "img"], 0.25] };
    const need = NEED[contract.axes?.medium];
    if (need) {
      const got = coverShare(dump.media.filter((m) => need[0].includes(m.kind) && inFold(m, dump.page.vh) && m.w >= 48 && m.h >= 48), dump.page.vw, dump.page.vh);
      if (got < need[1]) add("contract-medium", "block", "first screen", `${need[0].join(" or ")} covers ${Math.round(got * 100)}% of the first viewport`, `medium is ${contract.axes.medium}: at least ${Math.round(need[1] * 100)}%`, "The dealt medium carries the first screen. Draw the main object in it (design/mediums.md). If the product cannot use it, veto the direction as an impossible asset and take the next one dealt.");
    }
    // the dealt hue: the ground's when the ground has color, else the signal color's
    const sector = /^(\d+)-(\d+)$/.exec(contract.axes?.hue ?? "");
    if (sector) {
      const colored = !["white", "scene"].includes(fp.groundBand) && fp.groundLCh[1] >= 0.015;
      const measuredHue = colored ? fp.groundLCh[2] : fp.accent;
      const mid = (Number(sector[1]) + Number(sector[2])) / 2, gap = hueGap(measuredHue, mid);
      if (measuredHue == null) add("contract-hue", "count", "first screen", "no color with a hue in the first viewport", `hue ${contract.axes.hue}`, "Give the signal color the dealt hue.");
      else if (gap > 30) add("contract-hue", colored ? "block" : "count", "first screen", `${colored ? "ground" : "signal color"} hue is ${Math.round(measuredHue)}`, `hue ${contract.axes.hue}, give or take 15`, "Move the color that covers the most screen into the dealt hue sector.");
    }
    const allowed = (contract.radius ?? []).map(Number);
    if (allowed.length) {
      const stray = [...new Set(dump.boxes.filter((b) => !b.pill && b.r > 0 && !allowed.some((a) => Math.abs(a - b.r) <= 0.5)).map((b) => b.r))];
      if (stray.length) add("contract-radius", "count", "first state", `corner radii ${stray.slice(0, 6).join(", ")} px`, `contract allows ${allowed.join(", ")} px`, "Use only the radii in the contract.");
    }
  } else add("no-contract", "note", app, "no direction.json", "new builds have one", "Run the direction stage (recipe/2-direction.md).");
  if (RETIRED_GROUNDS.includes(fp.groundBand)) add("retired-ground", "block", "first screen", `${fp.ground} reads as ${fp.groundBand}`, "white, coolpale, midtone, saturated, deep, split or scene", "Both grounds are retired. Use the ground the draw dealt.");
  if (fp.controls === 0) add("no-control", "block", "first screen", "no working control with its top edge above 600 px", "at least 1", "The first screen is the product: put the control that does the core action in the first viewport.");

  // traits and silhouette against the ledger
  const recent = ledger.filter((e) => e.measured).slice(-LIMITS.window);
  const near = recent.map((e) => ({ app: e.app, shared: shared(fp, e.measured), sil: silhouetteMatch(fp.sil, e.measured.sil) })).sort((a, b) => b.shared.length - a.shared.length || (b.sil ?? 0) - (a.sil ?? 0));
  for (const n of near) if (n.shared.length >= LIMITS.traits) add("traits", "block", `against ${n.app}`, `${n.shared.length} of 7 traits shared: ${n.shared.join("; ")}`, `under ${LIMITS.traits}`, "Take the next dealt direction. Changing a color to get under the limit is not a fix.");
  for (const e of ledger.filter((x) => x.measured?.sil)) { const m = silhouetteMatch(fp.sil, e.measured.sil); if (m != null && m >= LIMITS.silhouette) add("silhouette", "block", `against ${e.app}`, `first screens overlap ${round(m, 2)}`, `under ${LIMITS.silhouette}`, "Same page in new colors. Rebuild the first screen from the dealt layout entry."); }
  if (fp.display) for (const e of ledger) if (fam(e.display) === fp.display || e.measured?.display === fp.display) add("display-reuse", "block", `against ${e.app}`, `display face ${fp.display}`, "a display face is used once", "Pick another face from the candidates the draw printed.");

  const blocking = findings.filter((f) => f.level === "block");
  const result = { app, state: first, fingerprint: { ...fp, sil: fp.sil ? "(present)" : null }, nearest: near.slice(0, 4).map((n) => ({ app: n.app, shared: n.shared, silhouette: n.sil == null ? null : round(n.sil, 2) })), findings, blocking: blocking.length };
  fs.writeFileSync(path.join(lintDir, "sameness.json"), JSON.stringify(result, null, 1));
  const md = [`**Sameness: ${blocking.length ? `${blocking.length} blocking` : "clear"}** (${app}, first screen of "${first}", against ${recent.length} recent builds)`, "",
    `Measured: display ${fp.display} ${fp.displayPx}px, text ${fp.body}, ground ${fp.ground} (${fp.groundBand}), accent hue ${fp.accent ?? "none"}, radius ${fp.radius}, image share ${fp.mediaShare}, ${fp.words} words, ${fp.controls} controls, order: ${fp.skeleton}`, "",
    "Nearest earlier builds: " + (near.slice(0, 4).map((n) => `${n.app.slice(11)} (${n.shared.length} traits${n.sil == null ? "" : `, silhouette ${round(n.sil, 2)}`})`).join(", ") || "none in the ledger"), ""];
  if (findings.length) { md.push("| Rule | Level | Where | Measured | Limit | Fix |", "|---|---|---|---|---|---|"); for (const f of findings.sort((a, b) => (a.level === "block" ? 0 : 1) - (b.level === "block" ? 0 : 1)).slice(0, 60)) md.push(`| ${f.id} | ${f.level} | ${f.where} | ${f.got} | ${f.limit} | ${f.fix} |`); }
  fs.writeFileSync(path.join(lintDir, "sameness.md"), md.join("\n") + "\n");
  console.log(md.join("\n"));

  if (args.includes("--record")) {
    const a = contract?.axes ?? {};
    const line = { app, name: site.displayName ?? app, date: app.slice(0, 10), ...a, display: fp.display, body: fp.body, ground_hex: fp.ground, fact: contract?.fact ?? null, reference: contract?.reference?.name ?? null, shot: `design/shots/${app}.jpg`, measured: fp };
    const all = readLedger().filter((e) => e.app !== app); all.push(line); all.sort((x, y) => x.app.localeCompare(y.app));
    fs.writeFileSync(LEDGER, all.map((e) => JSON.stringify(e)).join("\n") + "\n");
    const shot = path.join(outDir, "first.jpg");
    if (fs.existsSync(shot)) { fs.mkdirSync(path.join(ROOT, "design", "shots"), { recursive: true }); fs.copyFileSync(shot, path.join(ROOT, "design", "shots", `${app}.jpg`)); }
    console.log(`\nRecorded ${app} in design/ledger.jsonl${fs.existsSync(shot) ? " and design/shots/" : " (no first.jpg found for design/shots/)"}.`);
  }
  process.exit(args.includes("--enforce") && blocking.length ? 1 : 0);
}
