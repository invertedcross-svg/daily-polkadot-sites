// Quality pass on a built site: screenshots at phone and desktop sizes in light and dark,
// axe accessibility scan (WCAG 2.2 AA), horizontal overflow (the page and any element past the
// screen edge), console errors.
// Usage: node tools/quality/check.mjs <base-url> <app-dir> <out-dir>
// States come from <app-dir>/quality.json: { "states": [{ "name": "empty", "hash": "" }, ...] }
// A state may also list "clicks": CSS selectors pressed in order after load, and "motion": true
// for a filmstrip of its entrance with motion on (motion-<state>-<ms>.png), and "hero": true for
// a 2x phone screenshot of its first screen (hero-<state>.png), with "heroScroll": a selector to
// scroll to first, "heroHide": selectors to hide for the shot, and "heroSchemes": ["light", "dark"]
// for a dark version too (hero-<state>-dark.png). A top-level "timezone" (an IANA name) sets the
// browser's time zone, so a form that reads the reader's zone shows the one the sample lives in.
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
    const ctx = await browser.newContext({ ...(cfg.timezone ? { timezoneId: cfg.timezone } : {}), viewport: { width: size.width, height: size.height }, isMobile: size.isMobile, hasTouch: size.hasTouch, colorScheme: scheme, reducedMotion: "reduce", deviceScaleFactor: 1 });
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
      // Scroll through the page once so lazy images and scroll reveals load before the full-page
      // screenshot, then come back to the top (photographs are lazy below the first screen).
      await page.evaluate(async () => {
        const step = Math.max(200, window.innerHeight * 0.8);
        for (let y = 0; y < document.documentElement.scrollHeight; y += step) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 60)); }
        window.scrollTo(0, 0);
      });
      await page.waitForLoadState("networkidle").catch(() => undefined);
      await page.waitForTimeout(250);
      const loadMs = Date.now() - t0;
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      // The page width alone misses an element that pokes past the screen edge when an ancestor
      // has overflow hidden (Fair Shake's check card, 15 Dec 2026). Report visible elements that
      // straddle the left or right edge, outside any sideways-scrolling container. Elements wholly
      // off screen (skip links, closed drawers) and fixed ones are left alone.
      const wide = await page.evaluate(() => {
        const vw = document.documentElement.clientWidth;
        const hits = new Set();
        for (const el of document.body.querySelectorAll("*")) {
          const cs = getComputedStyle(el);
          if (cs.display === "none" || cs.visibility === "hidden" || cs.position === "fixed" || Number(cs.opacity) === 0) continue;
          const r = el.getBoundingClientRect();
          if (r.width <= 1 || r.height <= 1) continue;
          if (r.right <= 0 || r.left >= vw) continue;
          if (r.right <= vw + 1 && r.left >= -1) continue;
          let p = el.parentElement, inScroller = false;
          while (p && p !== document.body) {
            const ox = getComputedStyle(p).overflowX;
            if (ox === "auto" || ox === "scroll") { inScroller = true; break; }
            p = p.parentElement;
          }
          if (!inScroller) hits.add(el);
        }
        const name = (el) => el.tagName.toLowerCase() + (el.id ? "#" + el.id : "") + (typeof el.className === "string" && el.className.trim() ? "." + el.className.trim().split(/\s+/).slice(0, 2).join(".") : "");
        // only the outermost offenders
        return [...hits].filter((el) => !hits.has(el.parentElement)).slice(0, 5).map((el) => {
          const r = el.getBoundingClientRect();
          return `${name(el)} (${Math.round(r.left)} to ${Math.round(r.right)} of ${vw}px)`;
        });
      });
      if (wide.length) errors.push(...wide.map((w) => `past the screen edge: ${w}`));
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
// Motion filmstrips (docs/design-standard.md, section 3): for each state marked "motion": true,
// frames of the phone view in light mode with motion on, from the moment the page loads, so the
// design reviewer can judge the entrance choreography from stills.
const FRAMES = [0, 150, 300, 600, 1200, 2000];
const motionStates = cfg.states.filter((s) => s.motion);
if (motionStates.length) {
  const ctx = await browser.newContext({ ...(cfg.timezone ? { timezoneId: cfg.timezone } : {}), viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, colorScheme: "light", reducedMotion: "no-preference", deviceScaleFactor: 1 });
  for (const st of motionStates) {
    const page = await ctx.newPage();
    await page.goto(base + "/" + (st.hash ?? ""), { waitUntil: "load" });
    // the app routes after load; wait for its first painted screen, then start the clock
    await page.waitForFunction(() => document.documentElement.classList.contains("ready"), null, { timeout: 4000 }).catch(() => undefined);
    const t0 = Date.now();
    for (const t of FRAMES) {
      const wait = t - (Date.now() - t0);
      if (wait > 0) await page.waitForTimeout(wait);
      await page.screenshot({ path: path.join(outDir, `motion-${st.name}-${String(t).padStart(4, "0")}ms.png`) });
    }
    await page.close();
  }
  await ctx.close();
}

