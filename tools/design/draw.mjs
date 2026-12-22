// Deals a design direction. The builder says what is true of the product; this script decides what
// gets built. Asked to choose, a model goes back to its favorite, which is how 13 of the first 16
// sites came out as one look.
//
//   node tools/design/draw.mjs menu                 the short index of layouts and languages, for marking
//   node tools/design/draw.mjs deal apps/<dir>      reads apps/<dir>/eligible.json, writes apps/<dir>/deal.json
//                                                   and prints the three dealt directions in full
//   node tools/design/draw.mjs verify apps/<dir>    checks apps/<dir>/direction.json against the deal
//   node tools/design/draw.mjs barred               what the ledger rules out today, and why
//
// Zero dependencies. The same seed, eligible lists and ledger always give the same deal.
import fs from "node:fs";
import { groundBand, parseColor, RETIRED_GROUNDS } from "../quality/sameness.mjs";
import { lineTells } from "../quality/tells.mjs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const D = (...p) => path.join(ROOT, "design", ...p);

// How many recent builds a value stays out for, per axis. Layout and language rest longest because
// they are what people see first.
export const VETO = /^(false claim|impossible asset|slower than a (plain )?form|sameness)\b/i;
export const WINDOW = { layout: 12, layout_group: 2, language: 12, language_kind: 2, medium: 1, ground: 2, type: 3, explain: 2, motion: 1, density: 0, hue: 2 };
export const AXES = Object.keys(WINDOW);
export const MIN_DIFF = 8, COMPARE = 8; // a new build differs from each of the last 8 on at least 8 of the 11 axes
export const VALUES = {
  layout_group: ["object", "timeplace", "board", "quantity", "sequence", "language", "surface"],
  language_kind: ["T", "D", "I", "M", "L", "S", "P"],
  medium: ["dom", "svg", "canvas", "shader", "3d", "sprite", "photo", "archive", "video", "map", "plates"],
  ground: ["white", "coolpale", "midtone", "saturated", "deep", "split", "scene"],
  type: ["grotesque", "geometric", "humanist", "rounded", "condensed", "wide", "narrow", "slab", "serif", "light", "bitmap", "comic", "lettering", "variable", "system"],
  explain: ["E1", "E2", "E3", "E4", "E5", "E6"],
  motion: ["instant", "mechanical", "spring", "continuous", "cut", "stepped", "regroup"],
  density: ["sparse", "medium", "dense"],
  // The hue of the color that covers the most screen: the ground when the ground has color, the
  // signal color when it is white or a scene. OKLCH hue, twelve sectors of 30 degrees.
  hue: ["0-30", "30-60", "60-90", "90-120", "120-150", "150-180", "180-210", "210-240", "240-270", "270-300", "300-330", "330-360"],
};
export const EXPLAIN = {
  E1: "Tool only. The first screen is the tool, and its labels are enough.",
  E2: "Sample to alter. Opens on a realistic example already filled in, marked as a sample. Changing it is how people learn, so the main control acts on the sample.",
  E3: "Plays once. A demo round of 10 seconds or less runs in the real interface, then hands over. It can be skipped and never repeats. With reduced motion it does not play: the screenshots are taken that way, so they show the screen after the hand-over, which has to stand on its own.",
  E4: "Other side. Shows what the other person will see, live, as you fill in yours.",
  E5: "One figure, one variable. A single figure goes through three or four states and becomes the tool.",
  E6: "Separate plain page. The tool has one text link to a how-it-works page of under 150 words with no figures.",
};

