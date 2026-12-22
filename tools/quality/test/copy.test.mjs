import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { BUDGETS, RULES, limitsOf, readJson, wordCount, sentences, readingGrade, checkScreens, screensOf, htmlStrings, jsStrings, interfaceStrings, markdownWords, merge, applyExcuses } from "../copy.mjs";

const SCRIPT = fileURLToPath(new URL("../copy.mjs", import.meta.url));
const budgets = readJson(BUDGETS), L = limitsOf(budgets, "copy");
const words = (n, w = "word") => Array.from({ length: n }, () => w).join(" ");
const block = (t, o = {}) => ({ t, n: t.length, tag: "p", cls: [], h: 0, act: null, land: "main", x: 20, y: 100, w: 300, hgt: 20, cw: 350, lines: 1, ff: "Inter", fs: 16, fw: 400, lh: 1.4, ls: 0, ta: "start", c: [0, 0, 0], bg: [255, 255, 255], ...o });
const dump = (blocks, o = {}) => ({ state: "home", size: "phone", scheme: "light", hash: "", page: { vw: 390, vh: 844, scrollH: 900, fonts: [], ...o.page }, blocks, boxes: [], media: [], controls: [], sections: [], ...o });
const rules = (blocks, o) => checkScreens([dump(blocks, o)], L, "home").findings.map((f) => f.rule);

test("every budget has a number and a reason", () => {
  for (const s of ["copy", "type"]) for (const [k, v] of Object.entries(budgets[s])) assert.ok(typeof v.value === "number" && v.why.length > 5, `${s}.${k}`);
  for (const [id, r] of Object.entries(RULES)) assert.ok(["block", "count", "note"].includes(r.level) && r.fix, id);
});

test("words need a letter; figures are not copy", () => {
  assert.equal(wordCount("Pay $12.50 to 4 people"), 3);
  assert.equal(wordCount("12:30 · 4"), 0);
});

test("sentences split on stops, not on abbreviations or decimals", () => {
  assert.equal(sentences("Add 1.5 kg. Bake at 8 p.m. on Friday. Done!").length, 3);
  assert.equal(sentences("A label").length, 1);
});

test("reading grade rises with harder text and needs three sentences", () => {
  assert.equal(readingGrade(["Add a team now."]), null);
  const easy = readingGrade(["The cat sat on the mat.", "The dog ran to the park.", "We went home for tea."]);
  const hard = readingGrade(["Organizational accountability necessitates comprehensive documentation.", "Participants authenticate cryptographic commitments independently beforehand.", "Subsequent verification establishes irrevocable distribution of accumulated contributions."]);
  assert.ok(easy < 3 && hard > 12, `${easy} ${hard}`);
});

test("first screen counts only the default state above the fold, without data", () => {
  assert.deepEqual(rules([block(words(20)), block(words(20), { y: 900 })]).filter((r) => r === "first-screen-words"), []);
  assert.ok(rules([block(words(31))]).includes("first-screen-words"));
  assert.ok(!rules([block(words(31), { data: true })]).includes("first-screen-words"));
});

test("screen-reader text is left out", () => {
  assert.ok(!rules([block(words(200), { cw: 1 })]).includes("state-words"));
});

test("page height is waived when most lines are data", () => {
  const tall = { page: { vw: 390, vh: 844, scrollH: 3000, fonts: [] } };
  assert.ok(rules([block("Add a team")], tall).includes("page-height"));
  assert.ok(!rules([block("Add a team"), ...["a", "b", "c", "d", "e"].map((t) => block(t, { data: true }))], tall).includes("page-height"));
});

test("headings, labels, sentences and blocks", () => {
  assert.ok(rules([block(words(8), { h: 1 })]).includes("heading-words"));
  assert.ok(!rules([block(words(7), { h: 1 })]).includes("heading-words"));
  assert.ok(rules([block(words(5), { act: "button" })]).includes("label-words"));
  assert.ok(rules([block(words(4), { act: "a" })]).includes("label-long"));
  assert.ok(rules([block(words(19) + ".")]).includes("sentence-words"));
  assert.ok(rules([block("One is here. Two is here. Three is here.")]).includes("block-sentences"));
  const long = (n, o) => Array.from({ length: n }, (_, i) => block(`Some text ${"abcdefgh"[i]} here`, { lines: 2, hgt: 44, ...o }));
  assert.ok(rules(long(5)).includes("long-blocks"));
  assert.ok(!rules(long(4)).includes("long-blocks"));
  assert.ok(!rules(long(5, { h: 2 })).includes("long-blocks"));
});

test("a card that is one link has one label", () => {
  const card = { tag: "a", cls: [], x: 10, y: 90, w: 360, h: 100, act: "a" };
  const got = rules([block("Tuesday quiz", { act: "a", fs: 20, fw: 700 }), block(words(9), { act: "a", y: 130 })], { boxes: [card] });
  assert.ok(!got.includes("label-words"));
});

test("a dialog is its own screen, and the page under it is judged where it is bare", () => {
  const page = [block("Tuesday quiz"), block("Add a team")];
  const bare = dump(page), open = dump([...page, block("Join and pay", { land: "dialog" })], { state: "sheet", hash: "#s" });
  assert.deepEqual(screensOf(open, [bare, open]).map((s) => s.name), ["sheet (dialog)"]);
  assert.deepEqual(screensOf(open, [open]).map((s) => s.name), ["sheet", "sheet (dialog)"]);
});

