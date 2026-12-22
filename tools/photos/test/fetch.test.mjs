import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, mkdtempSync, mkdirSync, writeFileSync, existsSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";
import { COLLECTIONS, checkEntry, checkHost, collectionItem, creditLine, cutOut, isPath, otsu, render, run, shadowOf, stockUrl } from "../fetch.mjs";

const fixture = (n) => JSON.parse(readFileSync(new URL(`./fixtures/${n}.json`, import.meta.url), "utf8"));
const parse = (n, change = (d) => d) => { const d = fixture(n); change(d); return COLLECTIONS[n].parse(d); };
// Replaces fetch: `routes` maps a piece of the URL to a JSON value or a Buffer. Anything else fails the test.
function stub(t, routes) {
  const seen = [];
  t.mock.method(globalThis, "fetch", async (url) => {
    seen.push(String(url));
    const hit = Object.entries(routes).find(([k]) => String(url).includes(k));
    if (!hit) throw new Error(`unexpected request ${url}`);
    const res = new Response(Buffer.isBuffer(hit[1]) ? hit[1] : JSON.stringify(hit[1]));
    Object.defineProperty(res, "url", { value: String(url) });
    return res;
  });
  return seen;
}
const paper = (w = 1000, h = 800) => sharp({ create: { width: w, height: h, channels: 3, background: "#e8dcc0" } })
  .composite([{ input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect x="${w / 4}" y="${h / 4}" width="${w / 2}" height="${h / 2}" fill="#201810"/></svg>`) }]).jpeg().toBuffer();
const archive = { name: "x", source: "met", id: 436535, alt: "a", use: "b" };
const stock = { name: "x", source: "pexels", id: 1, alt: "a", use: "b", photographer: "p", page: "https://x", licence: "https://y" };

test("each collection's record gives the credit fields", () => {
  const want = {
    met: ["Wheat Field with Cypresses", "Vincent van Gogh", "1889", "Public domain, open access (CC0)"],
    cleveland: ["Teapot", "Nathaniel Hurd (American, 1730–1778)", "c. 1755–60", "CC0"],
    wellcome: ["Six crustaceans, including the Hermit lobster, the Norway lobster and the Long-clawed lobster. Engraving by J. Record.", "Record, James, active 1768-1792", "", "Public Domain Mark"],
    rijksmuseum: ["Still Life with Fish and a Lobster and Oysters on a Table nearby", "Alexander Adriaenssen", "1660", "Public Domain Mark"],
    commons: ["Haeckel Decapoda", "Ernst Haeckel", "1904", "Public domain"],
  };
  for (const [n, [title, maker, date, rights]] of Object.entries(want)) {
    const r = parse(n);
    assert.equal(r.refused, null, n);
    assert.deepEqual([r.title, r.maker, r.date, r.rights], [title, maker, date, rights], n);
    assert.match(r.page, /^https:\/\//, n);
    assert.match(r.id, COLLECTIONS[n].id, n);
    checkHost(r.image ?? r.iiif, COLLECTIONS[n].hosts);
    checkHost(r.thumb, COLLECTIONS[n].hosts);
  }
});

test("a record without a public domain or CC0 statement is refused", () => {
  const bad = [
    ["met", (d) => { d.isPublicDomain = false; }], ["met", (d) => { d.isPublicDomain = "true"; }], ["met", (d) => { delete d.isPublicDomain; }], ["met", (d) => { d.primaryImage = ""; }],
    ["cleveland", (d) => { d.data.share_license_status = "Copyrighted"; }], ["cleveland", (d) => { d.data.copyright = "© Someone"; }],
    ["wellcome", (d) => { d.locations[0].license.id = "cc-by"; }], ["wellcome", (d) => { d.locations[0].accessConditions[0].status.id = "restricted"; }], ["wellcome", (d) => { d.locations = []; }],
    ["rijksmuseum", (d) => { d.edmRights = "http://rightsstatements.org/vocab/InC/1.0/"; }], ["rijksmuseum", (d) => { d.edmRights = "https://example.com/http://creativecommons.org/publicdomain/mark/1.0/"; }], ["rijksmuseum", (d) => { delete d.edmRights; }],
    ...[{ License: "cc-by-sa-4.0", Copyrighted: "True" }, { License: "pd", Copyrighted: "True" }, { License: undefined }, { Restrictions: "trademarked" }].map((m) => ["commons", (d) => {
      const e = d.query.pages[605473].imageinfo[0].extmetadata; for (const [k, v] of Object.entries(m)) e[k] = { value: v };
    }]),
    ["commons", (d) => { d.query.pages[605473].imageinfo[0].width = 800; }],
  ];
  for (const [n, change] of bad) assert.ok(parse(n, change).refused, `${n} ${change}`);
});

test("Commons images come from the rendering host at a width Wikimedia serves", () => {
  assert.equal(parse("commons").image, "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/44/Haeckel_Decapoda.jpg/1920px-Haeckel_Decapoda.jpg");
  const small = parse("commons", (d) => { const i = d.query.pages[605473].imageinfo[0]; i.width = 1000; i.thumburl = i.url; });
  assert.equal(small.image, "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/44/Haeckel_Decapoda.jpg/960px-Haeckel_Decapoda.jpg");
});

test("collectionItem refuses a bad id, a wrong answer and a failed rights test", async (t) => {
  await assert.rejects(collectionItem("met", "1/../2"), /bad id/);
  stub(t, { "objects/436535": { ...fixture("met"), isPublicDomain: false }, "objects/7": fixture("met") });
  await assert.rejects(collectionItem("met", 436535), /refused, isPublicDomain/);
  await assert.rejects(collectionItem("met", 7), /answered with item 436535/);
});

test("image hosts are checked", () => {
  assert.throws(() => checkHost("https://evil.example/a.jpg", COLLECTIONS.met.hosts), /isn't on the list/);
  assert.throws(() => checkHost("http://images.metmuseum.org/a.jpg", COLLECTIONS.met.hosts));
  assert.throws(() => stockUrl("pexels", "1?x=2")); assert.throws(() => stockUrl("constructor", "1"));
  assert.match(stockUrl("pexels", 5530168), /^https:\/\/images\.pexels\.com\/photos\/5530168\//);
});

test("entries are checked before any download", () => {
  checkEntry(archive); checkEntry(stock);
  checkEntry({ ...archive, cutout: "M0 0 L1000 0 L500 1000 Z", shadow: true });
  const bad = [{ name: "../x" }, { alt: "" }, { id: "abc" }, { source: "flickr" }, { source: "__proto__" }, { shadow: true }, { treat: "blur" }, { treat: "duotone" }, { treat: "duotone", colors: ["#fff", "#000000"] }, { widths: [0] }, { level: 300 }, { cutout: 'M0 0"/><image href="file:///etc/passwd"/>' }];
  for (const b of bad) assert.throws(() => checkEntry({ ...archive, ...b }), undefined, JSON.stringify(b));
  assert.throws(() => checkEntry({ ...stock, photographer: "" }), /photographer is required/);
  assert.ok(isPath("m10,10 c1.5-2 3e1,4 5 6z")); assert.ok(!isPath("L0 0")); assert.ok(!isPath("url(#a)"));
});

test("a cut-out is trimmed to the path and transparent outside it", async () => {
  const cut = await cutOut(await paper(), "M250 250 L750 250 L750 750 L250 750 Z M400 400 L600 400 L600 600 L400 600 Z");
  assert.ok(Math.abs(cut.width - 500) <= 2 && Math.abs(cut.height - 400) <= 2, `${cut.width}x${cut.height}`);
  const { data, info } = await sharp(cut.png).raw().toBuffer({ resolveWithObject: true });
  const alpha = (x, y) => data[(y * info.width + x) * 4 + 3];
  assert.equal(info.channels, 4); assert.equal(alpha(50, 50), 255);
  assert.equal(alpha(250, 200), 0, "the inner outline is a hole");
  await assert.rejects(cutOut(await paper(), "M2000 2000 L3000 2000 L3000 3000 Z"), /covers nothing/);
  const s = await shadowOf(cut);
  const m = await sharp(await s.image.png().toBuffer()).metadata();
  assert.ok(m.hasAlpha && m.width > 480); assert.match(s.insetX, /^-\d/);
});

test("threshold leaves one ink and clear paper, duotone maps to the two colors", async () => {
  const two = await render(await paper(), 400, { treat: "threshold", colors: ["#12203a"] });
  const { data } = await sharp(await two.png({ palette: true, colours: 2, dither: 0 }).toBuffer()).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const kinds = new Set(); for (let i = 0; i < data.length; i += 4) kinds.add(data[i + 3] === 0 ? "clear" : data.subarray(i, i + 4).join());
  assert.deepEqual([...kinds].sort(), ["18,32,58,255", "clear"]);
  const duo = await (await render(await paper(), 400, { treat: "duotone", colors: ["#1b1464", "#ffd23f"] })).raw().toBuffer();
  assert.deepEqual([...duo.subarray(0, 3)], [255, 210, 63]);
  const mid = (160 * 400 + 200) * 4; assert.deepEqual([...duo.subarray(mid, mid + 3)], [27, 20, 100]);
  assert.ok(Math.abs(otsu([10, 10, 12, 200, 201, 199]) - 105) < 10);
});

test("the credit line drops empty parts", () => {
  assert.equal(creditLine({ title: "Six fish.", maker: "", date: "[after 1666]", collection: "Wellcome Collection", rights: "CC0" }), "Six fish, after 1666. Wellcome Collection, CC0.");
});

test("a whole run: files, generated JSON and credits", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "photos-")); mkdirSync(join(dir, "src"));
  const seen = stub(t, { "/v1/objects/436535": fixture("met"), "images.metmuseum.org": await paper(1800, 1200), "images.pexels.com": await paper(1800, 1200) });
  t.mock.method(console, "log", () => {});
  writeFileSync(join(dir, "photos.json"), JSON.stringify([
    { ...stock, name: "plain", widths: [320], og: true },
    { ...archive, name: "wheat", widths: [320], title: "a made-up title" },
    { ...archive, name: "ink", cutout: "M250 250 L750 250 L750 750 L250 750 Z", shadow: true, treat: "threshold", widths: [200] },
  ]));
  await run(dir);
  const gen = JSON.parse(readFileSync(join(dir, "src/photos.gen.json"), "utf8")), has = (f) => existsSync(join(dir, "public/photos", f)) && statSync(join(dir, "public/photos", f)).size > 0;
  for (const f of ["plain-320.avif", "plain-320.webp", "plain-full.jpg", "wheat-320.avif", "ink-200.png", "ink-shadow.avif", "ink-shadow.webp"]) assert.ok(has(f), f);
  assert.deepEqual(Object.keys(gen.plain), ["widths", "ratio", "focus", "alt", "placeholder", "colour", "credit"], "stock photos keep the old format");
  assert.equal(gen.wheat.credit.title, "Wheat Field with Cypresses", "the credit comes from the record");
  assert.deepEqual([gen.ink.formats, gen.ink.alpha], [["png"], true]);
  const credits = () => readFileSync(join(dir, "public/photos/CREDITS.md"), "utf8");
  assert.match(credits(), /Vincent van Gogh \| 1889 \| The Metropolitan Museum of Art/);
  assert.ok(seen.every((u) => /^https:\/\/(collectionapi\.metmuseum\.org|images\.metmuseum\.org|images\.pexels\.com)\//.test(u)));
  // A credits file the builder wrote is left alone, with a warning for a missing row.
  writeFileSync(join(dir, "public/photos/CREDITS.md"), "# Mine\nplain wheat\n");
  const warned = t.mock.method(console, "warn", () => {});
  await run(dir);
  assert.equal(credits(), "# Mine\nplain wheat\n");
  assert.ok(warned.mock.calls.some((c) => /no row for ink/.test(c.arguments[0])));
});
