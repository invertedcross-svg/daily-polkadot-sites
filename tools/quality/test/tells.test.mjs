import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { lint, markdown, readSource, cssRules, strings, color, BAND, groundOf, RULES, GATE } from "../tells.mjs";

const SCRIPT = fileURLToPath(new URL("../tells.mjs", import.meta.url));

// ---- fixture builders: one phone screen in the probe.mjs format ----
const block = (o) => ({ tag: "p", cls: [], h: 0, act: null, land: "main", x: 16, w: 300, hgt: 22, cw: 358, lines: 1, ff: "Karla", fs: 17, fw: 400, lh: 1.4, ls: 0, ta: "start", c: [20, 20, 20], bg: [255, 255, 255], ...o, n: o.t.length });
const box = (o) => ({ tag: "div", cls: [], x: 16, y: 200, w: 300, h: 100, r: 0, depth: 0, land: "main", ...o });
const btn = (o) => box({ tag: "button", act: "button", w: 200, h: 48, y: 500, fill: [30, 30, 30, 1], ...o });
const ctl = (o) => ({ tag: "button", t: "Add", x: 16, y: 500, w: 200, h: 48, land: "main", cls: [], ...o });
const field = ctl({ tag: "input", t: "", y: 300 });
const H = (t, o = {}) => block({ tag: "h1", h: 1, t, y: 60, fs: 48, hgt: 50, ls: -0.02, ...o });
const screen = ({ page = {}, blocks = [], boxes = [], media = [], controls = [field], sections = [], state = "home", size = "phone", scheme = "light" } = {}) => ({
  state, size, scheme, blocks, boxes, media, controls, sections,
  page: { title: "x", vw: 390, vh: 844, scrollH: 844, ground: [255, 255, 255], fonts: ["Karla|400|normal", "Lora|400|normal", "Archivo Black|400|normal", "Inter|400|normal"], anim: 0, ...page },
});
const source = ({ css = "", code = "", html = "" } = {}) => ({ html, dist: [], present: !!(css || code || html), css: css ? [{ file: "src/style.css", s: css }] : [], code: code ? [{ file: "src/main.ts", s: code }] : [], rules: cssRules(css).map((r) => ({ ...r, file: "src/style.css" })) });
const run = (d, { src, ...o } = {}) => lint({ dumps: [].concat(d), src: source(src), ...o });
const ids = (r) => new Set(r.findings.map((f) => f.id));