// Hero shots (RECIPE.md gate 6): for each state marked "hero": true, the phone's first screen at
// twice the pixels, settled, ready to copy into public/hero/. Light by default; "heroSchemes":
// ["light", "dark"] adds hero-<state>-dark.png for a <picture> that follows the reader's theme.
// "heroHide" lists selectors hidden for the shot only (a sample's instruction strip, the top bar),
// so a product shot shows the product rather than the demo's scaffolding.
const heroStates = cfg.states.filter((s) => s.hero);
for (const scheme of ["light", "dark"]) {
  const wanted = heroStates.filter((s) => (s.heroSchemes ?? ["light"]).includes(scheme));
  if (!wanted.length) continue;
  const ctx = await browser.newContext({ ...(cfg.timezone ? { timezoneId: cfg.timezone } : {}), viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, colorScheme: scheme, reducedMotion: "reduce", deviceScaleFactor: 2 });
  for (const st of wanted) {
    const page = await ctx.newPage();
    await page.goto(base + "/" + (st.hash ?? ""), { waitUntil: "networkidle" });
    for (const sel of st.clicks ?? []) { await page.locator(sel).first().click({ timeout: 5000 }).catch(() => undefined); await page.waitForTimeout(250); }
    await page.waitForTimeout((st.wait ?? 400) + 600);
    if (st.heroHide?.length) await page.addStyleTag({ content: st.heroHide.map((sel) => `${sel} { display: none !important; }`).join("\n") });
    if (st.heroScroll) {
      // scroll the element to just under the sticky top bar, not behind it
      await page.evaluate((sel) => { const el = document.querySelector(sel); if (!el) return; const bar = document.querySelector("header.top, .top"); const off = (bar && getComputedStyle(bar).display !== "none" ? bar.getBoundingClientRect().height : 0) + 12; window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - off); }, st.heroScroll);
      await page.waitForTimeout(400);
    }
    await page.screenshot({ path: path.join(outDir, `hero-${st.name}${scheme === "dark" ? "-dark" : ""}.png`) });
    await page.close();
  }
  await ctx.close();
}

await browser.close();
fs.writeFileSync(path.join(outDir, "report.json"), JSON.stringify(report, null, 2));
const lines = ["| State | Size | Scheme | Overflow px | Errors (console or past the edge) | Axe (serious+) |", "|---|---|---|---|---|---|"];
for (const r of report) {
  const s = r.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  lines.push(`| ${r.state} | ${r.size} | ${r.scheme} | ${r.overflow} | ${r.errors.length} | ${s.map((v) => `${v.id}×${v.nodes}`).join(", ") || "0"} |`);
}
const details = report.flatMap((r) => [...r.errors.map((e) => `- ${r.state}/${r.size}/${r.scheme} ${e}`), ...r.violations.map((v) => `- ${r.state}/${r.size}/${r.scheme} axe ${v.impact} ${v.id}: ${v.help} (${v.targets.join(" | ")})`)]);
fs.writeFileSync(path.join(outDir, "report.md"), lines.join("\n") + "\n\n" + details.join("\n") + "\n");
console.log(fs.readFileSync(path.join(outDir, "report.md"), "utf8"));
process.exit(failed ? 1 : 0);