// ---------- reading the menus ----------
// An entry is "## <ID> <name>" followed by "- key: value" lines (design/README.md, "Menu format").
export function parseMenu(text) {
  const out = [];
  let cur = null;
  for (const line of text.split("\n")) {
    const h = /^##\s+([A-Za-z0-9]+)\s+(.+?)\s*$/.exec(line);
    if (h) { cur = { id: h[1], name: h[2] }; out.push(cur); continue; }
    const kv = /^-\s+([a-z][a-z ]*?):\s*(.*)$/.exec(line);
    if (cur && kv) cur[kv[1].replace(/ /g, "_")] = kv[2].trim();
    else if (/^#\s|^###/.test(line)) cur = null;
  }
  return out;
}
const list = (v) => (v ?? "").split(",").map((s) => s.trim()).filter(Boolean);
export function loadMenus(dir = D()) {
  const read = (f) => (fs.existsSync(path.join(dir, f)) ? fs.readFileSync(path.join(dir, f), "utf8") : "");
  const layouts = parseMenu(read("layouts.md")).filter((e) => /^A\d\d$/.test(e.id));
  const languages = parseMenu(read("languages.md")).filter((e) => /^B\d\d$/.test(e.id)).map((e) => ({ ...e, mediums: list(e.mediums), grounds: list(e.grounds), types: list(e.type), motions: list(e.motion) }));
  const mediums = parseMenu(read("mediums.md")).filter((e) => VALUES.medium.includes(e.id));
  const libFile = path.join(dir, "type", "library.json");
  const library = fs.existsSync(libFile) ? JSON.parse(fs.readFileSync(libFile, "utf8")) : { policy: { classes_enabled: [1] }, families: [] };
  return { layouts, languages, mediums, library };
}
export const readLedger = (file = D("ledger.jsonl")) => (fs.existsSync(file) ? fs.readFileSync(file, "utf8").split("\n").filter((l) => l.trim()).map((l) => JSON.parse(l)) : []);

// ---------- the deal ----------
export function rng(seed) { // xorshift128+ seeded from sha256: the same on every machine and Node version
  const h = crypto.createHash("sha256").update(seed).digest();
  let a = h.readBigUInt64LE(0) || 1n, b = h.readBigUInt64LE(8) || 2n;
  const M = (1n << 64n) - 1n;
  const next = () => { let x = a; const y = b; a = y; x ^= (x << 23n) & M; x ^= x >> 17n; x ^= y ^ (y >> 26n); b = x; return Number(((x + y) & M) >> 11n) / 2 ** 53; };
  return { next, pick: (arr) => arr[Math.floor(next() * arr.length)], shuffle: (arr) => { const o = [...arr]; for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; } return o; } };
}
export function clears(c, ledger, slack = 0) {
  for (const [axis, n0] of Object.entries(WINDOW)) {
    const n = axis === "layout" || axis === "language" ? Math.max(6, n0 - 2 * slack) : Math.max(0, n0 - slack);
    if (n && ledger.slice(-n).some((b) => b[axis] != null && b[axis] === c[axis])) return false;
  }
  return ledger.slice(-COMPARE).every((b) => AXES.filter((a) => c[a] !== b[a]).length >= MIN_DIFF - slack);
}
export function deal({ seed, layouts, languages, menus, ledger, n = 3 }) {
  const r = rng(seed);
  const L = menus.layouts.filter((e) => layouts.includes(e.id));
  // A type class with no display face left to use cannot be dealt.
  const open = new Set(unusedDisplay(menus, ledger).flatMap((f) => f.type ?? []));
  const B = menus.languages.filter((e) => languages.includes(e.id)).map((e) => ({ ...e, types: menus.library.families.length ? e.types.filter((t) => open.has(t)) : e.types })).filter((e) => e.types.length);
  if (!L.length || !B.length) return { slack: null, directions: [] };
  for (let slack = 0; slack <= 3; slack++) {
    const out = [];
    for (let i = 0; i < 8000 && out.length < n; i++) {
      const a = r.pick(L), b = r.pick(B);
      const c = { layout: a.id, layout_group: a.group, language: b.id, language_kind: b.kind, medium: r.pick(b.mediums), ground: r.pick(b.grounds), type: r.pick(b.types), explain: r.pick(VALUES.explain), motion: r.pick(b.motions), density: r.pick(VALUES.density), hue: r.pick(VALUES.hue) };
      if (clears(c, ledger, slack) && out.every((o) => o.layout !== c.layout && o.language !== c.language && o.layout_group !== c.layout_group)) out.push(c);
    }
    if (out.length === n) return { slack, directions: out };
  }
  return { slack: null, directions: [] };
}
// Font candidates for a dealt type class: enabled license class, not a default-tier face, never a
// display face before, and not the text face of the last three builds.
const usable = (menus) => { const enabled = new Set(menus.library.policy?.classes_enabled ?? [1]); return (f) => enabled.has(f.class) && f.enabled !== false && f.tier !== "default"; };
function unusedDisplay(menus, ledger) {
  const ok = usable(menus);
  const used = new Set([...ledger.map((b) => (b.display ?? "").toLowerCase()), ...menus.library.families.filter((f) => (f.used_by ?? []).some((u) => /:display$/.test(u))).map((f) => f.family.toLowerCase())]);
  return menus.library.families.filter((f) => ok(f) && (f.roles ?? []).includes("display") && !used.has(f.family.toLowerCase()));
}
// Text faces are paired, not drawn at random: a plain face under an expressive display face, a
// contrasting one under a plain display face, and faces with lining table figures first on a dense
// screen. A file over 80 KB cannot share the 100 KB budget with a display face, so it is left out.
const PLAIN_SANS = ["grotesque", "humanist", "geometric", "narrow", "rounded"];
const PAIRS = {
  grotesque: ["serif", "humanist"], geometric: ["serif", "humanist", "grotesque"], humanist: ["serif", "grotesque"], rounded: ["humanist", "grotesque"],
  condensed: ["grotesque", "humanist", "serif"], wide: ["grotesque", "humanist", "narrow"], narrow: ["humanist", "serif", "grotesque"], system: ["serif", "humanist"],
  slab: ["grotesque", "humanist"], serif: ["humanist", "grotesque", "serif"], light: ["humanist", "grotesque"], variable: ["humanist", "grotesque", "serif"],
  bitmap: ["grotesque", "narrow"], comic: ["humanist", "rounded", "narrow"], lettering: ["grotesque", "humanist", "serif"],
};
export function fontCandidates(axes, menus, ledger, seed, count = 4) {
  const r = rng(seed + "|fonts|" + axes.layout + axes.language);
  const okFace = usable(menus), ok = (f) => okFace(f) || (menus.library.policy?.classes_enabled ?? [1]).includes(f.class) && f.enabled !== false;
  const recentText = new Set(ledger.slice(-3).map((b) => (b.body ?? "").toLowerCase()));
  const display = r.shuffle(unusedDisplay(menus, ledger).filter((f) => (f.type ?? []).includes(axes.type))).slice(0, count);
  const want = PAIRS[axes.type] ?? PLAIN_SANS, loud = ["comic", "lettering", "bitmap"];
  const pool = menus.library.families.filter((f) => ok(f) && f.tier !== "default" && (f.roles ?? []).includes("text") && !recentText.has(f.family.toLowerCase())
    && (f.weight_kb ?? 0) <= 80 && !/japanese/i.test(f.note ?? "") && !(f.type ?? []).some((t) => loud.includes(t)) && (f.type ?? []).some((t) => want.includes(t)));
  const dense = axes.density === "dense", tab = (f) => (f.features ?? []).includes("tnum");
  // one face from each paired class in turn, so the four are not four of a kind
  const byClass = want.map((t) => r.shuffle(pool.filter((f) => (f.type ?? []).includes(t))).sort((a, b) => (dense ? tab(b) - tab(a) : 0)));
  const text = [];
  for (let i = 0; text.length < count && byClass.some((l) => l.length); i++) { const f = byClass[i % byClass.length].shift(); if (f && !text.includes(f)) text.push(f); }
  return { display, text };
}

