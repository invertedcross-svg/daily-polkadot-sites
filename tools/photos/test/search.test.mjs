import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, mkdtempSync, existsSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";
import { contactSheet, gridSheet, parseBox, parseQuery, search, slugOf } from "../search.mjs";

const met = JSON.parse(readFileSync(new URL("./fixtures/met.json", import.meta.url), "utf8"));
const pic = () => sharp({ create: { width: 1200, height: 900, channels: 3, background: "#884422" } }).jpeg().toBuffer();

test("queries split into words and filters", () => {
  assert.deepEqual(parseQuery('lobster medium:Prints genre:"Wood engravings"'), { words: "lobster", filters: { medium: "Prints", genre: "Wood engravings" } });
  assert.deepEqual(parseQuery("id:5530168 box:200,300,600,700"), { words: "", filters: { id: "5530168", box: "200,300,600,700" } });
  assert.equal(slugOf('Lobster medium:"Prints"/../x'), "lobster-medium-prints-x");
  assert.deepEqual(parseBox("200,300,600,700"), [200, 300, 600, 700]);
  for (const b of ["1,2,3", "0,0,5,5", "0,0,2000,900", "a,b,c,d"]) assert.throws(() => parseBox(b));
});

test("a search writes only the items that pass, with a sheet under 400 kB", async (t) => {
  const image = await pic(), out = mkdtempSync(join(tmpdir(), "search-"));
  t.mock.method(console, "log", () => {});
  t.mock.method(globalThis, "fetch", async (url) => {
    const u = String(url), id = Number(u.match(/objects\/(\d+)/)?.[1]);
    const body = u.includes("/v1.1/search") ? { total: 3, objectIDs: [1, 2, 3] } : id ? { ...met, objectID: id, isPublicDomain: id !== 2 } : image;
    const res = new Response(Buffer.isBuffer(body) ? body : JSON.stringify(body));
    Object.defineProperty(res, "url", { value: u });
    return res;
  });
  assert.equal(await search("met", "wheat", { n: 5, out }), 2);
  const j = JSON.parse(readFileSync(join(out, "met-wheat.json"), "utf8"));
  assert.deepEqual(j.items.map((i) => i.id), ["1", "3"]);
  assert.deepEqual([j.items[0].width, j.items[0].height, j.items[0].rights], [1200, 900, "Public domain, open access (CC0)"]);
  assert.ok(existsSync(join(out, "met-wheat.jpg")) && statSync(join(out, "met-wheat.jpg")).size <= 400_000);
});

test("stock sites and unknown filters are refused with a reason", async () => {
  const out = mkdtempSync(join(tmpdir(), "search-"));
  await assert.rejects(search("pexels", "teapot", { out }), /API key/);
  await assert.rejects(search("met", "teapot color:red", { out }), /no filter color.*medium/);
  await assert.rejects(search("flickr", "teapot", { out }), /source must be one of/);
  await assert.rejects(search("met", " ", { out }), /empty/);
});

test("sheets stay under 400 kB even with 48 noisy pictures", async () => {
  const noise = await sharp({ create: { width: 300, height: 280, channels: 3, background: "#888", noise: { type: "gaussian", mean: 128, sigma: 60 } } }).jpeg({ quality: 95 }).toBuffer();
  const sheet = await contactSheet(Array.from({ length: 48 }, (_, i) => ({ id: String(i), caption: "A <title> & more", thumb: i === 3 ? null : noise })));
  assert.ok(sheet.length <= 400_000, `${sheet.length}`);
  const grid = await sharp(await gridSheet(await pic(), [200, 300, 400, 500])).metadata();
  assert.ok(grid.width > 1000 && grid.format === "jpeg");
});
