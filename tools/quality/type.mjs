// Holds typography to the craft rules in design/type/rules.md, using the page dumps.
//
//   node tools/quality/type.mjs <app-dir> <out-dir> [--enforce]
//
// Reads  <out-dir>/dom/*.json (phone and desktop; dark dumps for contrast only), <app-dir>/quality.json,
//        <app-dir>/direction.json when it exists, and design/budgets.json.
// Writes <out-dir>/lint/type.json and type.md, and prints the markdown.
// Exits 0, or with --enforce exits 1 when any unexcused `block` finding is left, or when unexcused
// `count` findings pass type.countLimit in design/budgets.json.
//
// Limits of the dump: it holds computed styles, not pixels. It folds no-break spaces into spaces, drops
// text opacity, does not list form fields' type, and does not record where lines break. Rules that
// need those are marked "by eye" in rules.md. SVG text is skipped: its size is in drawing units.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { limitsOf, loadDumps, srOnly, selectorOf, labelBlocks, defaultState, applyExcuses, merge, writeReport, readJson, main } from "./copy.mjs";

export const RULES = {
  // the design contract
  "stray-family": { level: "block", fix: "Use a family from direction.json `fonts`, or remove the import." },
  "stray-size": { level: "block", fix: "Use the nearest size in direction.json `sizes`." },
  "missing-family": { level: "block", fix: "Load the face direction.json names and set it on the page. Text in a system face means the font never arrived or was never applied." },
  // files behind the styles
  "font-not-loaded": { level: "block", fix: "Load the file, or fix the family name. People are seeing the fallback." },
  "fake-bold": { level: "block", fix: "Import the bold file, or set the weight to one that is loaded." },
  "fake-italic": { level: "block", fix: "Import the italic file, or drop the italic." },
  "missing-weight": { level: "count", fix: "This weight shows as the nearest loaded one. Import it, or use a loaded weight." },
  // size and scale
  "min-size": { level: "block", fix: "Raise it to 12 px or more, or delete the text." },
  "tap-size": { level: "count", fix: "Set button and link text at 14 px or more." },
  "body-size": { level: "count", fix: "Set running text at 16 px or more, 17 to 19 for reading." },
  "too-many-sizes": { level: "count", fix: "Merge neighbors until 3 to 5 sizes are left." },
  "crowded-scale": { level: "count", fix: "Two sizes this close look like a mistake. Keep one; use weight or color for the difference." },
  "timid-scale": { level: "count", fix: "Take the largest size to 3 times body or more, and drop the middle sizes." },
  "too-many-families": { level: "count", fix: "Keep two families. A superfamily counts as one." },
  "too-many-weights": { level: "count", fix: "Keep two or three weights. Use size or color for the other levels." },
  // measure and leading
  "measure": { level: "count", fix: "Cap the column at about 34em (45 to 75 characters a line), or widen a column under 28." },
  "body-leading": { level: "count", fix: "1.35 to 1.45 at 35 to 45 characters, 1.5 to 1.6 at 60 to 80." },
  "display-leading": { level: "count", fix: "1.05 at 36 px, 0.8 to 1 above 64 px." },
  "heading-leading": { level: "count", fix: "1.2 at 24 px, 1.1 at 32 px." },
  "tight-leading": { level: "count", fix: "Open the leading until descenders clear the line below." },
  // tracking
  "body-tracking": { level: "count", fix: "letter-spacing: 0 on running text." },
  "caps-tracking": { level: "count", fix: "0.05 to 0.12em below 24 px; 0.03em at most above 48 px." },
  "display-tracking": { level: "count", fix: "0 or negative: -0.02em at 40 px, -0.03em above 80 px." },
  "tight-tracking": { level: "count", fix: "Ease off until no two letters touch: -0.045em is the floor." },
  "small-tracking": { level: "count", fix: "0 to 0.03em on text under 14 px. Never negative." },
  "script-tracking": { level: "count", fix: "letter-spacing: 0 on script, blackletter and pixel faces." },
  // setting
  "caps-body": { level: "count", fix: "Set it in sentence case. Caps are for less than one line." },
  "centered-long": { level: "count", fix: "text-align: start. Center only text of one or two lines." },
  "justified": { level: "count", fix: "text-align: start." },
  "heading-wrap": { level: "count", fix: "text-wrap: balance on headings." },
  "thin-small": { level: "count", fix: "Use weight 400 or more below 24 px." },
  "kicker": { level: "count", fix: "Delete the small caps line above the heading, or work it into the heading." },
  "loud-heading": { level: "note", fix: "Differ from body in one or two ways, not four." },
  "loud-face": { level: "note", fix: "Give the display face one job per screen." },
  // figures and punctuation
  "tabular": { level: "count", fix: "font-variant-numeric: tabular-nums on numbers that stack." },
  "ragged-figures": { level: "note", fix: "Right-align the column so the decimals line up." },
  "straight-quotes": { level: "block", fix: "Use \u2019 for apostrophes and \u201c \u201d for quotes." },
  "double-hyphen": { level: "block", fix: "Use a period or a comma. For a range, an en dash." },
  "three-dots": { level: "block", fix: "Use the ellipsis character \u2026, or no ellipsis." },
  "number-marks": { level: "count", fix: "Minus is \u2212, times is \u00d7, a range takes an en dash (5\u20137)." },
  "long-digits": { level: "note", fix: "Group in fours and track 0.02 to 0.05em." },
  // legibility
  "contrast": { level: "count", fix: "4.5:1 for text, 3:1 at 24 px and up (or 19 px bold)." },
  "overflow": { level: "count", fix: "Shorten the text, step the size down, or let it wrap." },
  "clipped": { level: "count", fix: "The text is wider than its box, so it is cut or spills. Shorten it or let it wrap." },
};