// ---- every rule that never fired on the calibration sites must fire on its fixture ----
const CREAM = [244, 239, 228], NIGHT = [13, 9, 7];
const h2 = (t, y = 300) => block({ tag: "h2", h: 2, t, y, fs: 28, hgt: 32 });
const say = (t, o) => screen({ blocks: [block({ t, y: 200, ...o })] });
const act = (t) => screen({ blocks: [block({ t, y: 510, tag: "button", act: "button" })], boxes: [btn({})] });
const many = (n, f) => Array.from({ length: n }, (_, i) => f(i));
const FIRES = {
  S05: screen({ blocks: [H("Report", { ff: "Lora" })], boxes: many(9, (i) => box({ y: 200 + i * 40, sides: "b", bw: 1 })) }),
  S06: say("Vol. 04"), S12: say("// features"), S23: say("\u2500\u2500\u2500\u2500 notes"),
  S17: screen({ page: { ground: [15, 23, 42] }, blocks: [H("Tides")] }),
  S24: screen({ blocks: [H("Pay the band", { runs: [{ t: "band", tag: "mark" }] })] }),
  T01: screen({ blocks: [H("Tides", { ff: "Inter", ls: 0 }), block({ t: "High water at two", y: 200, ff: "Inter" })] }),
  T06: screen({ blocks: [H("Tides", { ff: "Lora", fst: "italic" })] }),
  T08: screen({ blocks: [H("Tides", { clip: true })] }),
  T12: screen({ blocks: many(6, (i) => block({ t: "Row of text", y: 60 + i * 40, fs: 16 + (i % 2) })) }),
  T13: screen({ blocks: [H("Tides", { ls: -0.08 })] }),
  C04: screen({ boxes: [box({ blur: "blur(12px)" })] }),
  C05: screen({ boxes: [btn({ sh: "rgba(99, 102, 241, 0.6) 0px 0px 24px 0px" })] }),
  C11: screen({ boxes: [btn({ img: "gradient" })] }),
  L01: screen({ blocks: [H("Plan the week", { ta: "center" }), block({ t: "All your plans", y: 150, ta: "center" })], boxes: [btn({ x: 95, y: 300 })] }),
  L02: screen({ sections: many(3, (i) => ({ tag: "section", cls: [], y: i * 500, h: 480, sig: "h p fig" })) }),
  L04: screen({ blocks: [h2("Features"), h2("How it works", 600), h2("FAQ", 900)] }),
  L07: screen({ blocks: many(3, (i) => [block({ t: `${i + 1}0`, y: 300, x: 16 + i * 120, w: 40, fs: 32 }), block({ t: "teams joined", y: 340, x: 16 + i * 120, w: 80, fs: 14 })]).flat() }),
  L13: screen({ blocks: [h2("Frequently asked questions")] }),
  L14: screen({ page: { scrollH: 3000 }, blocks: [block({ t: "Start a list", y: 510, x: 20, w: 80, act: "button" }), block({ t: "See more", y: 900, act: "a" }), block({ t: "Start a list", y: 2700, act: "button" })], boxes: [btn({})] }),
  L17: say("Scroll to explore"),
  K04: screen({ blocks: [block({ tag: "h3", h: 3, t: "Fast", y: 262, fs: 20 })], boxes: [box({ w: 48, h: 48, r: 12, fill: [220, 220, 250, 1] })], media: [{ kind: "svg", x: 28, y: 212, w: 24, h: 24 }] }),
  K05: screen({ blocks: [h2("\u{1F680} Fast")] }),
  K06: screen({ blocks: [block({ t: "Now in beta", y: 24, x: 24, w: 80, hgt: 16, fs: 13 }), H("Tides")], boxes: [box({ y: 20, w: 100, h: 26, r: 13, pill: true, fill: [230, 230, 230, 1] })] }),
  K08: screen({ boxes: many(3, (i) => btn({ y: 300 + i * 60, pill: true, r: 24 })) }),
  I01: screen({ boxes: [box({ cls: ["phone-mock"], y: 100, h: 500, w: 260, r: 24, fill: [250, 250, 250, 1] })], blocks: many(8, (i) => block({ t: `Row ${i}`, x: 30, w: 100, y: 120 + i * 40 })) }),
  I05: screen({ blocks: [H("Tides", { y: 200 })], boxes: [box({ x: 0, y: 0, w: 390, h: 500, img: "gradient" })], media: [{ kind: "img", x: 0, y: 0, w: 390, h: 500, src: "sea.jpg" }] }),
  I06: screen({ boxes: many(24, (i) => box({ cls: ["dot"], w: 16, h: 16, x: (i % 8) * 20, y: 200 + (i >> 3) * 20, fill: [9, 90, 9, 1] })) }),
  W02: screen({ blocks: [h2("It isn't a list, it's a promise")] }),
  W04: screen({ blocks: [h2("Plan, track and share")] }),
  W05: say("Pay now \u2014 or later"), W06: say("An effortless way to pay"), W09: screen({ blocks: [h2("A quiet timer")] }),
  W13: say("The result? Three hours back."), W14: act("Get started"), W15: act("See rooms \u2192"), W16: say("No sign-up needed."),
  W19: screen({ blocks: many(4, (i) => block({ t: "Start Your Weekly Plan", y: 300 + i * 60, act: "a" })) }),
  W22: say("When you save, the app takes your weight and multiplies it by thirty to work out a daily target."),
  W25: say("It might typically take an hour"), W28: say("Ana pays the rest. That's it."), W29: say("Made with care in Leith", { land: "footer" }),
  W31: screen({ blocks: [H("Welcome back")] }), W32: say("Whether you're new or an expert, start here"),
  W33: say("It saves your place, ensuring nothing is lost"), X07: say("Hello {{name}}"),
};
const FIRES_SOURCE = {
  S13: { css: ".a{color:#ff5f56}.b{color:#ffbd2e}.c{color:#27c93f}" }, C01: { css: ":root{--v:#6366f1}.hero{background:linear-gradient(90deg,var(--v),#fff)}" },
  C03: { css: ".orb{filter:blur(80px)}" }, C10: { css: ".a{color:#264653}.b{color:#e76f51}" }, K14: { css: ".a{color:red}" },
  M06: { css: "@keyframes marquee{to{left:0}}" }, M07: { css: "@keyframes typing{to{width:0}}" }, M10: { css: ".a{transition:opacity .2s}" },
  I02: { css: ".phone{transform:perspective(900px) rotateY(12deg)}" }, X01: { html: "<!-- Hero --><!-- Features --><!-- Footer -->" }, X02: { html: "<title>Vite + React</title>" },
  X06: { html: '<a href="#">Terms</a>' }, X09: { css: ".hero{min-height:100vh}" },
};
for (const [id, d] of Object.entries(FIRES)) test(`${id} fires on its fixture`, () => assert.ok(ids(run(d)).has(id), [...ids(run(d))].join()));
for (const [id, src] of Object.entries(FIRES_SOURCE)) test(`${id} fires on its source fixture`, () => assert.ok(ids(run(screen(), { src })).has(id)));
test("M01 and M09 fire on motion dumps", () => {
  const a = (o) => ({ on: "li.row", kind: "CSSAnimation", name: "rise", props: ["opacity", "transform"], ms: 300, iterations: 1, ...o });
  const got = ids(run(screen(), { motion: [{ state: "home", animations: [a(), a(), a(), a({ name: "float", iterations: "infinite" })] }] }));
  assert.ok(got.has("M01") && got.has("M09"));
  assert.ok(!ids(run(screen(), { motion: [{ state: "home", animations: [a({ name: "spin", iterations: "infinite" })] }] })).has("M09"));
});
test("M11 fires on an animation too short to see, M12 on a motion state that stays still", () => {
  const dump = (o) => ({ state: "home", animations: [], started: [], still: false, ...o });
  assert.ok(ids(run(screen(), { motion: [dump({ started: [{ on: "svg", kind: "Animation", ms: 0.3 }] })] })).has("M11"));
  assert.ok(!ids(run(screen(), { motion: [dump({ started: [{ on: "svg", kind: "Animation", ms: 100 }, { on: "a", kind: "CSSTransition", ms: 0 }] })] })).has("M11"));
  assert.ok(ids(run(screen(), { motion: [dump({ still: true })] })).has("M12"));
  assert.ok(!ids(run(screen(), { motion: [dump({ still: true })], contract: { axes: { motion: "cut" } } })).has("M12"));
  assert.ok(!ids(run(screen(), { motion: [{ state: "home", animations: [] }] })).has("M12"), "older dumps carry no frames flag");
  assert.ok(ids(run(screen(), { motion: [dump({ jumps: [{ on: 'a "More"', px: 56 }] })] })).has("M13"));
  assert.ok(!ids(run(screen(), { motion: [dump({ jumps: [] })] })).has("M13"));
});
test("lineTells finds the copy rules one line can break", async () => {
  const { lineTells } = await import("../tells.mjs");
  assert.deepEqual(lineTells("No shifts yet. Say in when you start.").map((x) => x.id), ["W17"]);
  assert.deepEqual(lineTells("Got it. In at 6:52, and nobody can change that."), []);
  assert.ok(lineTells("Something went wrong").some((x) => x.id === "W18"));
});
test("L19 fires on a phone screen with a hole in its middle; K19 on the browser's own date field", () => {
  const top = [H("Log a past lunch"), block({ t: "About when?", y: 150 })], low = ctl({ t: "No lunch", y: 700 });
  assert.ok(ids(run(screen({ blocks: top, controls: [ctl({ tag: "input", t: "", y: 180 }), low] }))).has("L19"));
  assert.ok(!ids(run(screen({ blocks: top, controls: [ctl({ tag: "input", t: "", y: 180 }), low], media: [{ kind: "svg", x: 16, y: 250, w: 358, h: 420 }] }))).has("L19"), "a picture fills it");
  assert.ok(!ids(run(screen({ blocks: top, controls: [ctl({ tag: "input", t: "", y: 180 }), low], boxes: [box({ y: 250, h: 420, bw: 3 })] }))).has("L19"), "so does a drawn panel");
  assert.ok(ids(run(screen({ blocks: top, controls: [ctl({ tag: "input", t: "", y: 180 }), low], boxes: [box({ y: 140, h: 620, bw: 3 })] }))).has("L19"), "a frame around the hole does not");
  assert.ok(!ids(run(screen({ blocks: top, controls: [ctl({ tag: "input", t: "", y: 180 })] }))).has("L19"), "space after the last thing is not a hole");
  assert.ok(!ids(run(screen({ size: "desktop", page: { vw: 1280, vh: 800 }, blocks: top, controls: [ctl({ tag: "input", t: "", y: 180 }), low] }))).has("L19"), "never on a desktop");
  assert.ok(ids(run(screen({ controls: [ctl({ tag: "input", type: "date", t: "" })] }))).has("K19"));
  assert.ok(!ids(run(screen({ controls: [ctl({ tag: "input", type: "text", t: "" })] }))).has("K19"));
});

