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
// browser's time zone, so a form that reads the reader's zone shows the one the sample lives in,
// and "locale" (default en-US) its language and date order.
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import AxeBuilder from "@axe-core/playwright";
import { probe, probeMotion } from "./probe.mjs";

// A page whose medium needs time (a shader compiling, images decoding) sets data-wait on <html>
// and removes it when the screen is ready. Wait for that, for at most 8 seconds.
const usesWait = await fetch(process.argv[2] + "/").then((r) => r.text()).then((html) => /<html[^>]*\bdata-wait\b/i.test(html)).catch(() => false);
const settled = (page) => page.waitForFunction(() => !document.documentElement.hasAttribute("data-wait"), null, { timeout: 8000 }).catch(() => undefined);

const [base, appDir, outDir] = process.argv.slice(2);
if (!base || !appDir || !outDir) { console.error("Usage: check.mjs <base-url> <app-dir> <out-dir>"); process.exit(2); }
fs.mkdirSync(outDir, { recursive: true });
const cfgPath = path.join(appDir, "quality.json");
const cfg = fs.existsSync(cfgPath) ? JSON.parse(fs.readFileSync(cfgPath, "utf8")) : { states: [{ name: "start", hash: "" }] };
// The same reader on every machine: a laptop set to British dates showed 30/11/2026 in a product
// written for the United States (22 Dec 2026). quality.json may give "locale" and "timezone".
// QUALITY_ONLY=start,payday shoots just those states (local.mjs --only): a quick look after a fix.
if (process.env.QUALITY_ONLY) {
  const want = process.env.QUALITY_ONLY.split(",").map((s) => s.trim());
  const missing = want.filter((w) => !cfg.states.some((s) => s.name === w));
  if (missing.length) { console.error(`No state named ${missing.join(", ")} in quality.json. States: ${cfg.states.map((s) => s.name).join(", ")}`); process.exit(2); }
  cfg.states = cfg.states.filter((s) => want.includes(s.name));
}
const place = { locale: cfg.locale ?? "en-US", ...(cfg.timezone ? { timezoneId: cfg.timezone } : {}) };
const sizes = [
  { name: "phone", width: 390, height: 844, isMobile: true, hasTouch: true },
  { name: "desktop", width: 1280, height: 800, isMobile: false, hasTouch: false },
];
const schemes = ["light", "dark"];
// QUALITY_BROWSER_CHANNEL=chrome drives the Chrome already on a laptop instead of Playwright's own
// download. CI leaves it unset.
const browser = await chromium.launch(process.env.QUALITY_BROWSER_CHANNEL ? { channel: process.env.QUALITY_BROWSER_CHANNEL } : {});
const report = [];
let failed = false;

// The first phone viewport of a screenshot, two ways: a small JPEG for the contact sheet and the
// ledger (design/shots/), and a silhouette (39 by 84 greys, blurred) that sameness.mjs compares
// with earlier builds to catch the same page in new colors.
const lab = await (await browser.newContext({ viewport: { width: 400, height: 860 } })).newPage();
async function firstScreen(png) {
  return lab.evaluate(async (b64) => {
    const img = new Image(); img.src = "data:image/png;base64," + b64; await img.decode();
    const full = document.createElement("canvas"); full.width = 390; full.height = 844;
    const fx = full.getContext("2d"); fx.filter = "blur(12px)"; fx.drawImage(img, 0, 0, 390, 844, 0, 0, 390, 844);
    const small = document.createElement("canvas"); small.width = 39; small.height = 84;
    const sx = small.getContext("2d", { willReadFrequently: true }); sx.imageSmoothingQuality = "high"; sx.drawImage(full, 0, 0, 39, 84);
    const d = sx.getImageData(0, 0, 39, 84).data; let bytes = "";
    for (let i = 0; i < d.length; i += 4) bytes += String.fromCharCode(Math.round(0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]));
    const sharp = document.createElement("canvas"); sharp.width = 390; sharp.height = 844;
    sharp.getContext("2d").drawImage(img, 0, 0, 390, 844, 0, 0, 390, 844);
    return { sil: btoa(bytes), jpeg: sharp.toDataURL("image/jpeg", 0.72).split(",")[1] };
  }, png.toString("base64"));
}

