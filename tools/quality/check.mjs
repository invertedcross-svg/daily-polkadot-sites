// Quality pass on a built site: screenshots at phone and desktop sizes in light and dark,
// axe accessibility scan (WCAG 2.2 AA), horizontal overflow, console errors.
// Usage: node tools/quality/check.mjs <base-url> <app-dir> <out-dir>
// States come from <app-dir>/quality.json: { "states": [{ "name": "empty", "hash": "" }, ...] }
// A state may also list "clicks": CSS selectors pressed in order after load.
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import AxeBuilder from "@axe-core/playwright";

const [base, appDir, outDir] = process.argv.slice(2);
if (!base || !appDir || !outDir) { console.error("Usage: check.mjs <base-url> <app-dir> <out-dir>"); process.exit(2); }
fs.mkdirSync(outDir, { recursive: true });
const cfgPath = path.join(appDir, "quality.json");
const cfg = fs.existsSync(cfgPath) ? JSON.parse(fs.readFileSync(cfgPath, "utf8")) : { states: [{ name: "start", hash: "" }] };
const sizes = [
  { name: "phone", width: 390, height: 844, isMobile: true, hasTouch: true },
  { name: "desktop", width: 1280, height: 800, isMobile: false, hasTouch: false },
];
const schemes = ["light", "dark"];
const browser = await chromium.launch();
const report = [];
let failed = false;

for (const size of sizes) {
  for (const scheme of schemes) {
    const ctx = await browser.newContext({ viewport: { width: size.width, height: size.height }, isMobile: size.isMobile, hasTouch: size.hasTouch, colorScheme: scheme, reducedMotion: "reduce", deviceScaleFactor: 1 });
    for (const st of cfg.states) {
      const page = await ctx.newPage();
      const errors = [];
      page.on("console", (m) => { if (m.type() === "error") errors.push(m.text().slice(0, 200)); });
      page.on("pageerror", (e) => errors.push(String(e).slice(0, 200)));
      const t0 = Date.now();
      await page.goto(base + "/" + (st.hash ?? ""), { waitUntil: "networkidle" });
      for (const sel of st.clicks ?? []) {
        await page.locator(sel).first().click({ timeout: 5000 }).catch((e) => errors.push(`click ${sel}: ${e.message.split("\n")[0]}`));
        await page.waitForTimeout(250);
      }
      await page.waitForTimeout(st.wait ?? 400);
      const loadMs = Date.now() - t0;
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      const file = `${st.name}-${size.name}-${scheme}.png`;
      await page.screenshot({ path: path.join(outDir, file), fullPage: true });
      let violations = [];
      if (scheme === "light" || st.axeDark) {
        const res = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
        violations = res.violations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length, help: v.help, targets: v.nodes.slice(0, 3).map((n) => n.target.join(" ")) }));
      }
      // Contrast in dark mode is checked by axe too, because colour-contrast reads computed styles.
      if (scheme === "dark") {
        const res = await new AxeBuilder({ page }).withRules(["color-contrast"]).analyze();
        violations.push(...res.violations.map((v) => ({ id: v.id + " (dark)", impact: v.impact, nodes: v.nodes.length, help: v.help, targets: v.nodes.slice(0, 3).map((n) => n.target.join(" ")) })));
      }
      const serious = violations.filter((v) => v.impact === "serious" || v.impact === "critical");
      if (serious.length || overflow > 1 || errors.length) failed = true;
      report.push({ state: st.name, size: size.name, scheme, loadMs, overflow, errors, violations });
      await page.close();
    }
    await ctx.close();
  }
}
await browser.close();
fs.writeFileSync(path.join(outDir, "report.json"), JSON.stringify(report, null, 2));
const lines = ["| State | Size | Scheme | Overflow px | Console errors | Axe (serious+) |", "|---|---|---|---|---|---|"];
for (const r of report) {
  const s = r.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  lines.push(`| ${r.state} | ${r.size} | ${r.scheme} | ${r.overflow} | ${r.errors.length} | ${s.map((v) => `${v.id}×${v.nodes}`).join(", ") || "0"} |`);
}
const details = report.flatMap((r) => [...r.errors.map((e) => `- ${r.state}/${r.size}/${r.scheme} console: ${e}`), ...r.violations.map((v) => `- ${r.state}/${r.size}/${r.scheme} axe ${v.impact} ${v.id}: ${v.help} (${v.targets.join(" | ")})`)]);
fs.writeFileSync(path.join(outDir, "report.md"), lines.join("\n") + "\n\n" + details.join("\n") + "\n");
console.log(fs.readFileSync(path.join(outDir, "report.md"), "utf8"));
process.exit(failed ? 1 : 0);