test("K20 fires on a disabled button drawn like an enabled one; K21 on a label squeezed into its button", () => {
  const ink = { c: [20, 20, 20], fill: [255, 255, 255, 1], bs: "solid", td: "none", op: 1 };
  const on = ctl({ t: "Close", y: 600, ...ink }), off = { tag: "button", t: "Make a payroll link", x: 16, y: 520, w: 358, h: 64, ...ink };
  assert.ok(ids(run(screen({ controls: [on] }), {})).has("K20") === false);
  assert.ok(ids(run({ ...screen({ controls: [on] }), off: [off] })).has("K20"));
  assert.ok(!ids(run({ ...screen({ controls: [on] }), off: [{ ...off, c: [150, 150, 150] }] })).has("K20"), "lighter ink is a look of its own");
  assert.ok(!ids(run({ ...screen({ controls: [on] }), off: [{ ...off, bs: "dashed" }] })).has("K20"), "so is a dashed edge");
  assert.ok(!ids(run({ ...screen({ controls: [on] }), off: [{ ...off, op: 0.5 }] })).has("K20"));
  const time = ctl({ t: "12:00 pm", x: 66, y: 600, w: 80.7, h: 48, ...ink });
  assert.ok(ids(run(screen({ controls: [time], blocks: [block({ t: "12:00 pm", act: "button", x: 71.1, y: 612, w: 70.4 })] }))).has("K21"));
  assert.ok(!ids(run(screen({ controls: [{ ...time, w: 120 }], blocks: [block({ t: "12:00 pm", act: "button", x: 90.9, y: 612, w: 70.4 })] }))).has("K21"));
  assert.ok(!ids(run(screen({ controls: [{ ...time, bs: "none" }], blocks: [block({ t: "12:00 pm", act: "button", x: 71.1, y: 612, w: 70.4 })] }))).has("K21"), "a bare text link has no edge to crowd");
  assert.ok(!ids(run(screen({ controls: [{ ...time, land: "dialog" }], blocks: [block({ t: "Pay stub", act: "a", x: 71.1, y: 612, w: 70.4 })] }))).has("K21"), "a link of the page behind a sheet is not the sheet button's label");
});

