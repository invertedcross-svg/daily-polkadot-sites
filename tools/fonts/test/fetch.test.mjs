import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { brotliCompressSync, deflateRawSync } from "node:zlib";
import { cssFor, download, metricsOf, readKit, run, unzip, validate } from "../fetch.mjs";

// ---------- hand-made fixtures ----------

const u16 = (...n) => { const b = Buffer.alloc(n.length * 2); n.forEach((v, i) => b.writeUInt16BE(v & 0xffff, i * 2)); return b; };
const u32 = (...n) => { const b = Buffer.alloc(n.length * 4); n.forEach((v, i) => b.writeUInt32BE(v, i * 4)); return b; };

// A 1000-unit font in which space and a to z are all 500 wide. Glyph 1 is space, 2 to 27 are letters.
function fontTables() {
  const head = Buffer.alloc(54); head.writeUInt16BE(1000, 18);
  const hhea = Buffer.alloc(36); hhea.writeInt16BE(900, 4); hhea.writeInt16BE(-250, 6); hhea.writeInt16BE(50, 8); hhea.writeUInt16BE(1, 34);
  const body = Buffer.concat([u16(6, 0, 0, 0), u16(32, 122, 0xffff), u16(0), u16(32, 97, 0xffff), u16(1 - 32, 2 - 97, 1), u16(0, 0, 0)]);
  const cmap = Buffer.concat([u16(0, 1, 3, 1), u32(12), u16(4, body.length + 6, 0), body]);
  return { cmap, head, hhea, hmtx: Buffer.concat([u16(500, 0), Buffer.alloc(54)]) };
}
function ttf() {
  const t = Object.entries(fontTables()); let at = 12 + t.length * 16; const dir = [];
  for (const [tag, d] of t) { dir.push(Buffer.from(tag), u32(0, at, d.length)); at += d.length; }
  return Buffer.concat([u32(0x00010000), u16(t.length, 0, 0, 0), ...dir, ...t.map(([, d]) => d)]);
}
function woff2({ transformHmtx = false } = {}) {
  const t = fontTables(), known = { cmap: 0, head: 1, hhea: 2, hmtx: 3 }, dir = [], data = [];
  const base128 = (n) => Buffer.from(n > 127 ? [(n >> 7) | 128, n & 127] : [n]);
  for (const [tag, d] of Object.entries(t)) {
    const moved = tag === "hmtx" && transformHmtx, stored = moved ? Buffer.concat([Buffer.from([3]), u16(500)]) : d;
    dir.push(Buffer.from([known[tag] | (moved ? 1 << 6 : 0)]), base128(d.length), ...(moved ? [base128(stored.length)] : []));
    data.push(stored);
  }
  const packed = brotliCompressSync(Buffer.concat(data)), header = Buffer.alloc(48);
  header.write("wOF2", 0, "latin1"); header.writeUInt16BE(4, 12); header.writeUInt32BE(packed.length, 20);
  return Buffer.concat([header, ...dir, packed]);
}
function zip(files) {
  const parts = [], dir = []; let at = 0;
  for (const [name, content, method = 8] of files) {
    const raw = Buffer.from(content), body = method ? deflateRawSync(raw) : raw, n = Buffer.from(name);
    const local = Buffer.alloc(30); local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(method, 8); local.writeUInt16LE(n.length, 26);
    const entry = Buffer.alloc(46); entry.writeUInt32LE(0x02014b50, 0); entry.writeUInt16LE(method, 10); entry.writeUInt32LE(body.length, 20); entry.writeUInt32LE(raw.length, 24); entry.writeUInt16LE(n.length, 28); entry.writeUInt32LE(at, 42);
    parts.push(local, n, body); dir.push(entry, n); at += 30 + n.length + body.length;
  }
  const d = Buffer.concat(dir), end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10); end.writeUInt32LE(d.length, 12); end.writeUInt32LE(at, 16);
  return Buffer.concat([...parts, d, end]);
}
const kit = () => zip([
  ["Kit/Demo/Fonts/WEB/css/demo.css", `@font-face { font-family: 'Demo-Regular'; src: url('../fonts/Demo-Regular.woff2') format('woff2'); font-weight: 400; font-style: normal; }`],
  ["Kit/Demo/Fonts/WEB/fonts/Demo-Regular.woff2", woff2(), 0],
  ["Kit/Demo/License/FFL.txt", "license text"],
]);

