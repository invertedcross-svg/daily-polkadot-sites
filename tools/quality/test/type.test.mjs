import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { BUDGETS, limitsOf, readJson } from "../copy.mjs";
import { RULES, checkDump, checkDirection, charsPerLine, advances, lineCount, ratio, isCaps, isFigure } from "../type.mjs";

const SCRIPT = fileURLToPath(new URL("../type.mjs", import.meta.url));
const L = limitsOf(readJson(BUDGETS), "type");
const FONTS = ["Inter|400|normal", "Inter|700|normal"];
const para = "The host reads the questions and each team writes its answers down before the round is called, then it is marked.";
const block = (t, o = {}) => ({ t, n: t.length, tag: "p", cls: [], h: 0, act: null, land: "main", x: 20, y: 100, w: 300, hgt: 20, cw: 350, lines: 1, ff: "Inter", fs: 17, fw: 400, lh: 1.4, ls: 0, ta: "start", c: [20, 20, 20], bg: [255, 255, 255], ...o });
const long = (o = {}) => block(para, { lines: 3, hgt: 68, w: 340, ...o });
const dump = (blocks, o = {}) => ({ state: "home", size: "phone", scheme: "light", hash: "", page: { vw: 390, vh: 844, scrollH: 900, fonts: FONTS }, blocks, boxes: [], media: [], controls: [], sections: [], ...o });
const rules = (blocks, o) => [...new Set(checkDump(dump(blocks, o), L, "home").map((f) => f.rule))].sort();
const has = (rule, ...blocks) => assert.ok(rules(blocks).includes(rule), `${rule} should fire, got ${rules(blocks)}`);
const hasNot = (rule, ...blocks) => assert.ok(!rules(blocks).includes(rule), `${rule} should not fire`);

test("a well-set screen is clean", () => {
  assert.deepEqual(rules([block("Pens down", { h: 1, fs: 72, fw: 700, lh: 0.95, ls: -0.03, w: 340, hgt: 86 }), long()]), []);
});

test("size", () => {
  has("min-size", block("Small", { fs: 11 }));
  hasNot("min-size", block("Small", { fs: 11, svg: true }));
  has("tap-size", block("Join", { fs: 13, act: "button" }));
  has("body-size", long({ fs: 14 }));
  has("thin-small", block("Faint", { fw: 300 }));
  has("too-many-sizes", ...[12, 14, 16, 20, 28, 72].map((fs) => block("Word", { fs })));
  has("crowded-scale", ...[15, 16, 17].map((fs) => block("Word", { fs })));
  has("timid-scale", long(), block("Title", { h: 1, fs: 40 }));
  hasNot("timid-scale", long(), block("Title", { h: 1, fs: 52, lh: 1 }));
});

test("measure and leading", () => {
  has("measure", long({ lines: 6, hgt: 140, w: 140 }));
  hasNot("measure", long());
  has("body-leading", long({ lh: 1.7 }));
  has("body-leading", long({ lh: null }));
  has("display-leading", block("Two lines of it", { fs: 48, lh: 1.3, lines: 2, hgt: 120 }));
  hasNot("display-leading", block("One line", { fs: 48, lh: 1.3, hgt: 58 }));
  has("heading-leading", block("Two lines of it", { h: 2, fs: 28, lh: 1.5, lines: 2, hgt: 76 }));
  has("tight-leading", block("Two lines of it", { fs: 80, lh: 0.8, lines: 2, hgt: 160 }));
  hasNot("tight-leading", block("TWO LINES OF IT", { fs: 80, lh: 0.8, lines: 2, hgt: 160 }));
});

test("characters per line: from the face's advance when known, else from the count", () => {
  const one = block("a line of twenty-five ch.", { w: 212.5, fs: 17 }); // 25 characters, 0.5em each
  const b = long({ w: 340 });
  assert.equal(Math.round(charsPerLine(b, advances([one]))), 40);
  assert.equal(Math.round(charsPerLine(b, new Map())), Math.round(para.length / 2.5));
});