const SYSTEM = /^(system-ui|-apple-system|blinkmacsystemfont|ui-.*|serif|sans-serif|monospace|cursive|fantasy|math|emoji|arial|helvetica|helvetica neue|times|times new roman|georgia|courier|courier new|verdana|tahoma|trebuchet ms|palatino|menlo|monaco|consolas|sf mono|segoe ui|roboto|noto sans|noto serif|new york|avenir.*|optima|futura|didot|baskerville|charter|iowan old style)$/i;
const MONO = /mono|courier|menlo|monaco|consolas|code\b/i;
const NO_TRACK = /script|cursive|fraktur|blackletter|unifraktur|pirata|grenze|jacquard|playwrite|caveat|pacifico|dancing|great vibes|sacramento|pixel|bitmap|silkscreen|press start|vt323|jersey|tiny5|handjet|micro 5/i;
const FALLBACK = /\b(fb|fallback)\b/i;
const CODE = /^(code|pre|kbd|samp)$/;

const norm = (f) => f.replace(/\s+variable$/i, "").trim().toLowerCase();
const superfamily = (f) => (SYSTEM.test(f) ? "system" : norm(f).split(/\s+/)[0]);
const letters = (t) => t.replace(/[^\p{L}]/gu, "");
export const isCaps = (b) => b.tt === "uppercase" || /small-caps|petite-caps/.test(b.caps ?? "") || (letters(b.t).length >= 5 && b.t === b.t.toUpperCase() && b.t !== b.t.toLowerCase() && !/\d/.test(b.t));

// Lines on screen. The dump counts distinct tops, which runs of other sizes on one line inflate, so
// the count is capped by what fits the block's height.
export function lineCount(b) {
  if (b.lines <= 1) return 1;
  const lh = (b.lh ?? 1.2) * b.fs;
  return Math.max(1, Math.min(b.lines, Math.round((b.hgt - b.fs * 1.2) / lh) + 1));
}

// Average advance per character in em, per family and weight, from the one-line blocks of a dump:
// width over (characters times size). Only lines of 12 characters or more are used.
export function advances(blocks) {
  const m = new Map();
  for (const b of blocks) if (b.lines === 1 && b.n >= 12 && !b.rot && !b.svg && !b.runs && !isCaps(b)) {
    const k = `${b.ff}|${b.fw}`; (m.get(k) ?? m.set(k, []).get(k)).push(b.w / (b.n * b.fs) - b.ls);
  }
  return new Map([...m].map(([k, v]) => [k, v.sort((x, y) => x - y)[v.length >> 1]]));
}