// Visible elements that straddle the left or right edge of the screen, outside any
// sideways-scrolling container. Runs in the page.
const pastEdge = () => {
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
};

// Text that no longer fits the box it sits in. Runs in the page.
const cutText = () => {
  const out = [];
  const name = (el) => el.tagName.toLowerCase() + (el.id ? "#" + el.id : "") + (typeof el.className === "string" && el.className.trim() ? "." + el.className.trim().split(/\s+/).slice(0, 2).join(".") : "");
  for (const el of document.body.querySelectorAll("*")) {
    const cs = getComputedStyle(el);
    if (cs.display === "none" || cs.visibility === "hidden" || cs.display.startsWith("inline") || !el.clientWidth) continue;
    if (!["visible", "hidden", "clip"].includes(cs.overflowX) || cs.textOverflow === "ellipsis") continue;
    if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
    const over = el.scrollWidth - el.clientWidth;
    if (over > 1) out.push(`${name(el)} "${el.textContent.trim().slice(0, 30)}": text is ${over}px wider than its box`);
  }
  // A field that cuts what is typed in it. Found by eye on a desktop, 22 Dec 2026: a name field
  // 44 px wide passed every check.
  const shown = (el) => { const cs = getComputedStyle(el); const r = el.getBoundingClientRect(); return cs.display !== "none" && cs.visibility !== "hidden" && Number(cs.opacity) > 0 && r.width > 1 && r.height > 1; };
  const controls = [...document.body.querySelectorAll("input, textarea, select, button")].filter((el) => shown(el) && !["hidden", "checkbox", "radio", "range", "color", "file"].includes(el.type));
  for (const el of controls) {
    if (!/^(INPUT|TEXTAREA)$/.test(el.tagName) || !el.value) continue;
    const over = el.scrollWidth - el.clientWidth;
    if (over > 1 && el.tagName === "INPUT") out.push(`${name(el)} "${el.value.slice(0, 30)}": the field is ${over}px too narrow for what is in it`);
  }
  // Words drawn on top of a field or a button they are not part of.
  const boxes = controls.map((el) => [el, el.getBoundingClientRect()]);
  // the element in front at a point; undefined below the fold, where nothing can be asked
  const at = (x, y) => (x < 0 || y < 0 || x > window.innerWidth || y > window.innerHeight ? undefined : document.elementFromPoint(x, y));
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  for (let n = walker.nextNode(); n && out.length < 8; n = walker.nextNode()) {
    const words = n.textContent.trim();
    if (!/\w{3}/.test(words) || !n.parentElement || !shown(n.parentElement)) continue;
    if (n.parentElement.closest("input, textarea, select, button, [aria-hidden=true]")) continue;
    range.selectNodeContents(n);
    for (const r of range.getClientRects()) {
      const hit = boxes.find(([el, b]) => !el.contains(n) && !n.parentElement.contains(el) && Math.min(r.right, b.right) - Math.max(r.left, b.left) > 3 && Math.min(r.bottom, b.bottom) - Math.max(r.top, b.top) > 3);
      if (!hit) continue;
      // Both must be in view at once: a sheet's words lie over the page's fields without touching them.
      const [el, b] = hit;
      const x = (Math.max(r.left, b.left) + Math.min(r.right, b.right)) / 2, y = (Math.max(r.top, b.top) + Math.min(r.bottom, b.bottom)) / 2;
      const top = at(x, y);
      if (top !== undefined && !(top && n.parentElement.contains(top))) continue;
      const corners = [[b.left + 3, b.top + 3], [b.right - 3, b.top + 3], [b.left + 3, b.bottom - 3], [b.right - 3, b.bottom - 3], [(b.left + b.right) / 2, (b.top + b.bottom) / 2]].map(([px, py]) => at(px, py));
      if (!corners.some((c) => c === undefined || (c && el.contains(c)))) continue;
      out.push(`"${words.slice(0, 30)}" is drawn on top of ${name(el)}`);
      break;
    }
  }
  return [...new Set(out)].slice(0, 6);
};

