// Holds interface copy to word budgets. Counting and length only: phrase patterns belong to tells.mjs.
//
//   node tools/quality/copy.mjs <app-dir> <out-dir> [--enforce]
//
// Reads  <out-dir>/dom/*-phone-light.json (page dumps, format in probe.mjs), <app-dir>/index.html,
//        <app-dir>/src/**, README.md, PRODUCT.md, DESIGN.md, quality.json, and design/budgets.json.
// Writes <out-dir>/lint/copy.json and copy.md, and prints the markdown.
// Exits 0, or with --enforce exits 1 when any unexcused `block` finding is left, or when unexcused
// `count` findings pass copy.countLimit in design/budgets.json.
//
// What counts as a word: a run of characters with at least one letter in it. "12.50" and "4" are
// figures, not copy. Sentence length does count figures, because people read them.
// What is left out of the word counts: blocks marked data (data-content) and text that only screen
// readers get (a 1 px box).

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

// id -> level and the one-line fix. Limits are in design/budgets.json under the same id.
export const RULES = {
  "first-screen-words": { level: "block", fix: "Cut to the product's name, one line and one action. Let the working object do the explaining." },
  "state-words": { level: "block", fix: "Delete helper lines, captions and notes first. Then move the rest behind the control it explains." },
  "page-height": { level: "block", fix: "Remove sections until the screen holds one job. Put a separate job on its own screen." },
  "heading-words": { level: "block", fix: "Name the thing in the heading. Drop the clause after the name." },
  "label-words": { level: "block", fix: "Verb and object: \"Add a team\"." },
  "label-long": { level: "note", fix: "Four words pass only when they name a thing. Otherwise cut one." },
  "sentence-words": { level: "block", fix: "Split it at the comma, or delete the half that explains." },
  "block-sentences": { level: "block", fix: "Keep the sentence that changes what the person does. Delete the others." },
  "long-blocks": { level: "block", fix: "Cut blocks to one line, or delete them. Start with the ones under a heading or a button." },
  "interface-words": { level: "block", fix: "Delete whole strings, not words: start with the longest list in copy.json." },
  "chat-words": { level: "block", fix: "One line per message. Drop greetings, recaps and offers of help." },
  "chain-words": { level: "note", fix: "Fold errors that lead to the same next step into one string." },
  "readme-words": { level: "block", fix: "Keep: what it is, one screenshot, how to run it, the license." },
  "product-words": { level: "block", fix: "Keep decisions and rules. Delete reasoning, history and options not taken." },
  "design-words": { level: "block", fix: "Point to direction.json and the token file. Keep only what they cannot say." },
  "data-share": { level: "count", fix: "Take data-content off the product's own words. It is for what people typed and the sample's rows." },
  "reading-grade": { level: "note", fix: "Shorter sentences, then shorter words." },
  "boilerplate": { level: "note", fix: "Say it once, on the screen where it matters." },
};

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const BUDGETS = path.resolve(HERE, "../../design/budgets.json");
const LEVELS = ["block", "count", "note"];

// ---- shared with type.mjs ----

export const readJson = (f) => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch (e) { if (e.code === "ENOENT") return null; throw new Error(`${f}: ${e.message}`); } };

// { firstScreen: { value: 30, why } } -> { firstScreen: 30 }
export const limitsOf = (budgets, section) => Object.fromEntries(Object.entries(budgets[section]).map(([k, v]) => [k, v.value]));

export function loadDumps(outDir) {
  const dir = path.join(outDir, "dom");
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter((f) => f.endsWith(".json")).sort().map((f) => {
    const d = readJson(path.join(dir, f));
    const m = /^(.*)-(phone|desktop)-(light|dark)\.json$/.exec(f);
    return { ...d, state: d.state ?? m?.[1] ?? f, size: d.size ?? m?.[2], scheme: d.scheme ?? m?.[3] };
  }).filter((d) => Array.isArray(d.blocks));
}

// Text only a screen reader gets: the usual recipe is a clipped 1 px box, so its content width is about 1.
export const srOnly = (b) => (b.cw <= 2 && b.w > 6) || (b.cls ?? []).some((c) => /^(sr|sr-only|visually-hidden|visuallyhidden)$/.test(c));

export const selectorOf = (b) => b.tag + (b.cls ?? []).slice(0, 2).map((c) => "." + c).join("");

// The state people land on: the first state in quality.json with no hash and no clicks, else one
// named home or start, else the first listed, else the first dump. Dumps come in file-name order,
// so "the first dump with no hash" was once a state three clicks in ("backed" sorts before
// "start"), and the first-screen word limit was measured on it (22 Dec 2026).
export function defaultState(dumps, quality) {
  const names = [...new Set(dumps.map((d) => d.state))];
  const states = (quality?.states ?? []).filter((s) => names.includes(s.name));
  const listed = states.map((s) => s.name);
  const landing = states.find((s) => !(s.hash ?? "") && !(s.clicks ?? []).length)?.name;
  const bare = states.length ? undefined : dumps.find((d) => d.hash === "")?.state;
  return landing ?? bare ?? names.find((n) => /^(home|start|landing)$/.test(n)) ?? listed[0] ?? names[0];
}