// Characters on a full line. With the face's advance known: the widest line (w) over the advance.
// Otherwise the character count over the line count, with the last line taken as half full.
// Both leave out hyphenation and very uneven rag, so the limits carry some slack.
export function charsPerLine(b, adv) {
  const L = lineCount(b), a = adv?.get(`${b.ff}|${b.fw}`);
  if (L < 2) return b.n;
  if (a && !b.rot) return b.w / ((a + b.ls) * b.fs);
  return b.n / (L - 0.5);
}

const lum = (c) => { const [r, g, b] = c.map((v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
export const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

const parseFonts = (list) => (list ?? []).map((s) => { const [family, weight, style] = s.split("|"); const n = (weight || "400").replace("normal", "400").replace("bold", "700").split(/\s+/).map(Number); return { family, key: norm(family), min: n[0], max: n[1] ?? n[0], italic: /italic|oblique/.test(style) }; });

// What the browser will do with a weight and style it has no file for. Browsers thicken a face under
// 600 when 600 or more is asked for, and slant an upright one when there is no italic.
function facesFor(fonts, ff, fw, fst) {
  const faces = fonts.filter((f) => f.key === norm(ff));
  if (!faces.length) return SYSTEM.test(ff) ? null : "font-not-loaded";
  if (fst && !faces.some((f) => f.italic)) return "fake-italic";
  const same = faces.filter((f) => f.italic === !!fst), pool = same.length ? same : faces;
  if (pool.some((f) => fw >= f.min && fw <= f.max)) return null;
  return fw >= 600 && pool.every((f) => f.max < 600) ? "fake-bold" : "missing-weight";
}

const overlap = (b, m) => Math.max(0, Math.min(b.x + b.w, m.x + m.w) - Math.max(b.x, m.x)) * Math.max(0, Math.min(b.y + b.hgt, m.y + m.h) - Math.max(b.y, m.y)) / (b.w * b.hgt || 1);

const FIGURE = /^[-+\u2212~]?\s*(?:[$\u20ac\u00a3]|[A-Z]{3}\s)?\s*\d[\d,.]*(?::\d\d)?\s*(?:[A-Z]{3}|%|kg|g|ml|pts?)?$/;
export const isFigure = (t) => FIGURE.test(t.trim());

export function checkDump(d, L, home) {
  const out = [], phone = d.size === "phone", light = d.scheme !== "dark";
  const blocks = d.blocks.filter((b) => !srOnly(b) && !b.svg);
  const fonts = parseFonts(d.page.fonts), adv = advances(blocks);
  const place = `${d.state}${phone ? "" : " desktop"}`;
  const hit = (rule, b, measured, limit, over = 1, o = {}) => out.push({ rule, state: place, where: b ? `${place} ${selectorOf(b)}` : place, selector: b ? selectorOf(b) : undefined, text: b?.t, measured: String(measured), limit: String(limit), over, ...o });
  const r3 = (n) => `${Math.round(n * 1000) / 1000}em`, r1 = (n) => Math.round(n * 10) / 10;

  // Contrast is the one rule that needs every scheme; the rest are the same in both. Inline runs are
  // left out: a run may sit on its own fill, which the dump does not record. The axe pass covers them.
  for (const b of blocks) {
    if (b.onImage || b.clip || !b.c || !b.bg || !/[\p{L}\p{N}]/u.test(b.t)) continue;
    if ((d.media ?? []).some((m) => overlap(b, m) > 0.3)) continue; // over a picture: the ground color is a guess
    const need = (fs, fw) => (fs >= 24 || (fs >= 18.66 && fw >= 700) ? L["contrast-large"] : L.contrast);
    const r = ratio(b.c, b.bg);
    if (r < need(b.fs, b.fw)) hit("contrast", b, `${r.toFixed(2)}:1${light ? "" : " in dark"}`, `${need(b.fs, b.fw)}:1`, need(b.fs, b.fw) / r);
  }
  if (!light) return out;

  const chars = (f) => { const m = new Map(); for (const b of blocks) m.set(f(b), (m.get(f(b)) ?? 0) + b.n); return [...m].sort((x, y) => y[1] - x[1]); };
  // Body is the size most characters are set in, among sizes that can be body.
  const running = blocks.filter((b) => b.fs >= 13 && b.fs <= 22 && !b.act && !b.h);
  const bodySize = (() => { const m = new Map(); for (const b of running) m.set(b.fs, (m.get(b.fs) ?? 0) + b.n); return [...m].sort((x, y) => y[1] - x[1])[0]?.[0] ?? 16; })();
  const labels = labelBlocks(blocks, d);
  const body = running.find((b) => b.fs === bodySize);

  for (const b of blocks) {
    const n = lineCount(b), caps = isCaps(b), long = b.n > L["long-text-chars"] && n > 1, word = /\p{L}/u.test(b.t);
    // ---- files ----
    for (const s of [{ ff: b.ff, fw: b.fw, fst: b.fst, t: b.t }, ...(b.runs ?? []).filter((r) => r.ff || r.fw || r.fst).map((r) => ({ ff: r.ff ?? b.ff, fw: r.fw ?? b.fw, fst: "fst" in r ? (r.fst === "normal" ? undefined : r.fst) : b.fst, t: r.t }))]) {
      const bad = d.page.fonts ? facesFor(fonts, s.ff, s.fw, s.fst) : null;
      if (bad) out.push({ rule: bad, state: place, where: `${place} ${selectorOf(b)}`, selector: `${s.ff} ${s.fw}${s.fst ? " " + s.fst : ""}`, group: true, text: s.t, measured: `${s.ff} ${s.fw}${s.fst ? " " + s.fst : ""}`, limit: "a loaded file", over: 1 });
    }
    // ---- size ----
    if (phone && b.fs < L["min-size"] && /[\p{L}\p{N}]/u.test(b.t)) hit("min-size", b, `${b.fs} px`, L["min-size"], L["min-size"] / b.fs);
    else if (phone && b.fs < L["tap-size"] && labels.has(b) && word) hit("tap-size", b, `${b.fs} px`, L["tap-size"], L["tap-size"] / b.fs);
    if (phone && long && b.fs < L["body-size"]) hit("body-size", b, `${b.fs} px`, L["body-size"], L["body-size"] / b.fs);
    if (b.fw < L["thin-weight"] && b.fs < L["thin-size"]) hit("thin-small", b, `weight ${b.fw} at ${b.fs} px`, `${L["thin-weight"]} below ${L["thin-size"]} px`);
    // ---- measure and leading ----
    const cpl = long ? charsPerLine(b, adv) : 0;
    if (long && n > 2) {
      if (cpl > L["measure-max"]) hit("measure", b, `about ${Math.round(cpl)} characters a line`, `${L["measure-max"]} at most`, cpl / L["measure-max"]);
      else if (cpl < L["measure-min"]) hit("measure", b, `about ${Math.round(cpl)} characters a line`, `${L["measure-min"]} at least`, L["measure-min"] / cpl);
    }
    if (long && b.fs < 24) {
      const top = cpl <= L["narrow-measure"] ? L["leading-max-narrow"] : L["leading-max"], lh = b.lh ?? 1.2;
      if (b.lh === null || lh < L["leading-min"] || lh > top) hit("body-leading", b, b.lh === null ? "normal" : `${lh} at about ${Math.round(cpl)} characters`, `${L["leading-min"]} to ${top}`, lh > top ? lh / top : L["leading-min"] / lh);
    }
    if (n > 1 && b.fs >= 24) {
      const lh = b.lh ?? 1.2, disp = b.fs >= L["display-size"], max = disp ? L["display-leading"] : b.h ? L["heading-leading"] : L["lede-leading"];
      if (lh > max && !NO_TRACK.test(b.ff)) hit(disp ? "display-leading" : "heading-leading", b, `${lh} at ${b.fs} px`, max, lh / max);
      const min = caps ? L["tight-leading-caps"] : L["tight-leading"];
      if (lh < min) hit("tight-leading", b, `${lh} at ${b.fs} px`, `${min} at least`, min / lh);
    }
    // ---- tracking ----
    if (word) {
      if (NO_TRACK.test(b.ff)) { if (Math.abs(b.ls) > 0.002) hit("script-tracking", b, r3(b.ls), "0"); }
      else if (caps) {
        if (b.fs < 24 && (b.ls < L["caps-tracking-min"] || b.ls > L["caps-tracking-max"])) hit("caps-tracking", b, r3(b.ls), `${L["caps-tracking-min"]} to ${L["caps-tracking-max"]}em`);
        if (b.fs >= 48 && b.ls > L["caps-tracking-large"]) hit("caps-tracking", b, `${r3(b.ls)} at ${b.fs} px`, `${L["caps-tracking-large"]}em at most`);
      } else {
        if (b.fs >= L["display-size"] && b.ls > (b.fw >= 800 ? 0.05 : L["display-tracking"])) hit("display-tracking", b, `${r3(b.ls)} at ${b.fs} px`, "0 or less");
        if (b.ls < L["tight-tracking"] && letters(b.t).length > 1) hit("tight-tracking", b, r3(b.ls), `${L["tight-tracking"]}em at least`, b.ls / L["tight-tracking"]);
        if (b.fs < L["small-size"] && b.ls < -0.002) hit("small-tracking", b, `${r3(b.ls)} at ${b.fs} px`, "0 to 0.03em");
        if (long && b.fs < 24 && b.fs >= L["small-size"] && Math.abs(b.ls) > L["body-tracking"]) hit("body-tracking", b, r3(b.ls), `${L["body-tracking"]}em either way`);
      }
    }
    // ---- setting ----
    if (caps && n > 1 && b.n >= L["caps-body-chars"] && b.fs < L["display-size"]) hit("caps-body", b, `${n} lines`, "under one line", n);
    if (b.ta === "center" && n > L["centered-lines"] && !b.h && b.fs < 24) hit("centered-long", b, `${n} lines`, L["centered-lines"], n / L["centered-lines"]);
    if (b.ta === "justify" && n > 1) hit("justified", b, "justify", "start");
    if (b.h && n > 1 && !/balance|pretty/.test(b.wrap ?? "")) hit("heading-wrap", b, "no text-wrap", "balance");
    // ---- figures and punctuation: the product's own words only ----
    if (!b.data && !CODE.test(b.tag)) {
      const t = b.t.replace(/\S+\.\S+\/\S*/g, "");
      if (/\p{L}'\p{L}|(^|[\s(])'\p{L}|\p{L}'(?=[\s,.!?]|$)|(^|[\s(])"|\p{L}[.,!?]?"(?=[\s,.!?)]|$)/u.test(t)) hit("straight-quotes", b, t.match(/\S*['"]\S*/)[0], "curly");
      if (/--/.test(t)) hit("double-hyphen", b, "--", "one mark");
      if (/\.\.\./.test(t)) hit("three-dots", b, "...", "\u2026");
      const mark = /(?:^|[\s(])-[$\u20ac\u00a3]?\d[\d.,]*|\b\d+ ?x ?\d+\b|(?<![\d-])\b\d{1,3}(?:[ap]m)?-\d{1,3}\b(?!-)/.exec(t);
      if (mark) hit("number-marks", b, mark[0].trim(), "\u2212 \u00d7 \u2013");
    }
    if (/(?<![\p{L}\d.])\d{9,}(?![\p{L}\d])/u.test(b.t)) hit("long-digits", b, `${/\d{9,}/.exec(b.t)[0].length} digits`, "groups of 4");
    // ---- fit ----
    if (!b.rot && !b.data) {
      const cut = b.cw > 2 && b.w > b.cw + L["clip-slack"];
      if (phone && !cut && (b.x + b.w > d.page.vw + 1 && b.x < d.page.vw || b.x < -1) && !scrolls(b, blocks, d)) hit("overflow", b, `${r1(b.x)} to ${r1(b.x + b.w)} px`, `0 to ${d.page.vw}`);
      else if (cut && !CODE.test(b.tag) && !/^https?:\S+$/.test(b.t)) hit("clipped", b, `${r1(b.w)} px of text in ${r1(b.cw)}`, "fits", b.w / b.cw);
    }
  }

  // ---- the label above a heading, and headings that shout ----
  for (const h of blocks.filter((b) => b.h)) {
    const above = blocks.filter((b) => b !== h && !b.act && b.y + b.hgt <= h.y + 4 && h.y - (b.y + b.hgt) < 28 && b.x < h.x + h.w && b.x + b.w > h.x).sort((p, q) => q.y - p.y)[0];
    if (above && !above.h && above.fs < 15 && isCaps(above) && !isFigure(above.t)) hit("kicker", above, `${above.fs} px caps above "${h.t.slice(0, 24)}"`, "none");
    if (body) {
      const diff = [h.fs / body.fs > 1.15 && "size", h.fw - body.fw >= 200 && "weight", isCaps(h) && "caps", superfamily(h.ff) !== superfamily(body.ff) && "face", h.fst && "italic", ratio(h.c, body.c) > 1.8 && "color"].filter(Boolean);
      if (diff.length >= L["loud-signals"]) hit("loud-heading", h, diff.join(", "), `under ${L["loud-signals"]} differences`, diff.length / L["loud-signals"]);
    }
  }

  // ---- numbers that stack ----
  const columns = new Map();
  for (const b of blocks) if (isFigure(b.t) && b.t.replace(/\D/g, "").length > 1 && !b.rot) {
    const k = `${selectorOf(b)}|${b.fs}`; (columns.get(k) ?? columns.set(k, []).get(k)).push(b);
  }
  for (const col of columns.values()) {
    const rows = col.filter((b, i) => col.findIndex((c) => Math.abs(c.y - b.y) < 2) === i);
    const right = rows.filter((b) => Math.abs(b.x + b.w - rows[0].x - rows[0].w) < 1.5), left = rows.filter((b) => Math.abs(b.x - rows[0].x) < 1.5);
    // Rows further apart than this are separate cards, not a column.
    const stack = (right.length >= left.length ? right : left).filter((b, i, a) => (i ? b.y - a[i - 1].y : a[1] ? a[1].y - b.y : Infinity) <= L["column-gap"]);
    if (stack.length < L["column-rows"]) continue;
    const b = stack[0], at = `${stack.length} rows`;
    // Some faces have figures of one width by default. Then rows of one pattern with other digits measure the same.
    const pattern = (x) => x.t.replace(/\d/g, "0"), peers = stack.map((x) => stack.filter((y) => pattern(y) === pattern(x))).sort((p, q) => q.length - p.length)[0];
    const even = new Set(peers.map((x) => x.t)).size >= 3 && Math.max(...peers.map((x) => x.w)) - Math.min(...peers.map((x) => x.w)) < 0.3;
    if (!even && !/tabular/.test(b.num ?? "") && !/tnum/.test(b.feat ?? "") && !MONO.test(b.ff)) hit("tabular", b, `${at}, proportional`, "tabular-nums");
    if (right.length < left.length && new Set(stack.map((x) => Math.round(x.w))).size > 1 && stack.some((x) => /[.$\u20ac\u00a3]/.test(x.t))) hit("ragged-figures", b, `${at}, left-aligned`, "right-aligned");
  }

  // ---- the page as a system ----
  const sizes = [...new Set(blocks.flatMap((b) => [Math.round(b.fs), ...(b.runs ?? []).filter((r) => r.fs && !/^(sup|sub)$/.test(r.tag)).map((r) => Math.round(r.fs))]))].sort((a, b) => a - b);
  const fams = new Set(blocks.filter((b) => /[\p{L}\p{N}]/u.test(b.t)).flatMap((b) => [b.ff, ...(b.runs ?? []).map((r) => r.ff).filter(Boolean)]).map(superfamily));
  const weights = [...new Set(blocks.map((b) => b.fw))].sort((a, b) => a - b);
  const max = Math.max(0, ...sizes);
  if (phone) {
    if (sizes.length > L["too-many-sizes"]) hit("too-many-sizes", null, `${sizes.length}: ${sizes.join(" ")}`, L["too-many-sizes"], sizes.length / L["too-many-sizes"]);
    const near = sizes.slice(1).map((s, i) => [sizes[i], s]).filter(([a, b]) => b / a < L["crowded-ratio"]);
    if (near.length >= L["crowded-pairs"]) hit("crowded-scale", null, near.map((p) => p.join("/")).join(", "), `steps of ${L["crowded-ratio"]} or more`, near.length);
    if (d.state === home && blocks.length && max / bodySize < L["timid-scale"]) hit("timid-scale", null, `${max} over ${bodySize} px, ${(max / bodySize).toFixed(1)} times`, `${L["timid-scale"]} times`, L["timid-scale"] / (max / bodySize));
    if (weights.length > L["too-many-weights"]) hit("too-many-weights", null, weights.join(" "), L["too-many-weights"], weights.length / L["too-many-weights"]);
    const loud = blocks.reduce((a, b) => (b.fs > (a?.fs ?? 0) ? b : a), null);
    if (loud && body && norm(loud.ff) !== norm(body.ff)) {
      const uses = blocks.filter((b) => b.y < d.page.vh && norm(b.ff) === norm(loud.ff) && !b.data).length;
      if (uses > L["loud-face"]) hit("loud-face", null, `${loud.ff} on ${uses} blocks in the first screen`, L["loud-face"], uses / L["loud-face"]);
    }
  }
  if (fams.size > L["too-many-families"]) hit("too-many-families", null, [...fams].join(", "), L["too-many-families"], fams.size / L["too-many-families"]);
  return out;
}

// A strip that scrolls sideways runs past the edge on purpose. The dump does not say what scrolls, so
// look for company: another block on the same line past an edge, or a card around this one that
// crosses the edge too. check.mjs measures real page overflow in the browser.
const scrolls = (b, blocks, d) => blocks.some((o) => o !== b && Math.abs(o.y - b.y) < 6 && (o.x + o.w > d.page.vw + 1 || o.x < -1))
  || (d.boxes ?? []).some((x) => (x.x + x.w > d.page.vw + 1 || x.x < -1) && x.w < d.page.vw * 1.5 && b.x >= x.x - 1 && b.x + b.w <= x.x + x.w + 1 && b.y >= x.y - 40 && b.y <= x.y + x.h + 40);

export function checkDirection(d, dir, L) {
  const out = [], place = `${d.state}${d.size === "phone" ? "" : " desktop"}`;
  const allowed = new Set((dir.fonts ?? []).map((f) => norm(f.family)));
  if (dir.fonts) {
    const used = new Set(d.blocks.filter((b) => !srOnly(b)).map((b) => b.ff).filter((f) => !SYSTEM.test(f)));
    for (const f of new Set([...parseFonts(d.page.fonts).map((x) => x.family), ...used])) if (!allowed.has(norm(f)) && !FALLBACK.test(f))
      out.push({ rule: "stray-family", state: place, where: place, selector: f, group: true, measured: f, limit: [...allowed].join(", ") || "none", over: 1 });
  }
  if (dir.sizes?.length && d.size === "phone" && d.page.vw === 390) for (const b of d.blocks) {
    if (srOnly(b) || b.svg) continue;
    for (const fs1 of [b.fs, ...(b.runs ?? []).map((r) => r.fs).filter(Boolean)]) if (!dir.sizes.some((s) => Math.abs(s - fs1) <= L["stray-size"] + 1e-6))
      out.push({ rule: "stray-size", state: place, where: `${place} ${selectorOf(b)}`, selector: `${fs1}`, group: true, text: b.t, measured: `${fs1} px`, limit: dir.sizes.join(", "), over: 1 + Math.min(...dir.sizes.map((s) => Math.abs(s - fs1))) / fs1 });
  }
  return out;
}

// One finding per style, not one per row: a class with 30 rows is one line of CSS to fix. Punctuation
// stays per string, because each string needs its own fix.
const PER_STRING = new Set(["straight-quotes", "double-hyphen", "three-dots", "number-marks", "long-digits"]);
const PAGE_WIDE = new Set(["too-many-sizes", "crowded-scale", "too-many-weights", "too-many-families", "loud-face"]);
function group(findings) {
  const m = new Map();
  for (const f of [...findings].sort((a, b) => b.over - a.over)) {
    const k = PER_STRING.has(f.rule) ? `${f.rule}|${f.text}` : PAGE_WIDE.has(f.rule) ? f.rule : `${f.rule}|${f.selector ?? f.where}`;
    const was = m.get(k);
    if (!was) m.set(k, { ...f, group: undefined, states: [f.state], hits: 1 });
    else { was.hits++; if (!was.states.includes(f.state)) was.states.push(f.state); }
  }
  return [...m.values()];
}

export function lintType(appDir, outDir, budgets) {
  const L = limitsOf(budgets, "type"), skipped = [];
  const quality = readJson(path.join(appDir, "quality.json")), dir = readJson(path.join(appDir, "direction.json"));
  const all = loadDumps(outDir), dumps = all.filter((d) => d.size === "phone" || d.size === "desktop");
  if (!dumps.length) skipped.push("every rule: no page dumps in the output folder.");
  if (!dir) skipped.push("stray-family and stray-size: no direction.json.");
  const home = dumps.length ? defaultState(dumps, quality) : null;
  // A one-scheme site may only have dark dumps. Then those carry every rule.
  const lights = dumps.some((d) => d.scheme === "light");
  const raw = dumps.flatMap((d) => { const x = lights ? d : { ...d, scheme: "light" }; return [...checkDump(x, L, home), ...(dir && x.scheme === "light" ? checkDirection(x, dir, L) : [])]; });
  // The faces the contract names have to be on screen: a page that fell back to the system face
  // has no stray family, and is still not the design that was dealt.
  if (dir?.fonts && home) {
    const first = dumps.filter((d) => d.state === home && d.size === "phone");
    const seen = new Set(dumps.flatMap((d) => d.blocks.filter((b) => !srOnly(b)).map((b) => norm(b.ff))));
    const biggest = first.flatMap((d) => d.blocks.filter((b) => !srOnly(b) && !b.data && !b.svg)).sort((a, b) => b.fs - a.fs)[0];
    for (const f of dir.fonts) {
      if (SYSTEM.test(norm(f.family)) || /^system\b/i.test(f.family)) continue;
      if (f.role === "display" && biggest && norm(biggest.ff) !== norm(f.family))
        raw.push({ rule: "missing-family", state: home, where: `${home} ${selectorOf(biggest)}`, selector: f.family, text: biggest.t, measured: `largest text is in ${biggest.ff}`, limit: `${f.family} (display)`, over: 2 });
      else if (f.role !== "display" && !seen.has(norm(f.family)))
        raw.push({ rule: "missing-family", state: home, where: "every state", selector: f.family, measured: `no text is set in ${f.family}`, limit: `${f.family} (${f.role ?? "text"})`, over: 1.5 });
    }
  }
  const findings = group(raw);
  const excuses = applyExcuses(findings, quality, RULES);
  const phone = dumps.filter((d) => d.size === "phone" && (d.scheme === "light" || !lights));
  const blocks = phone.flatMap((d) => d.blocks.filter((b) => !srOnly(b) && !b.svg));
  const uniq = (f) => [...new Set(blocks.map(f))];
  const sizes = uniq((b) => Math.round(b.fs)).sort((a, b) => a - b), fams = uniq((b) => b.ff);
  const summary = dumps.length ? `Phone: ${sizes.length} sizes over all states (${sizes.join(" ")}), ${fams.length} families (${fams.join(", ")}), weights ${uniq((b) => b.fw).sort((a, b) => a - b).join(" ")}. Look rules up by id in design/type/rules.md.` : "";
  return writeReport({ name: "type", outDir, rules: RULES, findings, summary, skipped, excuses, countLimit: L.countLimit, data: { home, sizes, families: fams, loaded: [...new Set(dumps.flatMap((d) => d.page.fonts ?? []))] }, perRule: 4 });
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) main(lintType, "Usage: node tools/quality/type.mjs <app-dir> <out-dir> [--enforce]");