// ---------- eligible.json ----------
// { "fact": "...", "reflex": ["look", "look"], "layouts": { "A01": "ok", "A02": "no: reason" , ... }, "languages": { ... } }
export function readEligible(appDir, menus) {
  const file = path.join(appDir, "eligible.json");
  if (!fs.existsSync(file)) fail(`Missing ${file}. Write it first: recipe/2-direction.md, step 3.`);
  const e = JSON.parse(fs.readFileSync(file, "utf8"));
  const problems = [];
  if (!e.fact || e.fact.split(/\s+/).length < 6) problems.push(`"fact" is missing or under 6 words`);
  if (!Array.isArray(e.reflex) || e.reflex.length !== 2) problems.push(`"reflex" must name exactly two looks a stranger would guess from the category`);
  const check = (key, entries) => {
    const marks = e[key] ?? {}, ok = [];
    for (const it of entries) {
      const m = marks[it.id];
      if (m == null) { problems.push(`${key}: ${it.id} is not marked`); continue; }
      if (m === "ok") { ok.push(it.id); continue; }
      const why = /^no:\s*(.+)$/.exec(m);
      if (!why) problems.push(`${key}: ${it.id} must be "ok" or "no: <reason>"`);
      else if (why[1].split(/\s+/).length > 10) problems.push(`${key}: ${it.id} reason is over 10 words`);
    }
    if (ok.length < 8) problems.push(`${key}: only ${ok.length} marked ok; at least 8 are needed, aim for 12. Reject only what would be false, unusable or one of the two reflex looks.`);
    return ok;
  };
  const layouts = check("layouts", menus.layouts), languages = check("languages", menus.languages);
  if (problems.length) fail("eligible.json:\n- " + problems.join("\n- "));
  return { ...e, okLayouts: layouts, okLanguages: languages };
}
const fail = (msg) => { console.error(msg); process.exit(1); };

