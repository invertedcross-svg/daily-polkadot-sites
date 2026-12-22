import test from "node:test";
import assert from "node:assert/strict";
import { groundBand, parseColor, fingerprint, skeleton, skeletonDistance, silhouetteMatch, shared, RETIRED_GROUNDS } from "../sameness.mjs";

const band = (hex, scene = 0) => groundBand(parseColor(hex), scene);
test("ground bands: white means white, pale papers and off-whites are retired", () => {
  assert.equal(band("#ffffff"), "white");
  assert.equal(band("#fafafa"), "white");
  for (const cream of ["#fffcf5", "#fbfbf7", "#f4eee2", "#eef2ea", "#f8f2eb"]) assert.equal(band(cream), "cream", cream);
  for (const off of ["#f5f7fa", "#e5e8ed", "#f2f2f7"]) assert.equal(band(off), "offwhite", off);
  assert.equal(band("#0d0907"), "nearblack");
  for (const b of ["cream", "offwhite", "nearblack"]) assert.ok(RETIRED_GROUNDS.includes(b));
});
test("ground bands: tinted, saturated, deep and scene grounds are in play", () => {
  assert.equal(band("#dbe9fb"), "coolpale");
  assert.equal(band("#f2c12e"), "saturated");
  assert.equal(band("#0d4a3c"), "deep");
  assert.equal(band("#1c2b4a"), "deep");
  assert.equal(band("#8a9a8c"), "midtone");
  assert.equal(band("#fffcf5", 0.7), "scene");
});
test("parseColor reads hex, rgb() and oklch()", () => {
  assert.ok(Math.abs(parseColor("#fff").L - 1) < 0.001);
  assert.ok(Math.abs(parseColor("rgb(255, 255, 255)").L - 1) < 0.001);
  const c = parseColor("oklch(0.94 0.03 240)");
  assert.deepEqual([c.L, c.C, c.h], [0.94, 0.03, 240]);
  assert.equal(groundBand(c), "coolpale");
});

const text = (t, y, over = {}) => ({ t, n: t.length, tag: "p", h: 0, act: null, land: null, x: 20, y, w: 300, hgt: 22, ff: "Test Sans", fs: 16, c: [20, 20, 20], ...over });
const page = (over = {}) => ({ page: { vw: 390, vh: 844, ground: [255, 255, 255], sil: null }, blocks: [], boxes: [], media: [], controls: [], sections: [], ...over });
test("a hero inside <header> is content; links in the top bar are furniture", () => {
  const d = page({
    blocks: [text("Brand", 14, { land: "header", hgt: 24 }), text("One book runs the whole night.", 77, { land: "header", h: 1, tag: "h1", hgt: 132, fs: 64, ff: "Big Face" })],
    controls: [{ tag: "a", t: "Brand", x: 20, y: 8, w: 120, h: 44, land: "header" }, { tag: "a", t: "See a sample", x: 20, y: 299, w: 240, h: 56, land: "header" }],
  });
  assert.equal(skeleton(d), "h btn");
  const fp = fingerprint(d);
  assert.equal(fp.controls, 1);
  assert.equal(fp.display, "big face");
});
test("a control whose top edge is at 600 px or lower does not count", () => {
  const d = page({ controls: [{ tag: "button", t: "Go", x: 20, y: 640, w: 100, h: 48, land: null }] });
  assert.equal(fingerprint(d).controls, 0);
});
test("overlapping images count once toward image share", () => {
  const rect = { x: 0, y: 200, w: 390, h: 300 };
  const d = page({ media: [{ kind: "svg", ...rect }, { kind: "bg", ...rect }] });
  const share = fingerprint(d).mediaShare;
  assert.ok(share > 0.3 && share < 0.4, String(share));
});
test("sample data is not the display face or the word count", () => {
  const d = page({ blocks: [text("48", 100, { fs: 90, ff: "Data Face", data: true }), text("Tonight's round", 300, { fs: 28, ff: "Own Face" })] });
  const fp = fingerprint(d);
  assert.equal(fp.display, "own face");
  assert.equal(fp.words, 2);
});
test("skeleton distance: same order is 0, unrelated order is near 1", () => {
  assert.equal(skeletonDistance("t h p btn", "t h p btn"), 0);
  assert.ok(skeletonDistance("t h p btn", "scene field data data") >= 0.75);
});

const map = (fn) => Buffer.from(Uint8Array.from({ length: 39 * 84 }, (_, i) => fn(i % 39, Math.floor(i / 39)))).toString("base64");
test("silhouette: a dark copy of a light page matches it; a different layout does not", () => {
  const light = map((x, y) => (y > 10 && y < 30 && x > 4 && x < 30 ? 40 : 240));
  const dark = map((x, y) => (y > 10 && y < 30 && x > 4 && x < 30 ? 230 : 20));
  const other = map((x, y) => (y > 50 && y < 80 && x > 20 ? 40 : 240));
  assert.ok(silhouetteMatch(light, dark) > 0.95);
  assert.ok(silhouetteMatch(light, other) < 0.2);
  assert.equal(silhouetteMatch(light, null), null);
});
test("shared traits: one design system used twice shares most of them", () => {
  const a = { display: "gds transport", body: "gds transport", groundBand: "white", accent: 161, radius: "0", mediaBand: "none", skeleton: "h p btn h btn t btn" };
  const b = { ...a, skeleton: "h p btn h btn t p h btn" };
  const c = { display: "rockwell", body: "inter", groundBand: "saturated", accent: 261, radius: "pill", mediaBand: "half", skeleton: "scene field data" };
  assert.ok(shared(a, b).length >= 5);
  assert.equal(shared(a, c).length, 0);
});
