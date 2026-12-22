// What a page looks like to a script. check.mjs runs this in every state, size and scheme and saves
// the result as <out>/dom/<state>-<size>-<scheme>.json. The lint scripts (tells, copy, type,
// sameness) read those files, so they need no browser and can run anywhere the files are, including
// from a shots/<app> branch.
//
// One dump holds:
//   page    viewport, scroll height, ground color, loaded fonts, controls in the first viewport
//   blocks  every visible run of text, grouped by its nearest non-inline ancestor, with computed type
//           styles, colors as sRGB bytes, line count and the inline runs styled differently inside it.
//           data: true marks text inside an element with the data-content attribute: what people
//           typed or the sample's rows (names, amounts, answers), as opposed to the product's own words
//   boxes   every visible element that draws an edge, a fill, a shadow or a blur
//   media   images, video, canvas, large svg and CSS background images
//   off     controls that cannot be used now (disabled, aria-disabled), with how they are drawn
//   sections  the top-level pieces of the page, each with the order of what is inside it
// Coordinates are page coordinates in CSS px (y grows down from the top of the document).

export async function probe(page) {
  return page.evaluate(PROBE);
}

// The running animations at the moment of the call, for the motion pass (motion on).
export async function probeMotion(page) {
  return page.evaluate(() => {
    const name = (el) => !el ? "" : el.tagName.toLowerCase() + (typeof el.className === "string" && el.className.trim() ? "." + el.className.trim().split(/\s+/).slice(0, 2).join(".") : "");
    return document.getAnimations().slice(0, 400).map((a) => {
      const e = a.effect, t = e?.getTiming?.() ?? {};
      let props = [];
      try { props = [...new Set(e.getKeyframes().flatMap((k) => Object.keys(k)).filter((k) => !["offset", "easing", "composite", "computedOffset"].includes(k)))]; } catch { /* no keyframes */ }
      return { on: name(e?.target), pseudo: e?.pseudoElement ?? null, kind: a.constructor.name, name: a.animationName ?? a.transitionProperty ?? null, props, ms: Number(t.duration) || 0, delay: Number(t.delay) || 0, easing: t.easing ?? null, iterations: t.iterations === Infinity ? "infinite" : t.iterations ?? 1 };
    });
  });
}