const sha = (b) => createHash("sha256").update(b).digest("hex");
const URL_FONT = "https://fonts.example/demo.ttf";
const family = (name, more) => ({ family: name, class: 1, type: ["serif"], styles: "400", axes: [], tier: "fresh", used_by: [], get: { npm: `@fontsource/${name.toLowerCase()}`, version: "1.0.0" }, ...more });
const library = (classes = [1], enabled = false) => ({ policy: { classes_enabled: classes }, families: [
  family("Fresh"), family("Worn", { used_by: ["old-app:display"] }), family("Common", { tier: "default" }),
  family("Stack", { get: { system: "system-ui" }, used_by: ["old-app:text"] }),
  family("Linked", { axes: ["wght 400-800"], get: { url: URL_FONT, sha256: sha(ttf()), format: "ttf" } }),
  family("Shared", { class: 2, enabled, get: { fontshare: "shared" } }),
] });
function app(fonts, dependencies = {}) {
  const dir = mkdtempSync(join(tmpdir(), "fonts-"));
  if (fonts) writeFileSync(join(dir, "direction.json"), JSON.stringify({ fonts }));
  writeFileSync(join(dir, "package.json"), JSON.stringify({ dependencies }));
  return dir;
}
const noNetwork = () => { throw new Error("the network was used"); };
const serve = (routes) => async (href) => routes[href]?.() ?? new Response("", { status: 404 });
async function call(args, options) { const lines = []; const code = await run(args, { log: (l) => lines.push(l), fetchImpl: noNetwork, ...options }); return { code, out: lines.join("\n") }; }

// ---------- the contract ----------

test("a fresh display face passes, and default faces pass as text", () => {
  assert.deepEqual(validate([{ family: "Fresh", role: "display" }, { family: "Common", role: "text" }], library(), "new-app"), { refuse: [], rules: [] });
});

test("unknown families and disabled classes are refused", () => {
  const { refuse } = validate([{ family: "Nope", role: "text" }, { family: "Shared", role: "text" }], library(), "new-app");
  assert.match(refuse[0], /not in design/); assert.match(refuse[1], /class 2 is not enabled/);
});

test("default-tier, reused and mislabeled faces break the rules", () => {
  const { rules } = validate([{ family: "Common", role: "display" }, { family: "Worn", role: "display" }, { family: "Fresh", role: "text", class: 2 }], library(), "new-app");
  assert.equal(rules.length, 3);
});

test("an app's own used_by entry does not block it, and system stacks never wear out", () => {
  assert.deepEqual(validate([{ family: "Worn", role: "display" }, { family: "Stack", role: "display" }], library(), "old-app").rules, []);
  assert.deepEqual(validate([{ family: "Stack", role: "display" }], library(), "new-app").rules, []);
});

test("--check uses no network and fails on a broken rule", async () => {
  assert.equal((await call(["--check", app([{ family: "Linked", role: "display" }])], { library: library() })).code, 0);
  assert.equal((await call(["--check", app([{ family: "Worn", role: "display" }])], { library: library() })).code, 1);
});

test("an app with no direction.json is left alone", async () => {
  assert.equal((await call([app()], { library: library() })).code, 0);
});

// ---------- downloading ----------