test("L18 fires on a desktop that is the phone column, not on a composed one or under a sheet", () => {
  const wide = (blocks, o = {}) => screen({ size: "desktop", page: { vw: 1280, vh: 800 }, controls: [], blocks, ...o });
  const col = [block({ t: "Which day?", x: 64, y: 100, w: 500 }), block({ t: "About when?", x: 64, y: 300, w: 560 })];
  assert.ok(ids(run([screen(), wide(col)])).has("L18"));
  assert.ok(!ids(run([screen(), wide([...col, block({ t: "Mon, Dec 14", x: 700, y: 100, w: 500 })])])).has("L18"));
  assert.ok(!ids(run([screen(), wide([...col, block({ t: "Send 10 shifts", x: 64, y: 400, w: 300, land: "dialog" })])])).has("L18"));
  assert.ok(!ids(run(screen({ blocks: col }))).has("L18"), "never on a phone");
});

// ---- retired looks ----
const paper = () => screen({ page: { ground: CREAM }, blocks: [H("Tonight's tab", { ff: "Lora" }), block({ t: "Total", y: 200, ff: "IBM Plex Mono" })], boxes: [box({ cls: ["receipt"], fill: [255, 253, 248, 1], sides: "t", bs: "dashed", bw: 1 })] });
const poster = () => screen({ page: { ground: NIGHT }, blocks: [H("Mark a round", { ff: "Archivo Black", c: [255, 255, 255] })], boxes: [btn({ fill: [50, 100, 240, 1] })], media: [{ kind: "img", x: 0, y: 0, w: 390, h: 500 }] });
test("paper object on cream blocks on its own", () => { const r = run(paper()); assert.ok(r.blocked && r.score.blocking.includes("R1")); });
test("cream with one garnish is not the paper look", () => assert.ok(!ids(run(screen({ page: { ground: CREAM }, blocks: [H("Tab")], boxes: [box({ bs: "dashed", sides: "t", bw: 1 })] }))).has("R1")));
test("the same garnish on a saturated ground is not the paper look", () => { const d = paper(); d.page.ground = [242, 193, 46]; assert.ok(!ids(run(d)).has("R1")); });
test("dark poster blocks, and a deep green ground does not", () => {
  assert.ok(run(poster()).score.blocking.includes("R2"));
  const d = poster(); d.page.ground = [13, 74, 60]; assert.ok(!ids(run(d)).has("R2"));
});
test("a light design's dark scheme is not a dark poster", () => {
  const light = screen({ blocks: [H("Mark a round", { ff: "Archivo Black" })], boxes: [btn({ fill: [50, 100, 240, 1] })] });
  assert.ok(!ids(run([light, { ...poster(), scheme: "dark" }])).has("R2"));
});
test("a contract or an excuse never clears a retired look", () => {
  const r = run(paper(), { contract: { axes: { type: "serif" }, fonts: [{ family: "Lora" }] }, quality: { lint: { allow: [{ rule: "R1", match: "ground", why: "we like it" }] } } });
  assert.ok(r.score.blocking.includes("R1"));
});

