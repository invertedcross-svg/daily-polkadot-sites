// The contact sheet: this build's first phone screen beside the first screens of earlier builds,
// so a critic can see at a glance whether it is a repeat. Needs Playwright, so it runs in CI and
// on a laptop (local.mjs), not on the cloud computer.
//   node tools/quality/contact.mjs <app-dir> <out-dir>        NEW beside the nearest and newest 8
//   node tools/quality/contact.mjs --all <out-file.png>       the last 16 builds, in grey, for the retro
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const SHOTS = path.join(ROOT, "design", "shots");
const ledger = fs.existsSync(path.join(ROOT, "design", "ledger.jsonl")) ? fs.readFileSync(path.join(ROOT, "design", "ledger.jsonl"), "utf8").split("\n").filter((l) => l.trim()).map((l) => JSON.parse(l)) : [];
const uri = (f) => "data:image/jpeg;base64," + fs.readFileSync(f).toString("base64");
const args = process.argv.slice(2);
let cells = [], outFile, grey = false, cols = 5, width = 240;

if (args[0] === "--all") {
  outFile = args[1] ?? "contact-all.png"; grey = true; cols = 8; width = 120;
  cells = ledger.slice(-16).filter((e) => fs.existsSync(path.join(SHOTS, `${e.app}.jpg`))).map((e) => ({ label: e.name ?? e.app.slice(11), src: uri(path.join(SHOTS, `${e.app}.jpg`)) }));
} else {
  const [appDir, outDir] = args;
  if (!appDir || !outDir) { console.error("Usage: contact.mjs <app-dir> <out-dir> | --all <out.png>"); process.exit(2); }
  const app = path.basename(path.resolve(appDir));
  const first = path.join(outDir, "first.jpg");
  if (!fs.existsSync(first)) { console.log("contact: no first.jpg in the output folder; nothing to do"); process.exit(0); }
  outFile = path.join(outDir, "contact.png");
  const same = fs.existsSync(path.join(outDir, "lint", "sameness.json")) ? JSON.parse(fs.readFileSync(path.join(outDir, "lint", "sameness.json"), "utf8")) : null;
  const earlier = ledger.filter((e) => e.app !== app && fs.existsSync(path.join(SHOTS, `${e.app}.jpg`)));
  const order = [...(same?.nearest ?? []).map((n) => n.app), ...earlier.slice(-8).reverse().map((e) => e.app)].filter((a, i, all) => all.indexOf(a) === i && earlier.some((e) => e.app === a)).slice(0, 9);
  cells = [{ label: "NEW", src: uri(first), isNew: true }, ...order.map((a) => ({ label: earlier.find((e) => e.app === a)?.name ?? a.slice(11), src: uri(path.join(SHOTS, `${a}.jpg`)) }))];
}
if (!cells.length) { console.log("contact: no first screens to show"); process.exit(0); }

const html = `<!doctype html><meta charset="utf-8"><style>
  body { margin: 0; padding: 16px; background: #fff; font: 600 13px/1.2 system-ui, sans-serif; color: #111; }
  .grid { display: grid; grid-template-columns: repeat(${Math.min(cols, cells.length)}, ${width}px); gap: 14px 12px; }
  figure { margin: 0; } img { display: block; width: ${width}px; height: ${Math.round((width * 844) / 390)}px; object-fit: cover; object-position: top; outline: 1px solid #bbb; ${grey ? "filter: grayscale(1);" : ""} }
  figcaption { padding-top: 5px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .new img { outline: 3px solid #111; } .new figcaption { font-weight: 800; }
</style><div class="grid">${cells.map((c) => `<figure class="${c.isNew ? "new" : ""}"><img src="${c.src}"><figcaption>${c.label.replace(/[<&]/g, "")}</figcaption></figure>`).join("")}</div>`;
const browser = await chromium.launch(process.env.QUALITY_BROWSER_CHANNEL ? { channel: process.env.QUALITY_BROWSER_CHANNEL } : {});
const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
await page.setContent(html, { waitUntil: "load" });
await page.locator(".grid").screenshot({ path: outFile });
await browser.close();
console.log(`contact: ${cells.length} first screens in ${outFile}`);
