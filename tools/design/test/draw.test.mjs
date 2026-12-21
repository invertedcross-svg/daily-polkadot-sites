import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { parseMenu, deal, clears, rng, AXES, VALUES, MIN_DIFF, fontCandidates, VETO } from "../draw.mjs";

const groups = VALUES.layout_group, kinds = VALUES.language_kind;
const menus = {
  layouts: Array.from({ length: 36 }, (_, i) => ({ id: `A${String(i + 1).padStart(2, "0")}`, name: `Layout ${i + 1}`, group: groups[i % 7] })),
  languages: Array.from({ length: 30 }, (_, i) => ({ id: `B${String(i + 1).padStart(2, "0")}`, name: `Language ${i + 1}`, kind: kinds[i % 7], mediums: [VALUES.medium[i % 11], VALUES.medium[(i + 3) % 11]], grounds: [VALUES.ground[i % 7], VALUES.ground[(i + 2) % 7]], types: [VALUES.type[i % 15], VALUES.type[(i + 5) % 15]], motions: [VALUES.motion[i % 7], VALUES.motion[(i + 1) % 7]] })),
  mediums: [],
  library: { policy: { classes_enabled: [1] }, families: [
    { family: "Fresh Slab", class: 1, tier: "fresh", type: ["slab"], roles: ["display", "text"] },
    { family: "Used Slab", class: 1, tier: "fresh", type: ["slab"], roles: ["display"], used_by: ["2026-12-01-x:display"] },
    { family: "Default Slab", class: 1, tier: "default", type: ["slab"], roles: ["display"] },
    { family: "Closed Slab", class: 2, enabled: false, tier: "fresh", type: ["slab"], roles: ["display"] },
    ...VALUES.type.filter((t) => t !== "slab").map((t) => ({ family: `Fresh ${t}`, class: 1, tier: "fresh", type: [t], roles: ["display", "text"] })),
  ] },
};
const all = (xs) => xs.map((e) => e.id);

test("parseMenu reads headings and keys", () => {
  const got = parseMenu("# Layouts\n\n## A01 Single live object\n- group: object\n- wrong for: lists\n- study: [X](https://x.example): look\n\n## A02 Scene\n- group: object\n");
  assert.equal(got.length, 2);
  assert.deepEqual(got[0], { id: "A01", name: "Single live object", group: "object", wrong_for: "lists", study: "[X](https://x.example): look" });
});

test("the same seed deals the same three directions", () => {
  const a = deal({ seed: "2026-12-22-test", layouts: all(menus.layouts), languages: all(menus.languages), menus, ledger: [] });
  const b = deal({ seed: "2026-12-22-test", layouts: all(menus.layouts), languages: all(menus.languages), menus, ledger: [] });
  assert.deepEqual(a, b);
  assert.equal(a.directions.length, 3);
  assert.equal(new Set(a.directions.map((d) => d.layout_group)).size, 3, "three different layout groups");
  const c = deal({ seed: "2026-12-23-other", layouts: all(menus.layouts), languages: all(menus.languages), menus, ledger: [] });
  assert.notDeepEqual(a.directions, c.directions);
});

test("a hundred builds in a row never come close to a recent one", () => {
  const ledger = [];
  let slackUsed = 0;
  for (let i = 0; i < 100; i++) {
    const r = rng("pick" + i);
    const { slack, directions } = deal({ seed: "build-" + i, layouts: r.shuffle(all(menus.layouts)).slice(0, 12), languages: r.shuffle(all(menus.languages)).slice(0, 12), menus, ledger });
    assert.ok(directions.length === 3, `build ${i} got a deal`);
    if (slack) slackUsed++;
    const c = directions[0];
    for (const b of ledger.slice(-8)) assert.ok(AXES.filter((a) => c[a] !== b[a]).length >= MIN_DIFF - slack);
    if (ledger.length) assert.notEqual(c.layout, ledger.at(-1).layout);
    ledger.push({ app: "build-" + i, ...c });
  }
  assert.ok(slackUsed < 60, `slack needed on ${slackUsed} of 100 deals`);
});

test("clears refuses a value still inside its window", () => {
  const c = { layout: "A01", layout_group: "object", language: "B01", language_kind: "T", medium: "dom", ground: "white", type: "slab", explain: "E1", motion: "instant", density: "sparse", hue: "0-30" };
  assert.equal(clears(c, []), true);
  assert.equal(clears(c, [{ ...c, layout: "A01", language: "B09", language_kind: "D", medium: "svg", ground: "deep", type: "serif", explain: "E2", motion: "cut", density: "dense", hue: "90-120", layout_group: "board" }]), false);
});

test("font candidates skip used, default and closed faces", () => {
  const { display } = fontCandidates({ type: "slab", layout: "A01", language: "B01" }, menus, [], "seed");
  assert.deepEqual(display.map((f) => f.family), ["Fresh Slab"]);
});