for (const size of sizes) {
  for (const scheme of schemes) {
    const ctx = await browser.newContext({ ...place, viewport: { width: size.width, height: size.height }, isMobile: size.isMobile, hasTouch: size.hasTouch, colorScheme: scheme, reducedMotion: "reduce", deviceScaleFactor: 1 });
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
      // The pointer is still where it last pressed, and what is drawn there now is in its hover
      // style: a critic read an underlined button label as a text link (22 Dec 2026). Park it.
      if ((st.clicks ?? []).length) await page.mouse.move(0, 0).catch(() => undefined);
      await settled(page);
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
      const wide = await page.evaluate(pastEdge);
      const cut = await page.evaluate(cutText).catch(() => []);
      if (wide.length) errors.push(...wide.map((w) => `past the screen edge: ${w}`));
      errors.push(...cut);
      const file = `${st.name}-${size.name}-${scheme}.png`;
      await page.screenshot({ path: path.join(outDir, file), fullPage: true });
      // The page as data (probe.mjs), for the lint scripts: tells, copy, type and sameness.
      try {
        fs.mkdirSync(path.join(outDir, "dom"), { recursive: true });
        const dump = await probe(page);
        if (size.name === "phone") {
          await page.evaluate(() => window.scrollTo(0, 0));
          const first = await firstScreen(await page.screenshot({ fullPage: false }));
          dump.page.sil = first.sil;
          if (scheme === "light" && st === cfg.states[0]) fs.writeFileSync(path.join(outDir, "first.jpg"), Buffer.from(first.jpeg, "base64"));
        }
        fs.writeFileSync(path.join(outDir, "dom", `${st.name}-${size.name}-${scheme}.json`), JSON.stringify({ state: st.name, size: size.name, scheme, hash: st.hash ?? "", ...dump }));
      } catch (e) { console.warn(`probe ${st.name}/${size.name}/${scheme}: ${String(e).slice(0, 200)}`); }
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
// Motion filmstrips (design/motion.md): for each state marked "motion": true,
// frames of the phone view in light mode with motion on, from the moment the page loads, so the
// design reviewer can judge the entrance choreography from stills.
const FRAMES = [0, 150, 300, 600, 1200, 2000];
const motionStates = cfg.states.filter((s) => s.motion);
if (motionStates.length) {
  const ctx = await browser.newContext({ ...place, viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, colorScheme: "light", reducedMotion: "no-preference", deviceScaleFactor: 1 });
  // Every animation that starts, with its length. One that ran for 0.3 ms (a script read "0.1s" as
  // 0.1 ms) was over before any frame or probe saw it, and passed every check (22 Dec 2026).
  await ctx.addInitScript(() => {
    const log = (window.__started = []);
    const name = (el) => !el || !el.tagName ? "" : el.tagName.toLowerCase() + (typeof el.className === "string" && el.className.trim() ? "." + el.className.trim().split(/\s+/).slice(0, 2).join(".") : "");
    const ms = (t) => (/ms$/.test(t) ? parseFloat(t) : parseFloat(t) * 1000) || 0;
    const list = (v) => String(v).split(",").map((x) => x.trim());
    const animate = Element.prototype.animate;
    Element.prototype.animate = function (...args) {
      const a = animate.apply(this, args);
      try { log.push({ on: name(this), kind: "Animation", name: null, ms: Number(a.effect.getTiming().duration) || 0 }); } catch { /* no timing */ }
      return a;
    };
    document.addEventListener("animationstart", (e) => {
      const cs = getComputedStyle(e.target), names = list(cs.animationName), times = list(cs.animationDuration);
      const i = Math.max(0, names.indexOf(e.animationName));
      log.push({ on: name(e.target), kind: "CSSAnimation", name: e.animationName, ms: ms(times[i % times.length]) });
    }, true);
    document.addEventListener("transitionrun", (e) => {
      const cs = getComputedStyle(e.target), props = list(cs.transitionProperty), times = list(cs.transitionDuration);
      const i = Math.max(0, props.indexOf(e.propertyName));
      log.push({ on: name(e.target), kind: "CSSTransition", name: e.propertyName, ms: ms(times[i % times.length]) });
    }, true);
  });
  for (const st of motionStates) {
    const page = await ctx.newPage();
    await page.goto(base + "/" + (st.hash ?? ""), { waitUntil: "load" });
    // the app routes after load; wait for its first painted screen, then start the clock
    // (builds from the starter drop data-wait from <html>; the 16 older ones add the class "ready")
    if (usesWait) await settled(page);
    else await page.waitForFunction(() => document.documentElement.classList.contains("ready"), null, { timeout: 4000 }).catch(() => undefined);
    // A moment that follows a tap: press the state's clicks, and start the clock at the last one,
    // so the frames show what the tap sets off. With no clicks the frames show the screen arriving.
    // Where every control sits at each frame. A control that moves and comes back is the layout
    // jumping under the person's thumb: a critic saw the bottom links move 56 px and return while a
    // line was sending, and no check did (22 Dec 2026).
    const places = () => {
      const out = {};
      for (const el of document.querySelectorAll("button, a[href], input, select, textarea, [role=button]")) {
        const r = el.getBoundingClientRect(), cs = getComputedStyle(el);
        if (r.width < 2 || r.height < 2 || cs.visibility === "hidden" || el.closest("[aria-hidden=true]")) continue;
        const key = `${el.tagName.toLowerCase()} "${(el.innerText || el.getAttribute("aria-label") || el.getAttribute("name") || el.type || "").replace(/\s+/g, " ").trim().slice(0, 30)}"`;
        if (!(key in out)) out[key] = [Math.round(r.left), Math.round(r.top)];
      }
      return out;
    };
    let before = null;
    const clicks = st.clicks ?? [];
    if (clicks.length) {
      await page.waitForTimeout(st.wait ?? 400);
      for (const [i, sel] of clicks.entries()) {
        if (i === clicks.length - 1) before = await page.evaluate(places).catch(() => null);
        await page.locator(sel).first().click({ timeout: 5000, noWaitAfter: true }).catch((e) => console.warn(`motion ${st.name}: click ${sel}: ${e.message.split("\n")[0]}`));
        if (i < clicks.length - 1) await page.waitForTimeout(250);
      }
    }
    const t0 = Date.now();
    // what is animating at that moment, for the motion tells
    let animations = [];
    try { animations = await probeMotion(page); } catch (e) { console.warn(`motion probe ${st.name}: ${String(e).slice(0, 200)}`); }
    const frames = [], where = [];
    for (const t of FRAMES) {
      const wait = t - (Date.now() - t0);
      if (wait > 0) await page.waitForTimeout(wait);
      frames.push(await page.screenshot({ path: path.join(outDir, `motion-${st.name}-${String(t).padStart(4, "0")}ms.png`) }));
      where.push(await page.evaluate(places).catch(() => ({})));
    }
    const jumps = [];
    // Measured from just before the tap: a control that is in the same place when the moment is over.
    for (const [key, at] of Object.entries(before ?? {})) {
      const end = where.at(-1)[key];
      if (!end || Math.abs(end[0] - at[0]) > 2 || Math.abs(end[1] - at[1]) > 2) continue; // gone, or moved for good
      const far = Math.max(...where.map((w) => (w[key] ? Math.hypot(w[key][0] - at[0], w[key][1] - at[1]) : 0)));
      if (far > 8) jumps.push({ on: key, px: Math.round(far) });
    }
    const started = await page.evaluate(() => window.__started ?? []).catch(() => []);
    const still = frames.every((f) => f.equals(frames[0]));
    fs.mkdirSync(path.join(outDir, "dom"), { recursive: true });
    fs.writeFileSync(path.join(outDir, "dom", `motion-${st.name}.json`), JSON.stringify({ state: st.name, animations, started, still, jumps }));
    await page.close();
  }
  await ctx.close();
}

// Hero shots (recipe/7-ship.md): for each state marked "hero": true, the phone's first screen at
// twice the pixels, settled, ready to copy into public/hero/. Light by default; "heroSchemes":
// ["light", "dark"] adds hero-<state>-dark.png for a <picture> that follows the reader's theme.
// "heroHide" lists selectors hidden for the shot only (a sample's instruction strip, the top bar),
// so a product shot shows the product rather than the demo's scaffolding.
const heroStates = cfg.states.filter((s) => s.hero);
for (const scheme of ["light", "dark"]) {
  const wanted = heroStates.filter((s) => (s.heroSchemes ?? ["light"]).includes(scheme));
  if (!wanted.length) continue;
  const ctx = await browser.newContext({ ...place, viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, colorScheme: scheme, reducedMotion: "reduce", deviceScaleFactor: 2 });
  for (const st of wanted) {
    const page = await ctx.newPage();
    await page.goto(base + "/" + (st.hash ?? ""), { waitUntil: "networkidle" });
    for (const sel of st.clicks ?? []) { await page.locator(sel).first().click({ timeout: 5000 }).catch(() => undefined); await page.waitForTimeout(250); }
    await page.mouse.move(0, 0).catch(() => undefined);
    await settled(page);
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

// The narrowest phone still common is 360 wide (design/type/rules.md). No screenshots here, only
// what stops fitting: a label that touched its frame at 360 was found by hand on 22 Dec 2026.
{
  const ctx = await browser.newContext({ ...place, viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true, colorScheme: schemes[0], reducedMotion: "reduce", deviceScaleFactor: 1 });
  for (const st of cfg.states) {
    const page = await ctx.newPage();
    await page.goto(base + "/" + (st.hash ?? ""), { waitUntil: "networkidle" }).catch(() => undefined);
    for (const sel of st.clicks ?? []) { await page.locator(sel).first().click({ timeout: 5000 }).catch(() => undefined); await page.waitForTimeout(250); }
    await page.mouse.move(0, 0).catch(() => undefined);
    await settled(page);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    const errors = [...(await page.evaluate(pastEdge)).map((w) => `past the edge: ${w}`), ...(await page.evaluate(cutText))];
    if (overflow > 1 || errors.length) failed = true;
    report.push({ state: st.name, size: "narrow-360", scheme: schemes[0], loadMs: 0, overflow, errors, violations: [] });
    await page.screenshot({ path: path.join(outDir, `narrow-${st.name}.jpg`), type: "jpeg", quality: 70 });
    await page.close();
  }
  await ctx.close();
}

// Text at twice the size (recipe/4-build.md, "Touch"): the phone with the reader's text size set
// to 200%. The page must still fit its width, and its own text must have grown: sizes set in px
// ignore the setting. Four screens ran past the edge at 200% while every check passed (22 Dec 2026).
{
  const ctx = await browser.newContext({ ...place, viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, colorScheme: schemes[0], reducedMotion: "reduce", deviceScaleFactor: 1 });
  const bodySize = () => {
    // the size most of the page's words are set in
    const by = new Map();
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = w.nextNode(); n; n = w.nextNode()) {
      const el = n.parentElement, len = n.textContent.trim().length;
      if (!len || !el || getComputedStyle(el).display === "none") continue;
      const px = parseFloat(getComputedStyle(el).fontSize);
      by.set(px, (by.get(px) ?? 0) + len);
    }
    return [...by].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 0;
  };
  for (const st of cfg.states) {
    const page = await ctx.newPage();
    await page.goto(base + "/" + (st.hash ?? ""), { waitUntil: "networkidle" }).catch(() => undefined);
    for (const sel of st.clicks ?? []) { await page.locator(sel).first().click({ timeout: 5000 }).catch(() => undefined); await page.waitForTimeout(250); }
    await page.mouse.move(0, 0).catch(() => undefined);
    await settled(page);
    const before = await page.evaluate(bodySize);
    await page.addStyleTag({ content: "html { font-size: 200% !important; }" });
    await page.waitForTimeout(150);
    const after = await page.evaluate(bodySize);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    const errors = (await page.evaluate(pastEdge)).map((w) => `past the edge: ${w}`);
    if (before && after < before * 1.5) errors.push(`text stays ${after}px when the reader asks for twice the size: set sizes in rem, not px`);
    if (overflow > 1 || errors.length) failed = true;
    report.push({ state: st.name, size: "text-200", scheme: schemes[0], loadMs: 0, overflow, errors, violations: [] });
    await page.screenshot({ path: path.join(outDir, `text200-${st.name}.jpg`), type: "jpeg", quality: 70 });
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