test("redirects stay on the allowed host, over https", async () => {
  const to = (location) => () => new Response("", { status: 302, headers: { location } });
  const routes = serve({ "https://a.example/1": to("/2"), "https://a.example/2": () => new Response("ok"), "https://a.example/3": to("https://b.example/x"), "https://a.example/4": to("http://a.example/2") });
  assert.equal((await download("https://a.example/1", "a.example", routes)).toString(), "ok");
  await assert.rejects(download("https://a.example/3", "a.example", routes), /refused https:\/\/b\.example/);
  await assert.rejects(download("https://a.example/4", "a.example", routes), /refused http:/);
});

test("a url font is written with its weight range and fallbacks, then read from cache", async () => {
  const dir = app([{ family: "Linked", role: "display" }, { family: "Linked", role: "text" }]);
  const first = await call([dir], { library: library(), fetchImpl: serve({ [URL_FONT]: () => new Response(ttf()) }) });
  assert.equal(first.code, 0); assert.equal(first.out.split("\n").length, 1);
  const css = readFileSync(join(dir, "src/fonts.gen.css"), "utf8");
  assert.match(css, /src: url\("\/fonts\/linked\.ttf"\) format\("truetype"\); font-weight: 400 800;/);
  assert.match(css, /font-display: swap/); assert.match(css, /local\("Georgia"\); size-adjust: 112\.1%/);
  assert.match((await call([dir], { library: library() })).out, /from cache/);
});

test("a file with the wrong sha256 is not written", async () => {
  const dir = app([{ family: "Linked", role: "display" }]);
  const { code, out } = await call([dir], { library: library(), fetchImpl: serve({ [URL_FONT]: () => new Response("tampered") }) });
  assert.equal(code, 1); assert.match(out, /the library expects/);
  assert.ok(!existsSync(join(dir, "public/fonts/linked.ttf"))); assert.ok(!existsSync(join(dir, "src/fonts.gen.css")));
});

test("npm fonts need only the dependency", async () => {
  assert.equal((await call([app([{ family: "Fresh", role: "text" }], { "@fontsource/fresh": "1.0.0" })], { library: library() })).code, 0);
  const missing = await call([app([{ family: "Fresh", role: "text" }])], { library: library() });
  assert.equal(missing.code, 1); assert.match(missing.out, /npm install --package-lock-only -E @fontsource\/fresh@1\.0\.0/);
});

test("a Fontshare kit is written byte for byte with its license, once class 2 is enabled", async () => {
  const at = "https://api.fontshare.com/v2/fonts/download/kit?f[]=shared%40400", dir = app([{ family: "Shared", role: "display" }]);
  const fetchImpl = serve({ [new URL(at).href]: () => new Response(kit()) });
  assert.equal((await call([dir], { library: library(), fetchImpl })).code, 1);
  assert.equal((await call([dir], { library: library([1, 2], true), fetchImpl })).code, 0);
  assert.deepEqual(readFileSync(join(dir, "public/fonts/Demo-Regular.woff2")), woff2());
  assert.equal(readFileSync(join(dir, "public/fonts/shared-LICENSE.txt"), "utf8"), "license text");
});

test("a kit without a license or without fonts is rejected", () => {
  assert.throws(() => readKit(zip([["Kit/License/FFL.txt", "x"]])), /no WOFF2/);
  assert.throws(() => unzip(Buffer.from("not a zip, only some text here")), /not a zip/);
});

// ---------- metrics ----------

test("metrics match across TTF, WOFF2 and WOFF2 with packed widths", () => {
  for (const font of [ttf(), woff2(), woff2({ transformHmtx: true })]) {
    const m = metricsOf(font);
    assert.deepEqual([m.width, m.ascent, m.descent, m.gap].map((n) => +n.toFixed(4)), [0.5, 0.9, 0.25, 0.05]);
  }
});

test("an unreadable font still gets a face, without overrides", () => {
  const { css, measured } = cssFor(family("Odd"), [{ name: "odd.woff2", data: Buffer.from("junk"), weight: "400", style: "normal", format: "woff2" }]);
  assert.equal(measured, false); assert.match(css, /font-family: "Odd"/); assert.doesNotMatch(css, /size-adjust/);
});