// Excuses from quality.json: at most five, each with a rule and a reason.
export function applyExcuses(findings, quality, rules) {
  const all = (quality?.lint?.allow ?? []).filter((a) => a.rule in rules);
  const valid = all.filter((a) => a.why);
  const list = valid.slice(0, 5);
  const used = [];
  for (const f of findings) {
    const hay = [f.where, f.text, f.selector].filter(Boolean).join(" ").toLowerCase();
    const a = list.find((x) => x.rule === f.rule && (!x.match || hay.includes(String(x.match).toLowerCase())));
    if (a) { f.excused = a.why; if (!used.includes(a)) used.push(a); }
  }
  const notes = [];
  if (all.length > valid.length) notes.push(`${all.length - valid.length} excuse(s) ignored: no \`why\`.`);
  if (valid.length > list.length) notes.push(`${valid.length - list.length} excuse(s) ignored: the limit is 5.`);
  return { used, notes };
}

// The same problem in several states is one finding with several states.
export function merge(findings) {
  const m = new Map();
  for (const f of findings) {
    const k = [f.rule, f.selector ?? "", f.text ?? "", f.text ? "" : f.where].join("|");
    const was = m.get(k);
    if (!was) m.set(k, { ...f, states: f.state ? [f.state] : [] });
    else {
      if (f.state && !was.states.includes(f.state)) was.states.push(f.state);
      if ((f.over ?? 0) > (was.over ?? 0)) Object.assign(was, { measured: f.measured, over: f.over, where: f.where });
    }
  }
  return [...m.values()];
}

export function writeReport({ name, outDir, rules, findings, summary, extra = [], skipped = [], excuses, countLimit, data = {}, perRule = 6 }) {
  for (const f of findings) f.level ??= rules[f.rule].level;
  findings.sort((a, b) => !!a.excused - !!b.excused || LEVELS.indexOf(a.level) - LEVELS.indexOf(b.level) || (b.over ?? 0) - (a.over ?? 0));
  const live = findings.filter((f) => !f.excused);
  const n = (l) => live.filter((f) => f.level === l).length;
  const blocked = n("block") > 0 || n("count") > countLimit;
  const cell = (s) => String(s ?? "").replace(/\|/g, "\\|").replace(/\s+/g, " ");
  const cut = (s, k) => (s.length > k ? s.slice(0, k - 1) + "…" : s);
  const rows = [], seen = {}, MAX = 48;
  for (const f of live) {
    seen[f.rule] = (seen[f.rule] ?? 0) + 1;
    if (seen[f.rule] > perRule || rows.length >= MAX) continue;
    const states = f.states?.length > 1 ? ` (+${f.states.length - 1} states)` : "";
    rows.push(`| ${f.level} | ${f.rule} | ${cell(cut(f.where, 70))}${states}${f.text ? `: "${cell(cut(f.text, 60))}"` : ""} | ${cell(f.measured)} | ${cell(f.limit)} | ${cell(f.fix ?? rules[f.rule].fix)} |`);
  }
  const more = live.length - rows.length;
  const md = [
    `# ${name}: ${blocked ? "over the limit" : "pass"}`, "",
    `${n("block")} blocking, ${n("count")} counted (limit ${countLimit}), ${n("note")} notes. ${summary}`, "",
    ...extra, ...(extra.length ? [""] : []),
    ...(rows.length ? ["| level | rule | where | measured | limit | fix |", "|---|---|---|---|---|---|", ...rows] : ["No findings."]),
    ...(more > 0 ? ["", `${more} more in lint/${name}.json: ${Object.entries(seen).filter(([r, c]) => c > rows.filter((x) => x.includes(`| ${r} |`)).length).map(([r, c]) => `${r} ${c}`).join(", ")}.`] : []),
    ...(excuses.used.length ? ["", ...excuses.used.map((a) => `Excused: ${a.rule}${a.match ? ` "${cell(a.match)}"` : ""}. ${cell(a.why)}`)] : []),
    ...(excuses.notes.length ? ["", ...excuses.notes] : []),
    ...(skipped.length ? ["", ...skipped.map((s) => `Skipped: ${s}`)] : []),
  ].join("\n") + "\n";
  const dir = path.join(outDir, "lint");
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, `${name}.json`), JSON.stringify({ blocked, counts: { block: n("block"), count: n("count"), note: n("note") }, ...data, excuses: excuses.used, skipped, findings }, null, 1));
  fs.writeFileSync(path.join(dir, `${name}.md`), md);
  return { md, blocked };
}

// ---- counting ----

const tokens = (t) => t.split(/[\s\u00a0\u202f/]+/).filter((w) => /[\p{L}\p{N}]/u.test(w));
export const wordCount = (t) => tokens(t).filter((w) => /\p{L}/u.test(w)).length;