// ---- what must stay silent ----
test("a plain working tool passes with nothing found", () => {
  const r = run(screen({ page: { ground: [242, 193, 46] }, blocks: [H("Kitchen rota", { fs: 72 }), block({ t: "People", y: 160, tag: "label" }), block({ t: "Ada", y: 260 }), block({ t: "Swap two days", y: 512, act: "button", tag: "button" })], boxes: [btn({ r: 4, fill: [11, 61, 145, 1] })] }), { src: { css: ".b:focus-visible{outline:1px solid}.b:active{color:red}" } });
  assert.deepEqual([...ids(r)], []); assert.equal(r.blocked, false);
});
const quiet = { W01: ["Cookies on GOV.UK", "Les Quizerables won $30.80"], W02: ["If you don't sign, it pays out on Friday"], W17: ["Nothing here touches your account"], W24: ["Ask for changes (1 of 2)"], W06: ["Unlock the files"], S12: ["The tide rises twice a day.[17]"] };
for (const [id, list] of Object.entries(quiet)) test(`${id} ignores ordinary text`, () => { for (const t of list) assert.ok(!ids(run(screen({ blocks: [h2(t)] }))).has(id), t); });
test("data-content and screen-reader text are skipped", () => {
  assert.ok(!ids(run(say("Effortless \u2014 truly", { data: true }))).has("W06"));
  assert.ok(!ids(run(say("Effortless \u2014 truly", { cls: ["sr-only"] }))).has("W05"));
});
test("the hash-routed home link is not a dead link", () => assert.ok(!ids(run(screen(), { src: { html: '<a href="#">Home</a>', code: 'addEventListener("hashchange", go)' } })).has("X06")));
test("one entry in a sans-serif stack is not a serif", () => assert.ok(!ids(run(screen({ page: { ground: CREAM, fonts: ["Syne|800|normal"] }, blocks: [H("Write", { ff: "Syne" })] }), { src: { css: ':root{--d:"Syne", system-ui, sans-serif;}' } })).has("S01")));