test("mixed sizes on one line are one line", () => {
  assert.equal(lineCount(block("0 PAS", { fs: 64, lh: 1, lines: 2, hgt: 83 })), 1);
  assert.equal(lineCount(block("x", { fs: 16, lh: 1.5, lines: 3, hgt: 67 })), 3);
});

test("tracking", () => {
  has("body-tracking", long({ ls: 0.03 }));
  has("caps-tracking", block("Tonight only", { tt: "uppercase", fs: 13 }));
  hasNot("caps-tracking", block("Tonight only", { tt: "uppercase", fs: 13, ls: 0.08 }));
  has("display-tracking", block("Tonight", { fs: 60, ls: 0.02 }));
  has("tight-tracking", block("Tonight", { fs: 60, ls: -0.08 }));
  has("small-tracking", block("Tonight", { fs: 13, ls: -0.01 }));
  has("script-tracking", block("Tonight", { ff: "UnifrakturCook", fs: 60, ls: -0.02 }));
  assert.ok(isCaps(block("DUE SOON")) && !isCaps(block("PAS")) && !isCaps(block("ABC123")));
});

test("files behind weights and styles", () => {
  const at = (fonts, o) => [...new Set(checkDump({ ...dump([block("Title", o)]), page: { vw: 390, vh: 844, scrollH: 900, fonts } }, L, "home").map((f) => f.rule))];
  assert.ok(at(["Dela|400|normal"], { ff: "Dela", fw: 700 }).includes("fake-bold"));
  assert.ok(!at(["Dela|100 900|normal"], { ff: "Dela", fw: 700 }).includes("fake-bold"));
  assert.ok(at(["Dela|400|normal"], { ff: "Dela", fst: "italic" }).includes("fake-italic"));
  assert.ok(at(["Dela|400|normal"], { ff: "Dela", fw: 500 }).includes("missing-weight"));
  assert.ok(at(["Dela|400|normal"], { ff: "Work Sans" }).includes("font-not-loaded"));
  assert.ok(!at([], { ff: "system-ui", fw: 700 }).includes("font-not-loaded"));
  assert.ok(at(["Dela|400|normal"], { ff: "Dela", runs: [{ t: "bold", tag: "b", fw: 700 }] }).includes("fake-bold"));
});

test("families and weights", () => {
  has("too-many-families", block("a word", { ff: "Inter" }), block("a word", { ff: "Dela" }), block("a word", { ff: "system-ui" }));
  hasNot("too-many-families", block("a word", { ff: "IBM Plex Sans" }), block("a word", { ff: "IBM Plex Mono" }), block("a word", { ff: "Inter" }));
  has("too-many-weights", ...[400, 500, 600, 700].map((fw) => block("a word", { fw })));
});

test("setting", () => {
  has("caps-body", block("FOR FREELANCERS AND THE PEOPLE WHO HIRE THEM", { ls: 0.08, lines: 2, hgt: 44 }));
  has("centered-long", long({ ta: "center" }));
  has("justified", long({ ta: "justify" }));
  has("heading-wrap", block("Two lines of it", { h: 2, fs: 28, lh: 1.1, lines: 2, hgt: 62 }));
  hasNot("heading-wrap", block("Two lines of it", { h: 2, fs: 28, lh: 1.1, lines: 2, hgt: 62, wrap: "balance" }));
  has("kicker", block("Game link", { tt: "uppercase", fs: 13, ls: 0.08, y: 80, hgt: 16 }), block("Join", { h: 1, fs: 60, y: 104 }));
});