const PROBE = () => {
  const vw = document.documentElement.clientWidth, vh = window.innerHeight, sy = window.scrollY, sx = window.scrollX;
  const r1 = (n) => Math.round(n * 10) / 10;
  const r3 = (n) => Math.round(n * 1000) / 1000;

  // Any CSS color to sRGB bytes and alpha, through one canvas pixel, so oklch(), color-mix() and
  // named colors all compare the same way.
  const cv = document.createElement("canvas"); cv.width = cv.height = 1;
  const cx = cv.getContext("2d", { willReadFrequently: true });
  const memo = new Map();
  const rgba = (c) => {
    if (memo.has(c)) return memo.get(c);
    cx.clearRect(0, 0, 1, 1); cx.fillStyle = "rgba(0,0,0,0)"; cx.fillStyle = c; cx.fillRect(0, 0, 1, 1);
    const d = cx.getImageData(0, 0, 1, 1).data;
    const v = [d[0], d[1], d[2], Math.round((d[3] / 255) * 100) / 100];
    memo.set(c, v); return v;
  };
  const over = (top, under) => { // top composited over under, both [r,g,b,a]
    const a = top[3] + under[3] * (1 - top[3]);
    if (a <= 0) return [0, 0, 0, 0];
    return [0, 1, 2].map((i) => Math.round((top[i] * top[3] + under[i] * under[3] * (1 - top[3])) / a)).concat(Math.round(a * 100) / 100);
  };
  const dark = matchMedia("(prefers-color-scheme: dark)").matches && /dark/.test(getComputedStyle(document.documentElement).colorScheme);
  const canvasColor = dark ? [18, 18, 18, 1] : [255, 255, 255, 1];
  const styleOf = (() => { const m = new WeakMap(); return (el) => { let s = m.get(el); if (!s) { s = getComputedStyle(el); m.set(el, s); } return s; }; })();
  // The fill an element sits on: its own and its ancestors' background colors composited, and
  // whether any of them paints an image or gradient (then the color is only a guess).
  const groundOf = (el) => {
    let acc = [0, 0, 0, 0], image = false;
    for (let e = el; e && e.nodeType === 1; e = e.parentElement) {
      const cs = styleOf(e);
      if (cs.backgroundImage !== "none") image = true;
      const c = rgba(cs.backgroundColor);
      if (c[3] > 0) { acc = over(acc, c); if (acc[3] >= 0.99) break; }
    }
    if (acc[3] < 0.99) acc = over(acc, canvasColor);
    return { c: acc.slice(0, 3), image };
  };
  const shown = (el) => {
    if (!el.checkVisibility?.({ checkOpacity: true, checkVisibilityCSS: true })) return false;
    return true;
  };
  const cls = (el) => (typeof el.className === "string" ? el.className.trim().split(/\s+/).filter(Boolean).slice(0, 3) : []);
  const landOf = (el) => {
    const hit = el.closest("dialog,[role=dialog],header,nav,footer,aside,main,[role=banner],[role=navigation],[role=contentinfo],[role=main]");
    if (!hit) return null;
    const role = hit.getAttribute("role");
    if (hit.tagName === "DIALOG" || role === "dialog") return "dialog";
    return ({ banner: "header", navigation: "nav", contentinfo: "footer", main: "main" })[role] ?? hit.tagName.toLowerCase();
  };
  const actOf = (el) => {
    const hit = el.closest("button,[role=button],a[href],summary,label,[role=tab],[role=link],[role=menuitem],[role=option],[role=radio],[role=checkbox],[role=switch]");
    if (!hit) return null;
    const role = hit.getAttribute("role");
    return role ?? ({ A: "a", BUTTON: "button", SUMMARY: "summary", LABEL: "label" })[hit.tagName] ?? null;
  };
  const rotOf = (cs) => {
    const m = /matrix\(([^)]+)\)/.exec(cs.transform);
    if (!m) return 0;
    const [a, b] = m[1].split(",").map(Number);
    return r1((Math.atan2(b, a) * 180) / Math.PI);
  };
  const family = (cs) => cs.fontFamily.split(",")[0].trim().replace(/^["']|["']$/g, "");
  const px = (v) => { const n = parseFloat(v); return Number.isFinite(n) ? n : null; };

  // ---- text blocks ----
  const groups = new Map(); // container element -> text nodes
  const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = tw.nextNode(); n; n = tw.nextNode()) {
    if (!n.nodeValue.trim()) continue;
    const parent = n.parentElement;
    if (!parent || /^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE|TITLE|OPTION)$/.test(parent.tagName)) continue;
    if (!shown(parent)) continue;
    let box = parent;
    while (box.parentElement && /^inline($| )|^contents$|^ruby/.test(styleOf(box).display) && box !== document.body) box = box.parentElement;
    if (!groups.has(box)) groups.set(box, []);
    groups.get(box).push(n);
  }
  const blocks = [];
  for (const [box, nodes] of groups) {
    const range = document.createRange();
    range.setStartBefore(nodes[0]); range.setEndAfter(nodes[nodes.length - 1]);
    const rects = [...range.getClientRects()].filter((r) => r.width > 0.5 && r.height > 0.5);
    if (!rects.length) continue;
    const left = Math.min(...rects.map((r) => r.left)), right = Math.max(...rects.map((r) => r.right));
    const top = Math.min(...rects.map((r) => r.top)), bottom = Math.max(...rects.map((r) => r.bottom));
    if (right - left <= 1.5 && bottom - top <= 1.5) continue; // visually hidden
    if (right <= 0 || bottom + sy <= 0) continue; // parked off screen (skip links)
    const cs = styleOf(box);
    const text = nodes.map((n) => n.nodeValue).join("").replace(/\s+/g, " ").trim();
    if (!text) continue;
    const tops = []; // distinct line tops
    for (const r of rects.sort((a, b) => a.top - b.top)) if (!tops.length || r.top - tops[tops.length - 1] > r.height * 0.5) tops.push(r.top);
    const fs = px(cs.fontSize) ?? 16;
    const g = groundOf(box);
    const base = { fst: cs.fontStyle, fw: Number(cs.fontWeight) || 400, c: rgba(cs.color).slice(0, 3).join(","), ff: family(cs), fs, td: cs.textDecorationLine };
    const runs = [];
    for (const n of nodes) {
      const p = n.parentElement;
      if (p === box) continue;
      const ps = styleOf(p);
      const diff = {};
      if (ps.fontStyle !== base.fst) diff.fst = ps.fontStyle;
      if ((Number(ps.fontWeight) || 400) !== base.fw) diff.fw = Number(ps.fontWeight) || 400;
      const pc = rgba(ps.color).slice(0, 3);
      if (pc.join(",") !== base.c) diff.c = pc;
      if (family(ps) !== base.ff) diff.ff = family(ps);
      if (Math.abs((px(ps.fontSize) ?? fs) - fs) > 0.5) diff.fs = r1(px(ps.fontSize));
      if (ps.textDecorationLine !== base.td && ps.textDecorationLine !== "none") diff.td = ps.textDecorationLine;
      if (ps.backgroundImage !== "none" && /text/.test(ps.webkitBackgroundClip ?? ps.backgroundClip ?? "")) diff.clip = true;
      if (Object.keys(diff).length) runs.push({ t: n.nodeValue.replace(/\s+/g, " ").trim().slice(0, 80), tag: p.tagName.toLowerCase(), ...diff });
    }
    const hTag = /^H([1-6])$/.exec(box.tagName) ?? /^H([1-6])$/.exec(box.closest("h1,h2,h3,h4,h5,h6")?.tagName ?? "");
    const roleH = box.closest("[role=heading]");
    const inner = box.getBoundingClientRect();
    const padL = px(cs.paddingLeft) ?? 0, padR = px(cs.paddingRight) ?? 0;
    blocks.push({
      t: text.slice(0, 600), n: text.length, tag: box.tagName.toLowerCase(), cls: cls(box),
      h: hTag ? Number(hTag[1]) : roleH ? Number(roleH.getAttribute("aria-level")) || 2 : 0,
      act: actOf(box), land: landOf(box), svg: box instanceof SVGElement || undefined, data: box.closest("[data-content]") ? true : undefined,
      dt: box.closest("[data-content]") ? undefined : nodes.filter((n) => n.parentElement?.closest("[data-content]")).map((n) => n.nodeValue).join(" ").replace(/\s+/g, " ").trim().slice(0, 300) || undefined,
      x: r1(left + sx), y: r1(top + sy), w: r1(right - left), hgt: r1(bottom - top), cw: r1(Math.max(0, inner.width - padL - padR)), lines: tops.length,
      ff: base.ff, fs: r1(fs), fw: base.fw, fst: cs.fontStyle === "normal" ? undefined : cs.fontStyle,
      lh: cs.lineHeight === "normal" ? null : r3((px(cs.lineHeight) ?? 0) / fs), ls: cs.letterSpacing === "normal" ? 0 : r3((px(cs.letterSpacing) ?? 0) / fs),
      tt: cs.textTransform === "none" ? undefined : cs.textTransform, ta: cs.textAlign, wrap: cs.textWrapStyle && cs.textWrapStyle !== "auto" ? cs.textWrapStyle : undefined,
      num: cs.fontVariantNumeric === "normal" ? undefined : cs.fontVariantNumeric, caps: cs.fontVariantCaps === "normal" ? undefined : cs.fontVariantCaps,
      feat: cs.fontFeatureSettings === "normal" ? undefined : cs.fontFeatureSettings, vary: cs.fontVariationSettings === "normal" ? undefined : cs.fontVariationSettings,
      clip: cs.backgroundImage !== "none" && /text/.test(cs.webkitBackgroundClip ?? cs.backgroundClip ?? "") ? true : undefined,
      c: rgba(cs.color).slice(0, 3), bg: g.c, onImage: g.image || undefined, rot: rotOf(cs) || undefined,
      runs: runs.length ? runs.slice(0, 12) : undefined,
    });
  }
  blocks.sort((a, b) => a.y - b.y || a.x - b.x);

  // ---- boxes ----
  const boxes = [];
  const boxEls = new Set();
  for (const el of document.body.querySelectorAll("*")) {
    if (boxes.length >= 700) break;
    if (el instanceof SVGElement && el.tagName !== "svg") continue;
    const cs = styleOf(el);
    if (cs.display === "none" || cs.display === "contents") continue;
    const widths = [cs.borderTopWidth, cs.borderRightWidth, cs.borderBottomWidth, cs.borderLeftWidth].map((v) => px(v) ?? 0);
    const styles = [cs.borderTopStyle, cs.borderRightStyle, cs.borderBottomStyle, cs.borderLeftStyle];
    const colors = [cs.borderTopColor, cs.borderRightColor, cs.borderBottomColor, cs.borderLeftColor].map(rgba);
    const edge = widths.map((w, i) => w > 0 && styles[i] !== "none" && styles[i] !== "hidden" && colors[i][3] > 0.05);
    const fill = rgba(cs.backgroundColor);
    const shadow = cs.boxShadow !== "none";
    const blur = cs.backdropFilter && cs.backdropFilter !== "none";
    const hasFill = fill[3] > 0.05 || cs.backgroundImage !== "none";
    if (!edge.some(Boolean) && !hasFill && !shadow && !blur) continue;
    if (!shown(el)) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 16 || r.height < 16) continue;
    if (el === document.body) continue;
    let radius = px(cs.borderTopLeftRadius) ?? 0;
    if (/%/.test(cs.borderTopLeftRadius)) radius = (Math.min(r.width, r.height) * radius) / 100;
    let depth = 0; for (let p = el.parentElement; p; p = p.parentElement) if (boxEls.has(p)) depth++;
    const k = edge.indexOf(true);
    boxEls.add(el);
    boxes.push({
      tag: el.tagName.toLowerCase(), cls: cls(el), x: r1(r.left + sx), y: r1(r.top + sy), w: r1(r.width), h: r1(r.height),
      r: r1(Math.min(radius, Math.min(r.width, r.height) / 2)), pill: radius >= Math.min(r.width, r.height) / 2 - 0.5 && radius > 6 || undefined,
      sides: "trbl".split("").filter((_, i) => edge[i]).join("") || undefined, bw: Math.max(0, ...widths.filter((_, i) => edge[i])) || undefined,
      bs: k >= 0 ? styles[k] : undefined, bc: k >= 0 ? colors[k].slice(0, 3) : undefined,
      fill: fill[3] > 0.05 ? fill : undefined, img: cs.backgroundImage !== "none" ? (/gradient/.test(cs.backgroundImage) ? "gradient" : "url") : undefined,
      sh: shadow ? cs.boxShadow.slice(0, 160) : undefined, blur: blur || undefined, depth, pos: /fixed|sticky/.test(cs.position) ? cs.position : undefined,
      act: actOf(el) && el.matches("button,[role=button],a[href],summary,[role=tab]") ? actOf(el) : undefined, land: landOf(el), rot: rotOf(cs) || undefined,
    });
  }

  // ---- media ----
  const media = [];
  const tail = (u) => (u || "").split(/[?#]/)[0].split("/").pop().slice(-60);
  for (const el of document.body.querySelectorAll("img,video,canvas,svg")) {
    if (el.tagName === "svg" && el.parentElement?.closest("svg")) continue;
    if (!shown(el)) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 24 || r.height < 24) continue;
    media.push({ kind: el.tagName.toLowerCase(), x: r1(r.left + sx), y: r1(r.top + sy), w: r1(r.width), h: r1(r.height), src: tail(el.currentSrc || el.src) || undefined, alt: el.tagName === "IMG" ? (el.alt ?? "").length : undefined, rot: rotOf(styleOf(el)) || undefined, act: actOf(el) || undefined });
  }
  for (const b of boxes) if (b.img === "url") media.push({ kind: "bg", x: b.x, y: b.y, w: b.w, h: b.h });

  // ---- controls in the first viewport ----
  const controls = [], off = [];
  for (const el of document.body.querySelectorAll("button,[role=button],a[href],input:not([type=hidden]),select,textarea,[role=tab],[role=slider],[role=spinbutton],[contenteditable=true],canvas[tabindex],svg[tabindex]")) {
    if (!shown(el)) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 8 || r.height < 8 || r.bottom <= 0 || r.top + sy >= vh || r.right <= 0 || r.left >= vw) continue;
    // How it is drawn, to tell a control that cannot be used from one that can (tell K20).
    const cs = styleOf(el);
    let op = 1;
    for (let n = el; n && n !== document.documentElement; n = n.parentElement) op *= Number(styleOf(n).opacity) || 1;
    const look = { c: rgba(cs.color).slice(0, 3), fill: rgba(cs.backgroundColor), bs: (px(cs.borderTopWidth) ?? 0) > 0 ? cs.borderTopStyle : "none", td: cs.textDecorationLine, op: r3(op) };
    if (el.disabled || el.getAttribute("aria-disabled") === "true") {
      off.push({ tag: el.tagName.toLowerCase(), t: (el.innerText || el.getAttribute("aria-label") || el.value || "").replace(/\s+/g, " ").trim().slice(0, 48), x: r1(r.left + sx), y: r1(r.top + sy), w: r1(r.width), h: r1(r.height), land: landOf(el), ...look });
      if (el.disabled) continue;
    }
    controls.push({ ...look, tag: el.tagName.toLowerCase(), role: el.getAttribute("role") ?? undefined, type: el.getAttribute("type") ?? undefined, t: (el.innerText || el.getAttribute("aria-label") || el.value || "").replace(/\s+/g, " ").trim().slice(0, 48), x: r1(r.left + sx), y: r1(r.top + sy), w: r1(r.width), h: r1(r.height), land: landOf(el), cls: cls(el) });
  }

  // ---- sections: the page's top-level pieces and what each holds, in order ----
  const pieceRoot = (() => {
    let root = document.querySelector("main") ?? document.body;
    for (let i = 0; i < 4; i++) { // step into single-child wrappers
      const kids = [...root.children].filter((k) => shown(k) && k.getBoundingClientRect().height > 8);
      if (kids.length === 1 && kids[0].children.length) root = kids[0]; else break;
    }
    return root;
  })();
  const sections = [];
  for (const el of pieceRoot.children) {
    if (!shown(el)) continue;
    const r = el.getBoundingClientRect();
    if (r.height < 40) continue;
    const sig = [];
    const visit = (n) => {
      if (!shown(n)) return;
      const tag = n.tagName.toLowerCase();
      let k = null;
      if (/^h[1-6]$/.test(tag)) k = "h";
      else if (tag === "p" || tag === "blockquote") k = (n.innerText || "").trim().split(/\s+/).length >= 8 ? "p" : "t";
      else if (tag === "ul" || tag === "ol" || tag === "dl" || tag === "table") k = "list";
      else if (/^(img|picture|video|canvas|figure)$/.test(tag) || (tag === "svg" && n.getBoundingClientRect().width >= 96)) k = "fig";
      else if (/^(input|select|textarea)$/.test(tag)) k = "field";
      else if (tag === "button" || (tag === "a" && n.matches("[class*=btn],[class*=button],[role=button]"))) k = "btn";
      if (k) { if (sig[sig.length - 1] !== k) sig.push(k); return; } // what is inside a list, figure or button is not described
      for (const c of n.children) visit(c);
    };
    visit(el);
    sections.push({ tag: el.tagName.toLowerCase(), cls: cls(el), y: r1(r.top + sy), h: r1(r.height), sig: sig.join(" ") });
  }

  const html = document.documentElement, rootCs = styleOf(html);
  return {
    page: {
      title: document.title, lang: html.lang || null, vw, vh, scrollH: html.scrollHeight, ground: groundOf(document.body).c,
      groundImage: groundOf(document.body).image || undefined, rootFs: px(rootCs.fontSize), scheme: dark ? "dark" : "light",
      fonts: [...document.fonts].filter((f) => f.status === "loaded").map((f) => `${f.family.replace(/^["']|["']$/g, "")}|${f.weight}|${f.style}`).filter((v, i, a) => a.indexOf(v) === i),
      viewportMeta: document.querySelector("meta[name=viewport]")?.content ?? null, anim: document.getAnimations().length,
    },
    blocks, boxes, media, controls, off, sections,
  };
};