// ---- scoring, contract, excuses, formats ----
test("tells with one cause count once", () => {
  const r = run(screen({ page: { ground: CREAM }, blocks: [H("Tab", { ff: "Lora" })], boxes: [btn({ fill: [30, 74, 58, 1] })] }));
  assert.ok(ids(r).has("S01") && ids(r).has("S02")); assert.equal(r.screens[0].causes.filter((c) => c === "ground").length, 1);
});
test("the first viewport gate needs distinct causes above the fold", () => {
  const three = (y) => screen({ page: { scrollH: 4000 }, blocks: [block({ t: "Effortless plans", y }), block({ t: "Pay now \u2014 later", y: y + 30 }), block({ t: "No sign-up needed.", y: y + 60 })] });
  assert.equal(run(three(200)).score.fold, GATE.fold); assert.ok(run(three(200)).blocked); assert.ok(!run(three(2000)).blocked);
});
test("the contract waives what it chose", () => {
  const d = screen({ blocks: [H("Tides"), block({ t: "High water", y: 200, ff: "Pixel Mono" })], page: { fonts: ["Karla|400|normal", "Pixel Mono|400|normal"] } });
  assert.ok(ids(run(d)).has("S11"));
  const r = run(d, { contract: { axes: { type: "bitmap" } } }); assert.ok(!ids(r).has("S11")); assert.deepEqual(r.waived, ["S11"]);
});
test("an excuse needs a match and a reason, is reported, and stops at five", () => {
  const allow = (o) => ({ quality: { lint: { allow: [{ rule: "W06", match: "effortless", why: "product name", ...o }] } } });
  const r = run(say("Effortless"), allow()); assert.ok(!ids(r).has("W06")); assert.equal(r.excused.length, 1); assert.match(markdown("x", r, []), /Excused: W06/);
  assert.ok(ids(run(say("Effortless"), allow({ why: "" }))).has("W06"));
  const six = { quality: { lint: { allow: [...many(5, () => ({ rule: "X01", match: "x", why: "y" })), { rule: "W06", match: "effortless", why: "z" }] } } };
  assert.ok(ids(run(say("Effortless"), six)).has("W06")); assert.equal(run(say("Effortless"), six).excusesOverLimit, 1);
});
test("every finding carries a place, a measurement and a replacement", () => { for (const f of run(paper()).findings) assert.ok(f.el && f.measured && f.fix && f.state, f.id); });
test("color bands", () => {
  const is = (b, hex) => BAND[b](color([1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))));
  for (const h of ["#F4F1EA", "#FAF8F5", "#EEF2EA", "#FAFAF9"]) assert.ok(is("paper", h), h);
  for (const h of ["#FFFFFF", "#E5E8ED", "#F5F7FA", "#F2C12E"]) assert.ok(!is("paper", h), h);
  for (const h of ["#0B0B0B", "#111111", "#0D0907"]) assert.ok(is("nearBlack", h), h);
  assert.ok(!is("nearBlack", "#0D4A3C")); assert.ok(is("slate", "#0F172A")); assert.ok(is("violet", "#6366F1"));
});
test("the ground is a full-width wrapper, never a card", () => {
  assert.deepEqual(groundOf(screen({ boxes: [box({ x: 0, y: 0, w: 390, h: 900, fill: [1, 2, 3, 1] })] })).c, [1, 2, 3]);
  assert.deepEqual(groundOf(screen({ boxes: [box({ y: 10, w: 340, h: 900, fill: [1, 2, 3, 1] })] })).c, [255, 255, 255]);
});
test("css and string readers", () => {
  const rules = cssRules("@media (hover:hover){.a:hover{color:red}} .b{margin:0;.c{top:1px}}");
  assert.equal(rules.find((r) => r.sel === ".a:hover").at, "@media (hover:hover)"); assert.ok(rules.some((r) => r.sel === ".c"));
  assert.deepEqual(strings('// not this one here\nimport x from "a b c";\nsay("Pay the band now"); q(".a > .b, .c d"); h(`<p>Hello ${n} dear friend</p>`)').map((s) => s.t), ["Pay the band now", "Hello 0 dear friend"]);
});
test("the design/tells.md catalogue covers every rule", () => {
  const p = path.join(path.dirname(SCRIPT), "../../design/tells.md"); if (!fs.existsSync(p)) return;
  const md = fs.readFileSync(p, "utf8"); assert.deepEqual(Object.keys(RULES).filter((id) => !md.includes(`| ${id} |`)), []); assert.ok(md.split("\n").length <= 221);
});
test("command line: writes both files, exits 0, and 1 with --enforce", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "tells-")), app = path.join(dir, "app"), out = path.join(dir, "out");
  fs.mkdirSync(path.join(app, "src"), { recursive: true }); fs.mkdirSync(path.join(out, "dom"), { recursive: true });
  fs.writeFileSync(path.join(out, "dom", "home-phone-light.json"), JSON.stringify(paper()));
  const a = spawnSync(process.execPath, [SCRIPT, app, out], { encoding: "utf8" }), b = spawnSync(process.execPath, [SCRIPT, app, out, "--enforce"], { encoding: "utf8" });
  assert.equal(a.status, 0, a.stderr); assert.equal(b.status, 1); assert.match(a.stdout, /Skipped: .*no src/);
  assert.equal(JSON.parse(fs.readFileSync(path.join(out, "lint", "tells.json"), "utf8")).blocked, true); assert.ok(fs.readFileSync(path.join(out, "lint", "tells.md"), "utf8").split("\n").length <= 81);
  fs.rmSync(path.join(out, "dom"), { recursive: true }); assert.equal(spawnSync(process.execPath, [SCRIPT, app, out, "--enforce"]).status, 0);
  assert.equal(readSource(app).present, false); fs.rmSync(dir, { recursive: true });
});