test("punctuation: product text only", () => {
  for (const t of ["Who's in", 'Say "join" now', "the teams' table"]) has("straight-quotes", block(t));
  for (const t of ["Who’s in", "6' tall", '5" screen']) hasNot("straight-quotes", block(t));
  hasNot("straight-quotes", block("Who's in", { data: true }));
  has("double-hyphen", block("Fast -- and free"));
  has("three-dots", block("Loading..."));
  has("number-marks", block("2 x 4 loaves"));
  has("number-marks", block("Allow 5-7 days"));
  hasNot("number-marks", block("Block 2026-12-19"));
  has("long-digits", block("Card 4242424242424242"));
});

test("figures that stack", () => {
  const col = (o) => ["$30.80", "$6.60", "$111.10"].map((t, i) => block(t, { cls: ["amt"], y: 100 + i * 50, w: 40 + i, x: 300 - i, ...o }));
  has("tabular", ...col());
  hasNot("tabular", ...col({ num: "tabular-nums" }));
  hasNot("tabular", ...col().map((b, i) => ({ ...b, y: 100 + i * 250 })));
  has("ragged-figures", ...col({ x: 20, num: "tabular-nums" }));
  assert.ok(isFigure("$1,240.50") && isFigure("12 PAS") && !isFigure("12 teams"));
});

test("contrast, in both schemes, but not over pictures", () => {
  assert.equal(Math.round(ratio([0, 0, 0], [255, 255, 255])), 21);
  const pale = block("Pale", { c: [170, 170, 170] });
  has("contrast", pale);
  assert.deepEqual(rules([pale], { scheme: "dark" }), ["contrast"]);
  hasNot("contrast", { ...pale, onImage: true });
  assert.ok(!rules([pale], { media: [{ kind: "img", x: 0, y: 0, w: 390, h: 400 }] }).includes("contrast"));
});

test("fit: cut text, text past the edge, and strips that scroll", () => {
  has("clipped", block("Munich", { w: 49, cw: 30 }));
  has("overflow", block("Out", { x: 300, w: 120, cw: 120 }));
  hasNot("overflow", block("Out", { x: 300, w: 120, cw: 120 }), block("More", { x: 430, w: 100, cw: 100 }));
});

test("direction.json is a contract", () => {
  const dir = { fonts: [{ family: "Inter" }], sizes: [17, 72] };
  const got = (blocks, fonts = FONTS) => checkDirection({ ...dump(blocks), page: { vw: 390, vh: 844, fonts } }, dir, L).map((f) => f.rule);
  assert.deepEqual(got([block("a"), block("b", { fs: 72.4 })]), []);
  assert.deepEqual(got([block("a", { fs: 19 })]), ["stray-size"]);
  assert.deepEqual(got([block("a")], [...FONTS, "Dela|400|normal"]), ["stray-family"]);
  assert.deepEqual(got([block("a", { ff: "Inter Variable" })], ["Inter Variable|100 900|normal", "Inter fb|400|normal"]), []);
});

test("command line: writes both files and enforces; every rule is in rules.md", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "type-test-")), out = path.join(dir, "out");
  fs.mkdirSync(path.join(out, "dom"), { recursive: true });
  fs.writeFileSync(path.join(dir, "direction.json"), JSON.stringify({ fonts: [{ family: "Inter" }], sizes: [16, 72] }));
  fs.writeFileSync(path.join(out, "dom/home-phone-light.json"), JSON.stringify(dump([long()])));
  assert.equal(spawnSync("node", [SCRIPT, dir, out]).status, 0);
  assert.equal(spawnSync("node", [SCRIPT, dir, out, "--enforce"]).status, 1);
  const j = readJson(path.join(out, "lint/type.json"));
  assert.ok(j.findings.some((f) => f.rule === "stray-size" && f.level === "block"));
  assert.ok(fs.readFileSync(path.join(out, "lint/type.md"), "utf8").split("\n").length <= 80);
  const doc = fs.readFileSync(fileURLToPath(new URL("../../../design/type/rules.md", import.meta.url)), "utf8");
  for (const id of Object.keys(RULES)) assert.ok(doc.includes("`" + id + "`"), `${id} is missing from rules.md`);
  assert.ok(doc.split("\n").length <= 111);
});