// ---------- printing ----------
const card = (title, e, keys) => [`### ${title}: ${e.id} ${e.name}`, ...keys.filter((k) => e[k]).map((k) => `- ${k.replace(/_/g, " ")}: ${Array.isArray(e[k]) ? e[k].join(", ") : e[k]}`)].join("\n");
function printDirection(i, c, menus, fonts) {
  const a = menus.layouts.find((e) => e.id === c.layout), b = menus.languages.find((e) => e.id === c.language), m = menus.mediums.find((e) => e.id === c.medium);
  const lines = [`\n## Direction ${i + 1}`, "", "```json", JSON.stringify(c), "```", "",
    card("Layout", a, ["group", "principle", "phone", "desktop", "suits", "wrong_for", "needs", "study", "trap"]), "",
    card("Language", b, ["kind", "look", "build", "suits", "wrong_for", "study", "trap"]), "",
    m ? card("Medium", m, ["fits", "make", "stack", "budget", "fallback", "test", "trap"]) : `### Medium: ${c.medium} (no entry in design/mediums.md)`, "",
    `### Ground: ${c.ground}, hue ${c.hue}`,
    `- ${["white", "scene", "split"].includes(c.ground) ? `A ${c.ground} ground has no hue of its own, so the dealt hue goes on the signal color: the one that marks the main action.` : "The hue is the ground's own. A ground too gray to show it (chroma under 0.015) puts the hue on the signal color instead."} Within 15 degrees either side is fine.`,
    `- Check a color before you commit to it: node tools/design/draw.mjs color "oklch(0.80 0.09 20)"`,
    `### Type: ${c.type}`,
    `- display candidates: ${fonts.display.map((f) => `${f.family} (${f.weight_kb ?? "?"} KB; ${f.license}; ${f.note ?? ""})`).join(" | ") || "none left in this class: say so in direction.json and take a face from the nearest class"}`,
    `- text candidates, paired to this type class: ${fonts.text.map((f) => `${f.family} (${f.weight_kb ?? "?"} KB; ${f.note ?? ""})`).join(" | ") || "none: use the display family's text weights"}`,
    `- the display family may also set the text when design/type/library.json lists it with the role "text". Files before first paint: 100 KB in all.`,
    `### Motion: ${c.motion}. Density: ${c.density}.`,
    `### Explanation: ${c.explain}. ${EXPLAIN[c.explain]}`];
  console.log(lines.join("\n"));
}