test("a type class with no unused display face is never dealt", () => {
  const ledger = [{ app: "2026-12-01-y", display: "Fresh Slab" }];
  for (let i = 0; i < 40; i++) {
    const { directions } = deal({ seed: "noslab-" + i, layouts: all(menus.layouts), languages: all(menus.languages), menus, ledger });
    assert.equal(directions.length, 3);
    for (const d of directions) assert.notEqual(d.type, "slab");
  }
});

// The command line, on the real menus and ledger, in a folder outside the repository.
const DRAW = fileURLToPath(new URL("../draw.mjs", import.meta.url));
const cli = (...args) => spawnSync(process.execPath, [DRAW, ...args], { encoding: "utf8" });
const ids = (file) => [...fs.readFileSync(fileURLToPath(new URL(`../../../design/${file}`, import.meta.url)), "utf8").matchAll(/^## ([AB]\d\d)\b/gm)].map((m) => m[1]);
function scratch(drop = []) {
  const dir = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "draw-")), "2031-01-01-test-product");
  fs.mkdirSync(dir, { recursive: true });
  const mark = (list) => Object.fromEntries(list.map((id) => [id, drop.includes(id) ? "no: needs photos the product lacks" : "ok"]));
  fs.writeFileSync(path.join(dir, "eligible.json"), JSON.stringify({ fact: "The same hour is worth different things at different tables.", reflex: ["warm bistro photo", "calendar grid"], layouts: mark(ids("layouts.md")), languages: mark(ids("languages.md")) }));
  return dir;
}

test("veto reasons: the three in the recipe, and sameness after a block", () => {
  for (const ok of ["false claim: no such data", "impossible asset: no footage", "slower than a form: three taps", "slower than a plain form: yes", "sameness: 2026-12-18-reserved"]) assert.match(ok, VETO);
  for (const bad of ["I like the third one more", "ugly", "samenessish"]) assert.doesNotMatch(bad, VETO);
});

test("deal: the same lists print the same deal, and changed lists are refused as a reroll", () => {
  const dir = scratch();
  const first = cli("deal", dir);
  assert.equal(first.status, 0, first.stderr);
  const dealt = fs.readFileSync(path.join(dir, "deal.json"), "utf8");
  assert.equal(cli("deal", dir).status, 0);
  assert.equal(fs.readFileSync(path.join(dir, "deal.json"), "utf8"), dealt, "a second run changes nothing");
  // drop the layout and language of direction 1, as someone who disliked it would
  const d1 = JSON.parse(dealt).directions[0], e = JSON.parse(fs.readFileSync(path.join(dir, "eligible.json"), "utf8"));
  e.layouts[d1.layout] = "no: changed my mind"; e.languages[d1.language] = "no: changed my mind";
  fs.writeFileSync(path.join(dir, "eligible.json"), JSON.stringify(e));
  const again = cli("deal", dir);
  assert.equal(again.status, 1);
  assert.match(again.stderr + again.stdout, /reroll/);
  assert.equal(fs.readFileSync(path.join(dir, "deal.json"), "utf8"), dealt, "the deal stands");
});

test("verify measures the ground color against the dealt band", () => {
  const dir = scratch();
  assert.equal(cli("deal", dir).status, 0);
  const d = JSON.parse(fs.readFileSync(path.join(dir, "deal.json"), "utf8")).directions[0];
  const axes = Object.fromEntries(AXES.filter((a) => !["layout_group", "language_kind"].includes(a)).map((a) => [a, d[a]]));
  // a ground that is in no dealt band: mid gray is "midtone", pure white is "white"
  const wrong = d.ground === "white" ? "#808080" : "#ffffff";
  const contract = { seed: path.basename(dir), axes, vetoed: [], fact: "x", reference: { name: "x", url: "https://example.org", take: "x" }, schemes: "one", palette: [{ name: "ground", value: wrong, job: "page ground" }, { name: "ink", value: "#111111", job: "text" }, { name: "signal", value: "#d00000", job: "the one action" }], fonts: [{ family: d.fonts.display[0], role: "display" }, { family: d.fonts.text[0] ?? d.fonts.display[0], role: "text" }], sizes: [16, 64], radius: [0], motion: "x", bans: [], voice: ["a", "b", "c", "d", "e"], first_screen: "x" };
  fs.writeFileSync(path.join(dir, "direction.json"), JSON.stringify(contract));
  const r = cli("verify", dir), out = r.stdout + r.stderr;
  if (["split", "scene"].includes(d.ground)) assert.doesNotMatch(out, /measures as/);
  else { assert.equal(r.status, 1); assert.match(out, new RegExp(`measures as (white|midtone), and the dealt ground is ${d.ground}`)); }
});