const ABBR = /\b(?:e\.g|i\.e|vs|etc|Mr|Mrs|Ms|Dr|St|No|[ap]\.m)\.$/i;
export function sentences(t) {
  const out = []; let cur = "";
  for (const part of t.split(/(?<=[.!?…]["”’)]?)\s+/)) {
    cur = cur ? cur + " " + part : part;
    if (ABBR.test(cur)) continue;
    out.push(cur); cur = "";
  }
  if (cur) out.push(cur);
  return out.filter((s) => /\p{L}/u.test(s));
}

const syllables = (w) => {
  const s = w.toLowerCase().replace(/[^a-z]/g, "");
  if (s.length <= 3) return 1;
  return Math.max(1, (s.replace(/(?:[^laeiouy]es|[^laeiouytd]ed|[^laeiouy]e)$/, "").match(/[aeiouy]{1,2}/g) ?? []).length);
};
// Flesch-Kincaid grade over whole sentences. Labels and fragments are left out: they have no grammar to grade.
export function readingGrade(texts) {
  const s = [...new Set(texts)].flatMap(sentences).filter((x) => /[.!?]["”’)]?$/.test(x) && wordCount(x) >= 4);
  const w = s.flatMap((x) => tokens(x).filter((y) => /\p{L}/u.test(y)));
  if (s.length < 3) return null;
  return Math.round((0.39 * (w.length / s.length) + 11.8 * (w.reduce((n, x) => n + syllables(x), 0) / w.length) - 15.59) * 10) / 10;
}

// ---- screens: one per state. A dialog or sheet is its own screen ----

const pageTexts = (dump) => new Set(dump.blocks.filter((b) => !srOnly(b) && b.land !== "dialog").map((b) => b.t));
// Two states are moments of one screen when they share half the strings of the smaller one.
const sameScreen = (a, b) => { const [s, l] = a.size < b.size ? [a, b] : [b, a]; return s.size > 0 && [...s].filter((t) => l.has(t)).length / s.size >= 0.5; };

export function screensOf(dump, dumps = []) {
  const seen = dump.blocks.filter((b) => !srOnly(b));
  const dialog = seen.filter((b) => b.land === "dialog"), page = seen.filter((b) => b.land !== "dialog");
  const out = [];
  // The page under an open dialog is judged in the state that shows it bare, when there is one.
  const texts = dialog.length ? pageTexts(dump) : null;
  const bare = dialog.length && dumps.some((d) => d !== dump && !d.blocks.some((b) => b.land === "dialog") && sameScreen(texts, pageTexts(d)));
  if (!bare) out.push({ name: dump.state, state: dump.state, blocks: page, dump, dialog: false });
  if (dialog.length) out.push({ name: `${dump.state} (dialog)`, state: dump.state, blocks: dialog, dump, dialog: true });
  return out;
}

const LABEL = /^(a|button|tab|link|menuitem)$/;
// A card that is one big link holds several blocks. Only its first is the label; the rest is body text.
export function labelBlocks(blocks, dump) {
  const labels = new Set(blocks.filter((b) => LABEL.test(b.act ?? "")));
  const clickable = [...(dump.boxes ?? []).filter((x) => LABEL.test(x.act ?? "")), ...(dump.controls ?? []).filter((x) => LABEL.test(x.role ?? x.tag))];
  for (const x of clickable) {
    const inside = [...labels].filter((b) => b.x >= x.x - 1 && b.y >= x.y - 1 && b.x + b.w <= x.x + x.w + 1 && b.y + b.hgt <= x.y + x.h + 1);
    if (inside.length > 1) for (const b of inside.sort((p, q) => q.fs * q.fw - p.fs * p.fw || p.y - q.y).slice(1)) labels.delete(b);
  }
  return labels;
}

// Rows of text by line count, so one long data table outweighs its two-word header.
const lineShare = (blocks) => { const t = blocks.reduce((n, b) => n + b.lines, 0); return t ? blocks.filter((b) => b.data).reduce((n, b) => n + b.lines, 0) / t : 0; };

export function checkScreens(dumps, L, home) {
  const findings = [], table = [], stringStates = new Map();
  const own = [];
  for (const dump of dumps) for (const s of screensOf(dump, dumps)) {
    const mine = s.blocks.filter((b) => !b.data), data = s.blocks.filter((b) => b.data);
    // `dt` is the part of a block's text that sits in a data-content element of its own: a name
    // or an amount inside a sentence the product wrote.
    const inData = mine.reduce((n, b) => n + (b.dt ? wordCount(b.dt) : 0), 0);
    const words = mine.reduce((n, b) => n + wordCount(b.t), 0) - inData, dataWords = data.reduce((n, b) => n + wordCount(b.t), 0) + inData;
    const add = (rule, measured, limit, o = {}) => findings.push({ rule, state: s.name, where: s.name, measured, limit, ...o });
    const at = (b) => ({ where: `${s.name} ${selectorOf(b)}`, selector: selectorOf(b), text: b.t });
    const pages = dump.page.scrollH / dump.page.vh;
    const row = { screen: s.name, words, dataWords, first: null, pages: s.dialog ? null : Math.round(pages * 10) / 10, longBlocks: 0 };

    if (s.state === home && !s.dialog) {
      row.first = mine.filter((b) => b.y < dump.page.vh).reduce((n, b) => n + wordCount(b.t), 0);
      if (row.first > L["first-screen-words"]) add("first-screen-words", `${row.first} words`, L["first-screen-words"], { over: row.first / L["first-screen-words"] });
    }
    if (words > L["state-words"]) add("state-words", `${words} words`, L["state-words"], { over: words / L["state-words"] });
    if (!s.dialog && pages > L["page-height"] && lineShare(s.blocks) < L["page-height-data-share"]) add("page-height", `${pages.toFixed(1)} screens`, L["page-height"], { over: pages / L["page-height"] });

    const labels = labelBlocks(mine, dump);
    const long = [];
    for (const b of mine) {
      const w = wordCount(b.t), over = (n, l) => ({ ...at(b), over: n / l });
      stringStates.set(b.t, (stringStates.get(b.t) ?? new Set()).add(s.state));
      own.push(b.t);
      if (b.h) { if (w > L["heading-words"]) add("heading-words", `${w} words`, L["heading-words"], over(w, L["heading-words"])); }
      else if (labels.has(b)) {
        if (w >= L["label-words"]) add("label-words", `${w} words`, `under ${L["label-words"]}`, over(w, L["label-words"]));
        else if (w >= L["label-long"]) add("label-long", `${w} words`, `under ${L["label-long"]}`, over(w, L["label-long"]));
      }
      if (!labels.has(b)) {
        const ss = sentences(b.t), worst = Math.max(0, ...ss.map((x) => tokens(x).length));
        if (worst > L["sentence-words"]) add("sentence-words", `${worst} words`, L["sentence-words"], over(worst, L["sentence-words"]));
        if (ss.length > L["block-sentences"]) add("block-sentences", `${ss.length} sentences`, L["block-sentences"], over(ss.length, L["block-sentences"]));
        // Headings and display type wrap by design. Inline pieces of other sizes can fake a second line, so check the height too.
        if (!b.h && b.fs < L["long-blocks-max-size"] && b.lines > 1 && b.hgt > b.fs * 2 && w > 3) long.push(b);
      }
    }
    row.longBlocks = long.length;
    if (long.length > L["long-blocks"]) add("long-blocks", `${long.length} blocks`, L["long-blocks"], { over: long.length / L["long-blocks"], list: long.map((b) => b.t) });
    if (dataWords / (words + dataWords || 1) > L["data-share"] && data.length < L["data-share-min-blocks"] && dataWords >= L["data-share-min-words"])
      add("data-share", `${Math.round((100 * dataWords) / (words + dataWords))}% of words in ${data.length} block(s)`, `${L["data-share"] * 100}% with under ${L["data-share-min-blocks"]} blocks`, { over: 1 });
    table.push(row);
  }
  // Boilerplate is counted over different screens, not over moments of one screen.
  const screens = [];
  for (const d of dumps) { const t = pageTexts(d), hit = screens.find((s) => sameScreen(s.texts, t)); if (hit) hit.states.push(d.state); else screens.push({ texts: t, states: [d.state] }); }
  for (const [t, set] of stringStates) stringStates.set(t, new Set([...set].map((st) => screens.find((s) => s.states.includes(st)).states[0])));
  for (const [t, set] of stringStates) if (set.size >= L["boilerplate"] && wordCount(t) >= L["boilerplate-min-words"])
    findings.push({ rule: "boilerplate", where: [...set].slice(0, 3).join(", "), text: t, measured: `${set.size} screens`, limit: `under ${L["boilerplate"]}`, over: set.size / L["boilerplate"] });
  const grade = readingGrade(own);
  if (grade !== null && grade > L["reading-grade"]) findings.push({ rule: "reading-grade", where: "all states", measured: `grade ${grade}`, limit: L["reading-grade"], over: grade / L["reading-grade"] });
  return { findings, table, grade };
}

// ---- strings from source ----

const VOID = new Set("meta link input br hr img source path circle rect line use polyline polygon ellipse stop".split(" "));
const ENT = { "&amp;": "&", "&nbsp;": " ", "&rarr;": "→", "&middot;": "·", "&mdash;": "—", "&ndash;": "–", "&hellip;": "…", "&times;": "×", "&#39;": "'", "&apos;": "'", "&rsquo;": "’", "&lsquo;": "‘", "&ldquo;": "“", "&rdquo;": "”", "&quot;": '"' };

// Visible text in an HTML document or template: text nodes and placeholders. Not titles, alt text or labels for screen readers.
export function htmlStrings(html, line0 = 1) {
  const blank = (m) => m.replace(/[^\n]/g, " ");
  html = html.replace(/<!doctype[^>]*>/gi, blank).replace(/<(script|style|noscript|title)\b[\s\S]*?<\/\1>/gi, blank).replace(/<!--[\s\S]*?-->/g, blank);
  const out = [], stack = [];
  for (const m of html.matchAll(/<\/?([a-zA-Z][\w-]*)((?:[^<>"']|"[^"]*"|'[^']*')*)>|([^<]+)/g)) {
    const line = line0 + (html.slice(0, m.index).match(/\n/g)?.length ?? 0);
    const hidden = stack.some((s) => s.hidden);
    if (m[3] !== undefined) {
      const text = m[3].replace(/&[#\w]+;/g, (e) => ENT[e] ?? e).replace(/\s+/g, " ").trim();
      if (!hidden && /\p{L}/u.test(text)) out.push({ text, line, tag: stack.at(-1)?.tag ?? "", html: true });
      continue;
    }
    const tag = m[1].toLowerCase();
    if (m[0][1] === "/") { const k = stack.map((s) => s.tag).lastIndexOf(tag); if (k >= 0) stack.length = k; continue; }
    const ph = /\bplaceholder\s*=\s*(?:"([^"]*)"|'([^']*)')/.exec(m[2]);
    if (ph && !hidden && /\p{L}/u.test(ph[1] ?? ph[2])) out.push({ text: ph[1] ?? ph[2], line, tag: "placeholder", html: true });
    if (!VOID.has(tag) && !/\/\s*$/.test(m[2])) stack.push({ tag, hidden: /\bdata-content\b|class\s*=\s*["'][^"']*\b(sr-only|sr|visually-hidden|skip|skip-link)\b/.test(m[2]) || tag === "template" && /data-code/.test(m[2]) });
  }
  return out;
}

const SKIP_CALL = new Set("querySelector querySelectorAll getElementById getElementsByClassName closest matches add remove toggle contains setAttribute getAttribute removeAttribute hasAttribute addEventListener removeEventListener createElement createElementNS getItem setItem removeItem startsWith endsWith includes indexOf split join replace replaceAll test match log warn error debug info require $ $$ qs qsa byId get set has delete setProperty getPropertyValue removeProperty matchMedia postMessage dispatchEvent padStart padEnd toLocaleString toLocaleDateString toLocaleTimeString encode importKey digest getContext fetch open observe animate define register localeCompare describe it expect s svg URL RegExp CustomEvent Event NumberFormat DateTimeFormat announce".split(" "));
const SKIP_KEY = /^(class|className|id|role|type|href|src|srcset|sizes|for|htmlFor|rel|target|style|d|fill|stroke|viewBox|points|transform|easing|method|mode|kind|key|hash|font|alt|title|aria.*|data-.*|property|content|encoding|algorithm|hashName|namespace|abi|address|url|image|poster|autocomplete|inputmode|pattern|locale|timeZone|currency)$/;
const KEYWORD = /^(return|typeof|case|in|of|do|else|void|delete|instanceof|new|throw|yield|await|default)$/;

// String and template literals in JS or TS with enough context to tell copy from code. A lexer, not
// a parser: it follows brackets, object keys and call names, which is all the filter below needs.
export function jsStrings(src) {
  const out = [];
  let i = 0, line = 1;
  const skipWs = (k) => { for (;;) { while (/\s/.test(src[k] ?? "x")) k++; if (src.startsWith("//", k)) { while (k < src.length && src[k] !== "\n") k++; } else if (src.startsWith("/*", k)) { const e = src.indexOf("*/", k + 2); k = e < 0 ? src.length : e + 2; } else return k; } };
  const peek = () => { const k = skipWs(i); return /^(===|!==|==|!=|\|\||\?\?)/.exec(src.slice(k, k + 3))?.[0] ?? src[k] ?? ""; };
  const run = (close, base) => {
    const frames = [base];
    let prev = "", prev2 = "";
    const set = (t) => { prev2 = prev; prev = t; };
    const emit = (text, at) => {
      const f = frames.at(-1), next = peek();
      const isKey = next === ":" && f.type === "{" && (prev === "{" || prev === ",");
      const call = [...frames].reverse().find((x) => x.type === "(");
      const keyed = [...frames].reverse().find((x) => x.type === "{" && x.key) ?? null;
      const cmp = /^(===|!==|==|!=)$/;
      if (!(isKey || cmp.test(prev) || cmp.test(next) || /^(case|from|import|typeof|\|)$/.test(prev) || next === "|" || (prev === "[" && f.access)))
        out.push({ text, line: at, call: call?.name ?? "", arg: call?.arg ?? 0, direct: f.type === "(", key: f.type === "{" ? f.key : keyed && frames.indexOf(keyed) > frames.indexOf(call) ? keyed.key : null });
      if (f.type === "{" && f.key === null && isKey) f.key = text;
      set("str");
    };
    while (i < src.length) {
      const c = src[i];
      if (c === "\n") { line++; i++; continue; }
      if (/\s/.test(c)) { i++; continue; }
      if (c === "/" && (src[i + 1] === "/" || src[i + 1] === "*")) { const k = src[i + 1] === "/" ? src.indexOf("\n", i) : src.indexOf("*/", i) + 2; const e = k < i + 2 ? src.length : k; line += src.slice(i, e).match(/\n/g)?.length ?? 0; i = e; continue; }
      if (c === '"' || c === "'") {
        const at = line; let t = ""; i++;
        while (i < src.length && src[i] !== c && src[i] !== "\n") { if (src[i] === "\\") { const u = /^\\u\{?([0-9a-fA-F]{4,5})\}?/.exec(src.slice(i, i + 9)); if (u) { t += String.fromCodePoint(parseInt(u[1], 16)); i += u[0].length; continue; } t += /[nrt]/.test(src[i + 1]) ? " " : src[i + 1] ?? ""; i += 2; } else t += src[i++]; }
        if (src[i] === c) i++;
        emit(t, at); continue;
      }
      if (c === "`") {
        const at = line; let t = ""; i++;
        const f = frames.at(-1), call = [...frames].reverse().find((x) => x.type === "(");
        while (i < src.length && src[i] !== "`") {
          if (src[i] === "\\") { t += /[nrt]/.test(src[i + 1]) ? " " : src[i + 1] ?? ""; i += 2; }
          else if (src[i] === "$" && src[i + 1] === "{") { i += 2; run("}", { ...(call ?? f), type: call ? "(" : f.type, key: f.key ?? null }); t += "{}"; }
          else { if (src[i] === "\n") line++; t += src[i++]; }
        }
        i++; emit(t, at); continue;
      }
      if (c === "/" && (!prev || KEYWORD.test(prev) || !/^(\w|\$|str|\)|\]|\})/.test(prev.at(-1) ?? ""))) { // a regular expression
        let k = i + 1, set1 = false;
        while (k < src.length && src[k] !== "\n" && (src[k] !== "/" || set1)) { if (src[k] === "\\") k++; else if (src[k] === "[") set1 = true; else if (src[k] === "]") set1 = false; k++; }
        i = k + 1; while (/[a-z]/.test(src[i] ?? "")) i++; set("re"); prev = "str"; continue;
      }
      const id = /^[\p{L}_$][\p{L}\p{N}_$]*/u.exec(src.slice(i, i + 80));
      if (id) { i += id[0].length; set(id[0]); if (frames.at(-1).type === "{" && frames.at(-1).key === null && /^\s*:/.test(src.slice(i, i + 3)) && /^[{,;]$/.test(prev2)) frames.at(-1).key = id[0]; continue; }
      if (/\d/.test(c)) { while (/[\w.]/.test(src[i] ?? "")) i++; set("0"); continue; }
      if (c === close && frames.length === 1) { i++; return; }
      if (c === "(") { frames.push({ type: "(", name: /^[\w$]+$/.test(prev) ? prev : prev === ">" ? "generic" : "", arg: 0 }); }
      else if (c === "[") frames.push({ type: "[", access: /^([\w$]+|\)|\]|str)$/.test(prev) && !KEYWORD.test(prev) });
      else if (c === "{") frames.push({ type: "{", key: null });
      else if (/[)\]}]/.test(c)) { if (frames.length > 1) frames.pop(); }
      else if (c === ",") { const f = frames.at(-1); if (f.type === "(") f.arg++; if (f.type === "{") f.key = null; }
      else if (c === ";") { const f = frames.at(-1); if (f.type === "{") f.key = null; }
      const op = /^(===|!==|==|!=|\|\||&&|\?\?|=>)/.exec(src.slice(i, i + 3))?.[0] ?? c;
      i += op.length; set(op);
    }
  };
  run(null, { type: "top", key: null });
  return out;
}

const CODEY = /^\[|\d(?:px|rem|em|vw|ms)\b|=>|&&|\|\||var\(--|https?:|^\s*[#.@][\w-]+(?:[ .#>:[]|$)|^[\w-]+(?::[\w-]+)+$|^[a-z0-9_\-:./{}]+$|translate|rotate\(|scale\(|cubic-bezier|\bpx\b|--[a-z]|^M[\d .-]+|^\(?[a-z-]+: ?[\w-]+\)?$/;
const CLASSY = /^[a-z][\w-]*(?: [a-z][\w-]*)*$/; // "btn primary": every part could be a class name
function isCopy(s) {
  if (s.html) return true;
  if (SKIP_CALL.has(s.call) && s.direct) return false;
  if ((s.call === "h" || s.call === "el") && s.direct && s.arg === 0) return false;
  if (s.key && SKIP_KEY.test(s.key)) return false;
  const t = s.text.replace(/\{\}/g, " ").trim();
  if (!/\p{L}{2}/u.test(t) || CODEY.test(s.text)) return false;
  if (CLASSY.test(t) && (/-/.test(t) || /class/i.test(s.key ?? ""))) return false;
  if (/\s/.test(t)) return /\p{Ll}/u.test(t);
  return /^\p{Lu}\p{Ll}/u.test(t) && ((s.call === "h" || s.call === "el") || /^(label|text|textContent|heading|cta|placeholder|caption)$/.test(s.key ?? "")) || (/\{\}/.test(s.text) && /^\p{Ll}{3,}$/u.test(t) && /\s/.test(s.text));
}

const walk = (d) => (fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.name === "node_modules" ? [] : e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)])) : []);
const SEED = /(^|\/)src\/demo\/|(^|\/)(demo|seed)\.[^/]+$/;

// Every string a person can read, once each. The area says where it lives. interface-words covers ui
// and domain; chat messages (src/worker) and chain errors (src/chain) have their own numbers.
export function interfaceStrings(appDir) {
  const out = new Map();
  const files = [path.join(appDir, "index.html"), ...walk(path.join(appDir, "src"))].filter((f) => fs.existsSync(f));
  for (const f of files) {
    const rel = path.relative(appDir, f).split(path.sep).join("/");
    // src/worker/transcript.ts plays the chat's sample: its headings and the person's typed lines
    // are nobody's interface.
    if (SEED.test(rel) || /\.(test|spec|d|gen)\.|(^|\/)(test|__tests__)\//.test(rel) || rel === "src/worker/transcript.ts") continue;
    const ext = path.extname(f);
    let src, found = [];
    if (/^\.(html|svelte|vue)$/.test(ext)) found = htmlStrings(fs.readFileSync(f, "utf8"));
    else if (/^\.[mc]?[jt]sx?$/.test(ext)) {
      src = fs.readFileSync(f, "utf8");
      if (/x$/.test(ext)) src = src.replace(/>([^<>{}=;()]*\p{L}[^<>{}=;()]*)(?=<\/|\{|<\w)/gu, (m, t, at) => { found.push({ text: t.replace(/\s+/g, " ").trim(), line: src.slice(0, at).split("\n").length, html: true }); return m.replace(/[^\n>]/g, " "); });
      for (const s of jsStrings(src)) {
        if (/<[a-zA-Z][^>]*>/.test(s.text)) found.push(...htmlStrings(s.text, s.line));
        else found.push({ ...s, text: s.text.replace(/\s+/g, " ").trim() });
      }
    } else if (/(^|\/)(copy|strings|messages|text|en)\.json$/.test(rel)) {
      (function visit(v) { if (typeof v === "string") found.push({ text: v, line: 1, html: true }); else if (v && typeof v === "object") Object.values(v).forEach(visit); })(readJson(f));
    }
    const area = /src\/worker\//.test(rel) ? "chat" : /src\/chain\//.test(rel) ? "chain" : /src\/domain\//.test(rel) ? "domain" : "ui";
    for (const s of found) if (isCopy(s)) {
      const text = s.text.replace(/\{\}/g, "{…}"), words = wordCount(text);
      if (words && (!out.has(text) || (area === "ui" && out.get(text).area !== "ui"))) out.set(text, { text, words, file: rel, line: s.line, area });
    }
  }
  return [...out.values()];
}

// Prose in a markdown file: no code, no HTML tags, no link targets, no image lines.
export function markdownWords(md) {
  return wordCount(md.replace(/^---\n[\s\S]*?\n---\n/, "").replace(/```[\s\S]*?(```|$)/g, " ").replace(/!\[[^\]]*\]\([^)]*\)/g, " ").replace(/\]\([^)]*\)/g, "]").replace(/<[^>]+>/g, " ").replace(/https?:\S+/g, " ").replace(/`[^`]*`/g, " x "));
}

// ---- run ----

export function lintCopy(appDir, outDir, budgets) {
  const L = limitsOf(budgets, "copy");
  const quality = readJson(path.join(appDir, "quality.json"));
  const all = loadDumps(outDir), skipped = [], extra = [];
  let dumps = all.filter((d) => d.size === "phone" && d.scheme === "light");
  if (!dumps.length) dumps = all.filter((d) => d.size === "phone"); // a one-scheme site may only have dark
  let findings = [], table = [], grade = null;
  const home = dumps.length ? defaultState(dumps, quality) : null;
  if (dumps.length) ({ findings, table, grade } = checkScreens(dumps, L, home));
  else skipped.push("per-screen budgets: no phone dumps in the output folder.");

  let strings = [];
  const sum = {};
  if (fs.existsSync(path.join(appDir, "src")) || fs.existsSync(path.join(appDir, "index.html"))) {
    strings = interfaceStrings(appDir);
    for (const s of strings) sum[s.area] = (sum[s.area] ?? 0) + s.words;
    const n = (sum.ui ?? 0) + (sum.domain ?? 0);
    for (const [rule, area] of [["chat-words", "chat"], ["chain-words", "chain"]]) if ((sum[area] ?? 0) > L[rule]) findings.push({ rule, where: `src/${area === "chat" ? "worker" : "chain"}/`, measured: `${sum[area]} words`, limit: L[rule], over: sum[area] / L[rule] });
    if (n > L["interface-words"]) findings.push({ rule: "interface-words", where: "index.html and src/", measured: `${n} words`, limit: L["interface-words"], over: n / L["interface-words"] });
  } else skipped.push("interface-words: no src/ or index.html.");
  const docs = {};
  for (const [rule, file] of [["readme-words", "README.md"], ["product-words", "PRODUCT.md"], ["design-words", "DESIGN.md"]]) {
    const f = path.join(appDir, file);
    if (!fs.existsSync(f)) { skipped.push(`${rule}: no ${file}.`); continue; }
    const n = docs[file] = markdownWords(fs.readFileSync(f, "utf8"));
    if (n > L[rule]) findings.push({ rule, where: file, measured: `${n} words`, limit: L[rule], over: n / L[rule] });
  }

  findings = merge(findings);
  const excuses = applyExcuses(findings, quality, RULES);
  const dataWords = table.reduce((n, r) => n + r.dataWords, 0), words = table.reduce((n, r) => n + r.words, 0);
  const worst = [...table].sort((a, b) => b.words - a.words)[0], first = table.find((r) => r.first !== null);
  const summary = [
    first && `First screen ${first.first} words.`, worst && `Longest state ${worst.words} words (${worst.screen}).`,
    `Interface ${(sum.ui ?? 0) + (sum.domain ?? 0)} words from source${["chat", "chain"].filter((a) => sum[a]).map((a) => `, ${a} ${sum[a]}`).join("")}.`,
    grade !== null && `Reading grade ${grade}.`, table.length && `Left out as data: ${dataWords} of ${words + dataWords} words over ${table.length} screens.`,
  ].filter(Boolean).join(" ");
  if (table.length) extra.push("Most words per screen: " + [...table].sort((a, b) => b.words - a.words).slice(0, 6).map((r) => `${r.screen} ${r.words}${r.dataWords ? ` (+${r.dataWords} data)` : ""}${r.pages ? `, ${r.pages} screens tall` : ""}`).join("; ") + ".");
  // Two lists for the person writing the words and for the fresh reader: the chat's lines, which no
  // screenshot shows, and the page's lines that no state reaches (errors, sheets). Both were only
  // readable in source, so nobody read them as a person would (22 Dec 2026).
  if (strings.length) {
    const seen = dumps.flatMap((d) => d.blocks.map((b) => b.t)).join("\n").toLowerCase();
    const shown = (t) => t.toLowerCase().split("{…}").map((x) => x.trim()).filter((x) => x.length >= 4).every((x) => seen.includes(x));
    const rows = (list) => list.map((x) => `- ${x.text}  (${x.file}:${x.line})`).join("\n");
    const chat = strings.filter((x) => x.area === "chat"), unseen = dumps.length ? strings.filter((x) => x.area === "ui" && x.words >= 2 && !shown(x.text)) : [];
    fs.mkdirSync(path.join(outDir, "lint"), { recursive: true });
    fs.writeFileSync(path.join(outDir, "lint", "chat.md"), `# What the chat says\n\n${chat.length} lines, ${sum.chat ?? 0} words, in source order.\n\n${rows(chat)}\n`);
    fs.writeFileSync(path.join(outDir, "lint", "unseen.md"), `# Lines no state shows\n\n${unseen.length} lines of the page are in no phone screenshot. Read them here, and give each sheet or error a state in quality.json when it matters.\n\n${rows(unseen)}\n`);
    extra.push(`Chat lines: lint/chat.md (${chat.length}). Page lines no state shows: lint/unseen.md (${unseen.length}).`);
  }
  return writeReport({ name: "copy", outDir, rules: RULES, findings, summary, extra, skipped, excuses, countLimit: L.countLimit,
    data: { home, screens: table, readingGrade: grade, interface: sum, docs, longestStrings: strings.filter((s) => s.area === "ui").sort((a, b) => b.words - a.words).slice(0, 25) } });
}

export function main(lint, usage) {
  const args = process.argv.slice(2), [app, out] = args.filter((a) => !a.startsWith("--"));
  if (!app || !out) { console.error(usage); process.exit(2); }
  const budgets = readJson(BUDGETS);
  if (!budgets) { console.error(`Missing ${BUDGETS}`); process.exit(2); }
  const { md, blocked } = lint(path.resolve(app), path.resolve(out), budgets);
  process.stdout.write(md);
  if (args.includes("--enforce") && blocked) process.exitCode = 1;
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) main(lintCopy, "Usage: node tools/quality/copy.mjs <app-dir> <out-dir> [--enforce]");