// ---------- commands ----------
const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const [cmd, appArg] = process.argv.slice(2);
  const menus = loadMenus();
  const ledger = readLedger();
  if (cmd === "color" && appArg) {
    const c = parseColor(appArg);
    if (!c) fail(`"${appArg}" is not a color this script reads. Write it as #rrggbb, rgb() or oklch(L C h).`);
    const sector = c.h == null || c.C < 0.015 ? "none you can see" : `${Math.floor(c.h / 30) * 30}-${Math.floor(c.h / 30) * 30 + 30}`;
    console.log(`${appArg}: lightness ${c.L.toFixed(3)}, chroma ${c.C.toFixed(3)}, hue ${c.h == null ? "none" : Math.round(c.h)}\nAs a ground it measures as: ${groundBand(c)}${RETIRED_GROUNDS.includes(groundBand(c)) ? " (retired: not allowed)" : ""}\nHue sector: ${sector}`);
  } else if (cmd === "menu" && ["layouts", "languages"].includes(appArg)) {
    // half the menu at a time, for tools that cut long output short
    if (appArg === "layouts") { console.log("LAYOUTS\nid | name | principle | suits | wrong for | needs"); for (const e of menus.layouts) console.log(`${e.id} | ${e.name} | ${e.principle ?? ""} | ${e.suits ?? ""} | ${e.wrong_for ?? ""} | ${e.needs ?? ""}`); }
    else { console.log("LANGUAGES\nid | name | look | suits | wrong for"); for (const e of menus.languages) console.log(`${e.id} | ${e.name} | ${e.look ?? ""} | ${e.suits ?? ""} | ${e.wrong_for ?? ""}`); }
  } else if (cmd === "menu") {
    console.log("Mark every id in apps/<dir>/eligible.json as \"ok\" or \"no: <reason, 10 words at most>\". All of them: the deal refuses a list with an id missing.\nReject only what would be false for this product (\"needs\" names data, photos or permissions it lacks), what would make its core task unusable (\"wrong for\" names that task), or what is one of its two reflex looks. Taste is not a reason.\nIf this output is cut short, print it in halves: draw.mjs menu layouts, draw.mjs menu languages.\n");
    console.log("LAYOUTS\nid | name | principle | suits | wrong for | needs");
    for (const e of menus.layouts) console.log(`${e.id} | ${e.name} | ${e.principle ?? ""} | ${e.suits ?? ""} | ${e.wrong_for ?? ""} | ${e.needs ?? ""}`);
    console.log("\nLANGUAGES\nid | name | look | suits | wrong for");
    for (const e of menus.languages) console.log(`${e.id} | ${e.name} | ${e.look ?? ""} | ${e.suits ?? ""} | ${e.wrong_for ?? ""}`);
  } else if (cmd === "barred") {
    for (const [axis, n] of Object.entries(WINDOW)) if (n) console.log(`${axis} (last ${n}): ${[...new Set(ledger.slice(-n).map((b) => b[axis]).filter(Boolean))].join(", ") || "nothing"}`);
    const left = unusedDisplay(menus, ledger);
    console.log(`\nDisplay faces not yet used, by type class (a class at 0 cannot be dealt; add faces to design/type/library.json when one drops under 3):`);
    console.log(VALUES.type.map((t) => `${t} ${left.filter((f) => (f.type ?? []).includes(t)).length}`).join(", "));
  } else if (cmd === "deal" && appArg) {
    const seed = path.basename(path.resolve(appArg));
    const e = readEligible(appArg, menus);
    // The seed is the folder name, so the only way to get other directions is to change the eligible
    // lists after seeing the deal. That is a reroll, and it is allowed only when the lists were too narrow.
    const before = fs.existsSync(path.join(appArg, "deal.json")) ? JSON.parse(fs.readFileSync(path.join(appArg, "deal.json"), "utf8")) : null;
    const sameLists = before && before.layouts.join() === e.okLayouts.join() && before.languages.join() === e.okLanguages.join();
    if (before && !sameLists && before.slack < 2 && before.directions?.length === 3) fail(`A deal already exists for ${seed} (slack ${before.slack}), made from different eligible lists. Changing eligible.json after seeing the deal is a reroll.\nPut eligible.json back as it was. A direction that cannot work is vetoed in direction.json with its reason (recipe/2-direction.md, step 5), not dealt away.`);
    // the same lists give the same deal, even after later builds (or this one) joined the ledger
    const led = before && sameLists ? ledger.filter((b) => b.app !== seed).slice(0, before.ledger_length) : ledger;
    const { slack, directions } = deal({ seed, layouts: e.okLayouts, languages: e.okLanguages, menus, ledger: led });
    if (!directions.length) fail("No direction clears the ledger. Mark more layouts and languages ok (reject only on truth), then deal again.");
    const out = { seed, ledger_length: led.length, layouts: e.okLayouts, languages: e.okLanguages, slack, directions: directions.map((c) => ({ ...c, fonts: (({ display, text }) => ({ display: display.map((f) => f.family), text: text.map((f) => f.family) }))(fontCandidates(c, menus, led, seed)) })) };
    fs.writeFileSync(path.join(appArg, "deal.json"), JSON.stringify(out, null, 1) + "\n");
    console.log(`# Deal for ${seed}\n\nFact: ${e.fact}\nReflex looks, excluded today: ${e.reflex.join("; ")}\nEligible: ${e.okLayouts.length} layouts, ${e.okLanguages.length} languages. Slack used: ${slack}${slack >= 2 ? " (2 or more means the eligible lists were too narrow: go back, mark more ok, deal again)" : ""}.`);
    directions.forEach((c, i) => printDirection(i, c, menus, fontCandidates(c, menus, led, seed)));
    console.log(`\nNext: recipe/2-direction.md, step 5. Take the directions in this order. Do not rank them. Running this again with the same eligible.json prints the same deal.`);
  } else if (cmd === "verify" && appArg) {
    const problems = [];
    const read = (f) => (fs.existsSync(path.join(appArg, f)) ? JSON.parse(fs.readFileSync(path.join(appArg, f), "utf8")) : null);
    const dealt = read("deal.json"), dir = read("direction.json");
    if (!dealt) fail(`Missing ${appArg}/deal.json. Run: node tools/design/draw.mjs deal ${appArg}`);
    if (!dir) fail(`Missing ${appArg}/direction.json. Write it: recipe/2-direction.md, step 6.`);
    const e = readEligible(appArg, menus);
    const again = deal({ seed: dealt.seed, layouts: e.okLayouts, languages: e.okLanguages, menus, ledger: ledger.filter((b) => b.app !== dealt.seed).slice(0, dealt.ledger_length) });
    const key = (c) => AXES.map((a) => c[a]).join("|");
    if (again.directions.map(key).join("\n") !== dealt.directions.map(key).join("\n")) problems.push("deal.json does not match a fresh deal from eligible.json and the ledger. Run the deal again and rebuild the contract from it.");
    const idx = dealt.directions.findIndex((c) => AXES.filter((a) => !["layout_group", "language_kind"].includes(a)).every((a) => c[a] === dir.axes?.[a]));
    if (idx < 0) problems.push("direction.json axes are not one of the three dealt directions. Copy the axes of the direction you took, unchanged.");
    else {
      for (let i = 0; i < idx; i++) if (!(dir.vetoed ?? []).some((v) => v.direction === i + 1 && v.reason && VETO.test(v.reason))) problems.push(`Direction ${i + 1} was skipped without a recorded veto. "vetoed" needs { "direction": ${i + 1}, "reason": "..." } where the reason starts with "false claim:", "impossible asset:", "slower than a form:" or, after a sameness block on a built screen, "sameness:".`);
      const cand = dealt.directions[idx].fonts ?? { display: [], text: [] };
      const disp = (dir.fonts ?? []).find((f) => f.role === "display");
      if (!disp) problems.push(`"fonts" needs one entry with "role": "display".`);
      else if (cand.display.length && !cand.display.includes(disp.family)) problems.push(`Display face ${disp.family} is not one of the dealt candidates (${cand.display.join(", ")}).`);
      const txt = (dir.fonts ?? []).find((f) => f.role === "text");
      const dispLib = disp && menus.library.families.find((x) => x.family === disp.family);
      if (!txt) problems.push(`"fonts" needs one entry with "role": "text". It may name the display family.`);
      else if (txt.family !== disp?.family && cand.text.length && !cand.text.includes(txt.family)) problems.push(`Text face ${txt.family} is not one of the dealt candidates (${cand.text.join(", ")}) and is not the display family.`);
      else if (txt.family === disp?.family && dispLib && !(dispLib.roles ?? []).includes("text")) problems.push(`${disp.family} is a display face only (design/type/library.json lists no "text" role for it). Take a dealt text candidate: ${cand.text.join(", ")}.`);
      for (const f of dir.fonts ?? []) { const lib = menus.library.families.find((x) => x.family === f.family); if (!lib) problems.push(`Font ${f.family} is not in design/type/library.json.`); else if (!(menus.library.policy?.classes_enabled ?? [1]).includes(lib.class)) problems.push(`Font ${f.family} is license class ${lib.class}, which is not enabled.`); }
    }
    const words = (s) => String(s ?? "").trim().split(/\s+/).filter(Boolean).length;
    if (words(dir.fact) < 6) problems.push(`"fact" is missing.`);
    if (!dir.reference?.name || !/^https?:\/\//.test(dir.reference?.url ?? "") || words(dir.reference?.take) < 4) problems.push(`"reference" needs a name (a specific real thing, not an adjective), a url and what the design takes from it.`);
    if (!["one", "two"].includes(dir.schemes)) problems.push(`"schemes" must be "one" or "two".`);
    if (!Array.isArray(dir.palette) || dir.palette.length < 3 || dir.palette.length > 6 || dir.palette.some((p) => !p.name || !p.value || !p.job)) problems.push(`"palette" needs 3 to 6 colors, each with name, value and job.`);
    if (!dir.palette?.some((p) => p.name === "ground")) problems.push(`"palette" needs a color named "ground".`);
    else if (dir.axes?.ground && !["split", "scene"].includes(dir.axes.ground)) {
      // the same measurement the built page gets later (tools/quality/sameness.mjs), made now
      const g = dir.palette.find((p) => p.name === "ground"), c = parseColor(g.value);
      if (!c) problems.push(`"palette" ground "${g.value}" is not a color this script reads. Write it as #rrggbb, rgb() or oklch(L C h).`);
      else {
        const band = groundBand(c);
        if (band !== dir.axes.ground) problems.push(`The ground color ${g.value} measures as ${band}, and the dealt ground is ${dir.axes.ground}. design/README.md, "Ground bands", has each band as numbers.`);
      }
    }
    // the dealt hue: on the ground when the ground shows one, else on one other color of the palette
    const sector = /^(\d+)-(\d+)$/.exec(dir.axes?.hue ?? "");
    if (sector && dir.palette?.length) {
      const mid = (Number(sector[1]) + Number(sector[2])) / 2, near = (c) => c && c.h != null && Math.min(Math.abs(c.h - mid), 360 - Math.abs(c.h - mid)) <= 30;
      const g = parseColor(dir.palette.find((p) => p.name === "ground")?.value ?? "");
      const own = g && g.C >= 0.015 && !["white", "split", "scene"].includes(dir.axes.ground);
      if (own && !near(g)) problems.push(`The ground color has hue ${Math.round(g.h)}, and the dealt hue is ${dir.axes.hue} (15 degrees either side is fine).`);
      if (!own && !dir.palette.some((p) => { const c = p.name !== "ground" && parseColor(p.value); return c && c.C >= 0.08 && near(c); })) problems.push(`The dealt hue is ${dir.axes.hue}. This ground shows no hue of its own, so the color that marks the main action must sit in that range (chroma 0.08 or more): no palette color does.`);
    }
    if (!Array.isArray(dir.sizes) || dir.sizes.length < 2 || dir.sizes.length > 5) problems.push(`"sizes" needs 2 to 5 font sizes in px at 390 wide.`);
    else if (Math.max(...dir.sizes) / Math.min(...dir.sizes.filter((s) => s >= 14)) < 3) problems.push(`"sizes": the largest is under 3 times the text size. A timid scale reads as a template.`);
    if (!Array.isArray(dir.radius) || dir.radius.length > 2) problems.push(`"radius" lists at most 2 corner radii in px.`);
    if (words(dir.motion) < 5) problems.push(`"motion" needs one sentence.`);
    if (!Array.isArray(dir.bans) || dir.bans.length > 5) problems.push(`"bans" holds at most 5 entries. More than five makes the build worse.`);
    if (!Array.isArray(dir.voice) || dir.voice.length !== 5 || dir.voice.some((v) => words(v) > 12)) problems.push(`"voice" needs exactly 5 sample lines of 12 words or fewer.`);
    // The interface copies these lines, and stage 5 lints it: a voice line that breaks a copy rule
    // was approved here and had to be broken there ("No shifts yet", 22 Dec 2026).
    for (const v of Array.isArray(dir.voice) ? dir.voice : []) for (const t of lineTells(v)) problems.push(`"voice": "${v}" breaks copy rule ${t.id} (${t.what}). Rewrite the line: design/tells.md has the rule.`);
    if (words(dir.first_screen) < 25) problems.push(`"first_screen" must say what sits where at 390 by 844, with positions and sizes (25 words or more).`);
    if (problems.length) fail("direction.json:\n- " + problems.join("\n- "));
    console.log(`direction.json holds: direction ${idx + 1} of 3 (${key(dealt.directions[idx])}).`);
  } else {
    console.error("Usage: draw.mjs menu | deal apps/<dir> | verify apps/<dir> | barred"); process.exit(2);
  }
}