test("copy hidden as data is flagged; rows of data are not", () => {
  assert.ok(rules([block("Add a team"), block(words(40), { data: true })]).includes("data-share"));
  assert.ok(!rules([block("Add a team"), ...Array.from({ length: 6 }, () => block(words(8), { data: true }))]).includes("data-share"));
});

test("boilerplate counts screens, not moments of one screen", () => {
  const line = "This runs on a test network today.";
  const other = (n) => dump([block(line), ...["a", "b", "c"].map((x) => block(`${n}${x} thing`))], { state: n, hash: "#" + n });
  const same = (n) => dump([block(line), block("Same page"), block("Same words")], { state: n, hash: "#" + n });
  const count = (d) => checkScreens(d, L, "x").findings.filter((f) => f.rule === "boilerplate").length;
  assert.equal(count(["p", "q", "r"].map(other)), 1);
  assert.equal(count(["p", "q", "r"].map(same)), 0);
});

test("html strings: visible text and placeholders only", () => {
  const got = htmlStrings(`<!doctype html><title>Nope</title><style>a{}</style><p class="sr-only">Hidden</p><li data-content>Ada</li><h1>Who&rsquo;s in</h1><img alt="A dog"><input placeholder="Your name"><button aria-label="Close it">x</button>`).map((s) => s.text);
  assert.deepEqual(got, ["Who’s in", "Your name", "x"]);
});

test("js strings: templates, nesting, regexes and comments", () => {
  const got = jsStrings("// 'no'\nconst r = /['\"]/g; const a = `Hi ${n ? \"one team\" : 'many teams'} there`; /* \"no\" */ x('it\\'s');").map((s) => s.text);
  assert.deepEqual(got, ["one team", "many teams", "Hi {} there", "it's"]);
});

const app = (files) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "copy-test-"));
  for (const [f, t] of Object.entries(files)) { fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); fs.writeFileSync(path.join(dir, f), t); }
  return dir;
};

test("interface strings keep copy and drop code, seeds and tests", () => {
  const dir = app({
    "src/main.ts": `import { h } from "../ui dir/dom.ts";
      type Mode = "big word" | "small word";
      const el = h("button.btn.primary", { class: "btn wide", "aria-label": "Not seen here", onclick: go }, "Add a team");
      if (state === "not this one") el.classList.add("is on");
      el.innerHTML = \`<p class="note">Closes at \${time}. <b>Bring cash</b></p>\`;
      toast(ok ? "Saved for later" : "Could not save");
      document.querySelector("main .thing p");`,
    "src/demo.ts": `export const rows = ["The Wheatsheaf pub quiz"];`,
    "src/demo/rows.ts": `export const x = "Another sample row";`,
    "src/main.test.ts": `test("does a thing well", () => {});`,
    "src/worker/bot.ts": `reply("Say join to play");`,
  });
  const got = interfaceStrings(dir);
  assert.deepEqual(got.filter((s) => s.area === "ui").map((s) => s.text).sort(), ["Add a team", "Bring cash", "Closes at {…}.", "Could not save", "Saved for later"]);
  assert.deepEqual(got.filter((s) => s.area === "chat").map((s) => s.text), ["Say join to play"]);
});

test("markdown words leave out code, images and link targets", () => {
  assert.equal(markdownWords("# Pens down\n\n![a shot](x.png)\n\nRun [the app](https://x.y).\n\n```sh\nnpm i this that\n```\n"), 5);
});

test("the same string in two states is one finding", () => {
  const f = (state) => ({ rule: "heading-words", selector: "h1", text: "A", where: state, state, over: 1 });
  assert.deepEqual(merge([f("a"), f("b")])[0].states, ["a", "b"]);
});

test("excuses need a reason and stop at five", () => {
  const f = (t) => ({ rule: "label-words", where: "home", text: t });
  const allow = Array.from({ length: 7 }, (_, i) => ({ rule: "label-words", match: `t${i}`, why: "x" }));
  const list = Array.from({ length: 7 }, (_, i) => f(`t${i}`));
  const r = applyExcuses(list, { lint: { allow } }, RULES);
  assert.equal(list.filter((x) => x.excused).length, 5);
  assert.match(r.notes[0], /limit is 5/);
  const none = [f("a")]; applyExcuses(none, { lint: { allow: [{ rule: "label-words", match: "a" }] } }, RULES);
  assert.ok(!none[0].excused);
});

test("command line: writes both files, exits 1 only with --enforce", () => {
  const dir = app({ "index.html": "<h1>Pens down</h1>", "README.md": words(400) }), out = path.join(dir, "out");
  fs.mkdirSync(path.join(out, "dom"), { recursive: true });
  fs.writeFileSync(path.join(out, "dom/home-phone-light.json"), JSON.stringify(dump([block("Add a team")])));
  const md = execFileSync("node", [SCRIPT, dir, out], { encoding: "utf8" });
  assert.match(md, /readme-words/);
  assert.ok(md.split("\n").length <= 80);
  assert.equal(readJson(path.join(out, "lint/copy.json")).blocked, true);
  assert.equal(fs.readFileSync(path.join(out, "lint/copy.md"), "utf8"), md);
  assert.equal(spawnSync("node", [SCRIPT, dir, out, "--enforce"]).status, 1);
  fs.writeFileSync(path.join(dir, "README.md"), "Short.");
  assert.equal(spawnSync("node", [SCRIPT, dir, out, "--enforce"]).status, 0);
});

test("missing inputs are skipped and named", () => {
  const dir = app({}), md = execFileSync("node", [SCRIPT, dir, path.join(dir, "out")], { encoding: "utf8" });
  assert.match(md, /Skipped: per-screen budgets/);
});
