// The bar check for the 16 builds made before the staged recipe (docs/archive/RECIPE-2026-12-20.md,
// "The gates", "The bar, made concrete" and section 7). Newer builds use tools/recipe/check.mjs.
// Reads an app folder and fails when the evidence a gate needs is missing, a required write-up is
// missing, a score is under 4, or a claim in site.json "bar" has no matching code. It can only
// check that evidence exists: whether a gate passes is the independent reviewer's call (gate 7).
// No dependencies; prints a Markdown report.
//
// Usage: node tools/quality/recipe-check.mjs apps/<dir> [report.md]
import { readFileSync, existsSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join, basename } from "node:path";

const dir = process.argv[2];
const out = process.argv[3];
if (!dir) { console.error("Usage: recipe-check.mjs apps/<dir> [report.md]"); process.exit(2); }
const root = join(dir, "..", "..");
const app = basename(dir);

const rows = [];
const pass = (what, detail = "") => rows.push({ ok: true, what, detail });
const fail = (what, detail = "") => rows.push({ ok: false, what, detail });
const check = (cond, what, detail) => (cond ? pass : fail)(what, detail);
const warn = (what, detail = "") => rows.push({ ok: true, warn: true, what, detail });
// Rules added on 16 Dec 2026 (stack depth, product chat, app integration) fail only for sites from that day on.
const NEW_BAR = "2026-12-16";
// The gates (person, alternative, originality, phone, chat proof, explained, independent review)
// apply to sites from this day on.
const GATES = "2026-12-16";
// Gate 8, the design standard (docs/design-standard.md), applies to sites from this day on, and to
// any older site being rebuilt to it (its DESIGN.md has a "Design brief").
const DESIGN_BAR = "2026-12-19";

const read = (p) => (existsSync(p) ? readFileSync(p, "utf8") : null);
function walk(p, acc = []) {
  if (!existsSync(p)) return acc;
  for (const name of readdirSync(p)) {
    if (name === "node_modules" || name === "dist" || name === "lib" || name.startsWith(".")) continue;
    const f = join(p, name);
    if (statSync(f).isDirectory()) walk(f, acc); else acc.push(f);
  }
  return acc;
}
const headings = (md) => (md ?? "").split("\n").filter((l) => /^#{1,4}\s/.test(l)).map((l) => l.replace(/^#+\s*/, "").toLowerCase());
const hasHeading = (md, re) => headings(md).some((h) => re.test(h));
// The text under the first heading matching re, up to the next heading of the same or a higher level.
function section(md, re) {
  const lines = (md ?? "").split("\n");
  const i = lines.findIndex((l) => /^#{1,4}\s/.test(l) && re.test(l.replace(/^#+\s*/, "").toLowerCase()));
  if (i < 0) return null;
  const level = lines[i].match(/^#+/)[0].length;
  const end = lines.findIndex((l, j) => j > i && /^#{1,4}\s/.test(l) && l.match(/^#+/)[0].length <= level);
  return lines.slice(i + 1, end < 0 ? undefined : end).join("\n");
}
const links = (md) => [...(md ?? "").matchAll(/https?:\/\/[^\s)>\]]+/g)].map((m) => m[0]);
const firstVerdict = (md) => (md ?? "").match(/verdict:\s*([^\n]*)/i)?.[1]?.trim().toLowerCase() ?? null;

// Builds made with the staged recipe (RECIPE.md from 22 Dec 2026) are checked stage by stage.
const date = app.slice(0, 10);
if (date >= "2026-12-22" || ["direction.json", "eligible.json", "deal.json"].some((f) => existsSync(join(dir, f)))) {
  const msg = `### Bar check for ${app}\n\nNot run: this build follows the staged recipe. Its checks are \`node tools/recipe/check.mjs apps/${app}\`, printed under "Stages" below.\n`;
  console.log(msg); if (out) writeFileSync(out, msg); process.exit(0);
}
// Sites before the recipe's bar are not held to it.
if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date < "2026-12-15") {
  const msg = `### Bar check for ${app}\n\nSkipped: built before the bar (2026-12-15).\n`;
  console.log(msg); if (out) writeFileSync(out, msg); process.exit(0);
}

const srcFiles = walk(join(dir, "src")).filter((f) => /\.(ts|tsx|js|mjs|css|html)$/.test(f));
const src = srcFiles.map((f) => read(f)).join("\n");

// 1. Write-ups
const product = read(join(dir, "PRODUCT.md"));
const design = read(join(dir, "DESIGN.md"));
const review = read(join(dir, "REVIEW.md"));
check(product, "PRODUCT.md exists");
for (const [re, name] of [[/job stor/, "Job stories"], [/alternative/, "Alternatives"], [/positioning/, "Positioning"], [/why this needs polkadot/, "Why this needs Polkadot"], [/scenario/, "Scenario"], [/scope/, "Scope"], [/stack/, "Stack"]]) {
  check(hasHeading(product, re), `PRODUCT.md has "${name}"`);
}
const research = [...(product ?? "").matchAll(/docs\/research\/[\w.-]+\.md/g)].map((m) => m[0]);
const complaints = research.map((r) => read(join(root, r)) ?? "").join("\n");
check(hasHeading(product, /complaint/) || hasHeading(complaints, /complaint/), "Complaint mining written (in PRODUCT.md or its linked research)");
check(/prototypes|mandate|chat-agents/i.test(product ?? ""), "PRODUCT.md names a pattern from the prototypes, mandate or chat-agents");

check(design, "DESIGN.md exists");
for (const [re, name] of [[/research/, "Research"], [/signature interaction/, "Signature interaction"], [/layout/, "Layouts"], [/component/, "Components and states"]]) {
  check(hasHeading(design, re), `DESIGN.md has "${name}"`);
}

check(review, "REVIEW.md exists");
const gated = date >= GATES;
const reviewSections = gated
  ? [[/independent review/, "Independent review"], [/in-app proof/, "In-app proof"], [/^gates/, "Gates"], [/minimum/, "Minimums"], [/stack depth/, "Stack depth"], [/invariant/, "Invariants"], [/must/, "Musts"], [/polish/, "Polish"], [/adversarial/, "Adversarial"], [/untested/, "Untested"]]
  : [[/toy test/, "Toy tests"], [/minimum/, "Minimums"], [/invariant/, "Invariants"], [/must/, "Musts"], [/stack depth/, "Stack depth"], [/score/, "Scores"], [/polish/, "Polish"], [/adversarial/, "Adversarial"], [/untested/, "Untested"]];
for (const [re, name] of reviewSections) {
  check(hasHeading(review, re), `REVIEW.md has "${name}"`);
}
// From the gates on, the scores are the independent reviewer's: read them from the newest review.
const scoreSource = gated ? section(review, /independent review/) : review;
const criteria = ["product clarity", "visual craft", "interaction quality", "accessibility", "performance", "robustness", "depth of polkadot use", "app integration"];
for (const c of criteria) {
  const line = (scoreSource ?? "").split("\n").find((l) => l.toLowerCase().startsWith(`| ${c}`));
  const score = line ? Number(line.split("|")[2]?.trim()) : NaN;
  const ok = score >= 4 && score <= 5;
  const detail = Number.isNaN(score) ? "missing" : `scored ${score}`;
  if (!ok && c === "app integration" && date < NEW_BAR) warn(`Score for ${c} is 4 or 5 (from ${NEW_BAR})`, detail);
  else check(ok, `Score for ${c} is 4 or 5${gated ? " (independent review)" : ""}`, detail);
}

// 2. site.json "bar" claims, each checked against the code
const site = JSON.parse(read(join(dir, "site.json")) ?? "{}");
const bar = site.bar ?? {};
const label = (site.name ?? "").replace(/\.paseo$/, "");
const contracts = walk(join(dir, "contracts")).filter((f) => f.endsWith(".sol") && !f.includes("/test/"));
const contractSrc = contracts.map((f) => read(f)).join("\n");
const tests = walk(join(dir, "src")).filter((f) => /\.test\.(ts|js|mjs)$/.test(f));
const testSrc = tests.map((f) => read(f)).join("\n");
const ecosystem = read(join(root, "ECOSYSTEM.md")) ?? "";
const deployConfig = read(join(dir, "polkadot-app-deploy.config.ts")) ?? "";
const pkg = JSON.parse(read(join(dir, "package.json")) ?? "{}");

const capabilityEvidence = {
  contract: () => contracts.length > 0 && /deployments\.json/.test(src),
  signer: () => /product-sdk-signer/.test(src),
  "statement-store": () => /product-sdk-statement-store/.test(src),
  bulletin: () => /product-sdk-cloud-storage/.test(src),
  "host-storage": () => /getHostLocalStorage|product-sdk-local-storage/.test(src),
  notifications: () => /getNotificationManager/.test(src),
  encryption: () => /crypto\.subtle|product-sdk-crypto/.test(src),
  personhood: () => /product-sdk-individuality|createRingVRFProof|personhood/i.test(src),
  username: () => /getUserId|lookupUsername/.test(src),
  "open-site": () => /navigateTo/.test(src),
  chat: () => /getChatManager|registerRoom/.test(src) && /kind:\s*["']worker["']/.test(deployConfig),
  payments: () => /getPaymentManager/.test(src),
  pocket: () => /getPocketManager/.test(src),
  contacts: () => /contacts\.pick/.test(src),
  "trusted-products": () => /trustedProducts/.test(deployConfig),
  theme: () => /getThemeProvider/.test(src),
  assets: () => /assetHub\.tx\.(Assets|Nfts|Balances)/.test(src),
};
const caps = Array.isArray(bar.capabilities) ? bar.capabilities : [];
for (const c of caps) {
  const ev = capabilityEvidence[c];
  check(ev && ev(), `Capability "${c}" found in the code`, ev ? "" : `unknown id; use one of ${Object.keys(capabilityEvidence).join(", ")}`);
}

// Ties to other daily sites are optional; a claimed tie is checked against the code.
const tie = bar.tie ?? {};
const level = Number(tie.level ?? 0);
for (const other of tie.sites ?? []) {
  const row = ecosystem.split("\n").find((l) => l.includes(`\`${other}\``));
  const addr = row?.match(/0x[0-9a-fA-F]{40}/)?.[0];
  check(row, `Tied site "${other}" is in ECOSYSTEM.md`);
  if (level >= 2) check(addr && src.toLowerCase().includes(addr.toLowerCase()), `This site reads "${other}"'s contract`, addr ? `${addr} in src/` : "no contract address in its ECOSYSTEM.md row");
}
if (level > 0) check((tie.sites ?? []).length > 0, "Tied sites named in site.json bar.tie.sites");

// Stack depth: each claimed area needs both halves of its evidence (RECIPE.md "Stack depth").
const both = (...res) => res.every((re) => re.test(src));
const workerInConfig = /kind:\s*["']worker["']/.test(deployConfig);
const stackEvidence = {
  contracts: () => contracts.length > 0 && /\berror\s+\w+/.test(contractSrc) && walk(join(dir, "contracts", "test")).some((f) => f.endsWith(".t.sol")) && both(/Revive\.call|Revive\.call\(/, /ReviveApi\.call/),
  assets: () => both(/tx\.(Assets|Nfts|ForeignAssets|Balances|NominationPools|Staking)\./, /query\.(Assets|Nfts|ForeignAssets|System|Balances|NominationPools|Staking)\./),
  identity: () => /readPersonhoodState|createRingVRFProof|personhoodStatus|personhoodInfoByProof|0a010000/.test(src + contractSrc),
  statements: () => /product-sdk-statement-store|getStatementStore/.test(src) && both(/\.subscribe\(/, /\.(publish|submit)\(/),
  bulletin: () => /product-sdk-cloud-storage/.test(src) && both(/getPreimageManager/, /fetchBytes|\.fetch\(/) && !/\.store\([^)]*\)\s*\.send\(/.test(src),
  xcm: () => both(/XcmPallet|PolkadotXcm/, /DryRunApi|dry_run|dryRun/),
  governance: () => /Referenda|ConvictionVoting/.test(src),
  app: () => workerInConfig && /getChatManager/.test(src) && /getPaymentManager|getNotificationManager|getPocketManager|contacts\.pick|getHostLocalStorage/.test(src),
};
const chainAreas = ["contracts", "assets", "identity", "statements", "bulletin", "xcm", "governance"];
const stack = Array.isArray(bar.stack) ? bar.stack : [];
for (const a of stack) {
  const ev = stackEvidence[a];
  check(ev && ev(), `Stack area "${a}" used deeply (both halves found in the code)`, ev ? "" : `unknown id; use one of ${Object.keys(stackEvidence).join(", ")}`);
}
const deep = stack.filter((a) => stackEvidence[a]?.());
const stackOk = deep.length >= 4 && deep.some((a) => chainAreas.includes(a)) && deep.includes("app");
const stackDetail = `${deep.length} deep: ${deep.join(", ") || "none"}`;
if (date >= NEW_BAR) check(stackOk, "Four or more stack areas, including a chain area and the app", stackDetail);
else if (!stackOk) warn(`Four or more stack areas, including a chain area and the app (from ${NEW_BAR})`, stackDetail);
else pass("Four or more stack areas, including a chain area and the app", stackDetail);

const depthEvidence = {
  algorithm: () => /from ["']fast-check["']/.test(testSrc),
  crypto: () => /crypto\.subtle|keccak|ecrecover|sha256|blake2|aes-gcm|AES-GCM/i.test(src + contractSrc),
  multiparty: () => contracts.length > 0 && /block\.timestamp/.test(contractSrc) && (contractSrc.match(/\berror\s+\w+/g) ?? []).length >= 5,
  realtime: () => /product-sdk-statement-store/.test(src),
  composition: () => level >= 3,
  storage: () => /product-sdk-cloud-storage/.test(src),
  identity: () => /product-sdk-individuality|createRingVRFProof|lookupUsername|personhood/i.test(src + contractSrc),
  agent: () => /mandate|receipt/i.test(src + contractSrc),
};
const depth = Array.isArray(bar.depth) ? bar.depth : [];
check(depth.length >= 2, "Two or more depth items claimed", depth.join(", ") || "none");
for (const d of depth) {
  const ev = depthEvidence[d];
  check(ev && ev(), `Depth "${d}" backed by code`, ev ? "" : `unknown id; use one of ${Object.keys(depthEvidence).join(", ")}`);
}

// Native: the product chat and other app surfaces (RECIPE.md section 4c), from 16 Dec 2026
if (date >= NEW_BAR) {
  check(caps.includes("chat"), "Product chat (every site, RECIPE.md section 4c and gate 5)", caps.includes("chat") ? "" : "add a chat worker and \"chat\" to bar.capabilities");
  const surfaces = ["notifications", "pocket", "payments", "contacts", "username", "trusted-products"].filter((c) => caps.includes(c));
  check(surfaces.length >= 2, "Two or more other app surfaces", surfaces.join(", ") || "none");
}
if (/kind:\s*["']worker["']/.test(deployConfig)) {
  check(pkg.scripts?.["build:worker"], "Worker has a build:worker script");
  check(walk(join(dir, "src", "worker")).some((f) => /\.test\.(ts|mjs|js)$/.test(f)), "Worker's event-to-message logic has tests");
}

// 4. The gates (RECIPE.md "The gates"), from GATES on. These check that each gate's evidence
// exists; only the independent reviewer decides whether the gate passes.
if (gated) {
  const gate = (n, cond, what, detail = "") => check(cond, `Gate ${n}: ${what}`, detail);
  // Gate 1 and 2: the pitch comes first in PRODUCT.md
  const firstH2 = (product ?? "").split("\n").find((l) => /^##\s/.test(l)) ?? "";
  const pitch = section(product, /^pitch$/) ?? "";
  gate(1, /^##\s+pitch\s*$/i.test(firstH2.trim()), 'PRODUCT.md opens with "Pitch"', firstH2 ? `first section: ${firstH2.replace(/^#+\s*/, "")}` : "no sections");
  const fields = [[/\*\*person/i, "Person"], [/\*\*problem/i, "Problem"], [/\*\*how often/i, "How often"], [/\*\*what they use today/i, "What they use today"], [/\*\*why (those|these|they|it) fail/i, "Why those fail them"]];
  const missing = fields.filter(([re]) => !re.test(pitch)).map(([, n]) => n);
  gate(1, missing.length === 0, "the pitch names the person, the problem, how often, today's tools and why they fail", missing.length ? `missing: ${missing.join(", ")}` : "");
  gate(1, links(pitch).length >= 2, "the pitch quotes the person's complaints with links", `${links(pitch).length} links`);
  gate(2, hasHeading(product, /beats the obvious alternative/), 'PRODUCT.md has "Beats the obvious alternative"');
  const pitchVerdict = firstVerdict(section(product, /pitch review/));
  gate(7, pitchVerdict?.startsWith("build"), 'the newest pitch review says "Verdict: build"', pitchVerdict ? `verdict: ${pitchVerdict}` : "no pitch review");

  // Gate 3: originality, against docs/ideas.md
  const ideas = read(join(root, "docs", "ideas.md")) ?? "";
  const retired = ideas.split("\n").filter((l) => /^\|\s*`[\w-]+`/.test(l) && /retired/i.test(l)).map((l) => l.match(/`([\w-]+)`/)[1]);
  const ledger = ideas.split("\n").filter((l) => /^\|\s*\d{4}-\d{2}-\d{2}\s*\|/.test(l)).map((l) => {
    const cells = l.split("|").map((c) => c.trim());
    return { date: cells[1], label: cells[2].match(/`([\w-]+)`/)?.[1], shape: cells[5]?.match(/`([\w-]+)`/)?.[1] };
  });
  const orig = site.originality ?? {};
  const shape = typeof orig.shape === "string" ? orig.shape : "";
  const earlier = ledger.filter((r) => r.date < date && r.label !== label).sort((a, b) => a.date.localeCompare(b.date));
  const lastThree = earlier.slice(-3).map((r) => r.shape);
  gate(3, shape && !retired.includes(shape), "site.json originality.shape is set and not retired", shape ? `${shape}${retired.length ? `; retired: ${retired.join(", ")}` : ""}` : "missing");
  gate(3, shape && !lastThree.includes(shape), "the shape differs from the last three sites'", `last three: ${lastThree.join(", ") || "none"}`);
  const nearest = Array.isArray(orig.nearest) ? orig.nearest : [];
  const known = new Set(ledger.map((r) => r.label));
  gate(3, nearest.length >= 3 && nearest.every((n) => known.has(n)), "site.json originality.nearest names three earlier sites from docs/ideas.md", nearest.join(", ") || "none");
  gate(3, hasHeading(product, /originality/), 'PRODUCT.md has "Originality"');
  gate(3, ledger.some((r) => r.label === label), "docs/ideas.md has this site's row");

  // Gate 4: phone references
  const refs = section(design, /phone references/);
  gate(4, refs && links(refs).length >= 3, 'DESIGN.md "Phone references" links three apps', refs ? `${links(refs).length} links` : "missing");

  // Gate 5: the chat, proven inside the Polkadot app
  const proofDir = join(dir, "proof");
  const proof = existsSync(proofDir) ? readdirSync(proofDir).filter((f) => /^app-chat\.(png|jpe?g|webp|mp4|webm|mov)$/i.test(f) && statSync(join(proofDir, f)).size > 10_000) : [];
  gate(5, proof.length > 0, "a capture from inside the Polkadot app in proof/app-chat.*", proof.join(", ") || "not yet proven: ask the owner for a screenshot or recording (RECIPE.md gate 5)");

  // Gate 6: the app's README and hero screenshots
  const appReadme = read(join(dir, "README.md"));
  gate(6, appReadme, "the app has its own README.md");
  for (const [re, name] of [[/why it.?s useful/, "Why it's useful"], [/how it works/, "How it works"], [/why polkadot/, "Why Polkadot"]]) {
    gate(6, hasHeading(appReadme, re), `the app README has "${name}"`);
  }
  const heroDir = join(dir, "public", "hero");
  const heroes = existsSync(heroDir) ? readdirSync(heroDir).filter((f) => /\.(png|jpe?g|webp)$/i.test(f) && statSync(join(heroDir, f)).size > 10_000) : [];
  gate(6, heroes.length >= 2, "two or more hero screenshots in public/hero", heroes.join(", ") || "none");
  const shown = heroes.filter((f) => (appReadme ?? "").includes(`hero/${f}`));
  gate(6, shown.length >= 2, "the app README shows the hero screenshots", `${shown.length} shown`);
  gate(6, /hero\//.test(src + (read(join(dir, "index.html")) ?? "")), "the site's landing section shows a hero screenshot");
  gate(6, (read(join(root, "README.md")) ?? "").includes(`apps/${app}/README.md`), "the repo README links the app README");

  // Gate 7: the final independent review
  const finalVerdict = firstVerdict(section(review, /independent review/));
  gate(7, finalVerdict?.startsWith("ship"), 'the newest independent review says "Verdict: ship"', finalVerdict ? `verdict: ${finalVerdict}` : "no independent review");

  // The demo plays the scenario, the same way every time
  const demoFiles = srcFiles.filter((f) => /demo/i.test(f) && !/\.test\./.test(f));
  const demoSrc = demoFiles.map((f) => read(f)).join("\n");
  const scenario = section(product, /scenario/) ?? "";
  const common = new Set("The This That They Then When What Without With Without Each Every Monday Tuesday Wednesday Thursday Friday Saturday Sunday January February March April June July August September October November December Polkadot Paseo Chats Pocket Day Week".split(" "));
  const names = [...new Set([...scenario.matchAll(/\b[A-Z][a-z]{2,}\b/g)].map((m) => m[0]))].filter((n) => !common.has(n));
  const inDemo = names.filter((n) => demoSrc.includes(n));
  check(demoFiles.length > 0 && inDemo.length >= 3, "The demo uses the scenario's names", inDemo.slice(0, 8).join(", ") || "none found");
  check(demoFiles.length > 0 && !/Math\.random\(/.test(demoSrc), "The demo is repeatable (no Math.random)");
}

// 3. Tests, screens, contract, look, listings
check(tests.length > 0, "Unit tests in src/", `${tests.length} test files`);
check(/from ["']fast-check["']/.test(testSrc), "Property tests with fast-check");
const quality = JSON.parse(read(join(dir, "quality.json")) ?? "{}");
const states = quality.states ?? [];
check(states.length >= 5, "quality.json lists five or more states", `${states.length}`);
check(states.some((s) => /demo/.test(`${s.name} ${s.hash}`)), "quality.json includes a demo state");
check(states.some((s) => /error|broken|missing|fail|offline|not-found/.test(s.name)), "quality.json includes an error state");
// Gate 8: designed like a studio made it (docs/design-standard.md). CI finds the evidence; the
// separate design reviewer decides, and can fail the site on design alone.
const designed = date >= DESIGN_BAR || hasHeading(design, /design brief/);
if (designed) {
  const g8 = (cond, what, detail = "") => check(cond, `Gate 8: ${what}`, detail);
  for (const [re, name] of [[/design brief/, "Design brief"], [/^references/, "References"], [/art direction/, "Art direction"], [/design system/, "Design system"], [/key screens/, "Key screens"], [/^motion/, "Motion"], [/^imagery/, "Imagery"]]) {
    g8(hasHeading(design, re), `DESIGN.md has "${name}"`);
  }
  const refLinks = links(section(design, /^references/));
  g8(refLinks.length >= 6, 'DESIGN.md "References" links six or more visual references', `${refLinks.length} links`);
  let photos = [];
  try { photos = JSON.parse(read(join(dir, "photos.json")) ?? "[]"); } catch { photos = null; }
  const illustrated = /illustration/i.test(section(design, /^imagery/) ?? "") && !photos?.length;
  if (illustrated) warn("Gate 8: no photos.json; DESIGN.md \"Imagery\" says the site is illustrated, which the design reviewer must accept");
  else {
    g8(Array.isArray(photos) && photos.length >= 2, "photos.json lists two or more licensed photos", Array.isArray(photos) ? `${photos.length}` : "missing or not JSON");
    const bad = (photos ?? []).filter((p) => !["pexels", "unsplash"].includes(p.source) || !p.photographer || !p.page || !p.licence || !p.alt).map((p) => p.name ?? "?");
    g8(Array.isArray(photos) && bad.length === 0, "every photo is from Pexels or Unsplash with its photographer, page, licence and alt text", bad.join(", "));
    g8(existsSync(join(dir, "public", "photos", "CREDITS.md")), "public/photos/CREDITS.md credits the photographers");
    const fetched = (photos ?? []).filter((p) => existsSync(join(dir, "public", "photos")) && readdirSync(join(dir, "public", "photos")).some((f) => f.startsWith(`${p.name}-`) && /\.(avif|webp)$/.test(f)));
    g8(photos?.length && fetched.length === photos.length, 'the photos are fetched and encoded (run "Fetch photos")', `${fetched.length} of ${photos?.length ?? 0}`);
    g8((photos ?? []).some((p) => src.includes(`"${p.name}"`)), "the photos are used in src/");
  }
  const tokens = read(join(dir, "src", "tokens.css")) ?? "";
  g8(/--dur-/.test(tokens) && /--ease-/.test(tokens), "src/tokens.css has motion tokens (--dur-*, --ease-*)");
  g8(/prefers-reduced-motion/.test(src), "src/ handles prefers-reduced-motion");
  g8(/@keyframes/.test(src) && /(IntersectionObserver|animation-timeline|\.animate\()/.test(src), "src/ has entrance animation and scroll or state motion");
  g8(states.some((s) => s.motion), 'quality.json marks a state "motion": true for the filmstrip');
  // Stock AI design habits (design-standard.md 2.5) that a script can see; the reviewer checks the rest.
  const tsSrc = srcFiles.filter((f) => f.endsWith(".ts")).map((f) => read(f) ?? "").join("\n");
  const emHeads = [];
  for (const m of tsSrc.matchAll(/h\("(h[1-3])[^"]*"/g)) {
    const rest = tsSrc.slice(m.index + m[0].length, m.index + 400);
    const end = rest.search(/h\("(p|div|ol|ul|section|figure|h[1-3])\b/);
    const head = end >= 0 ? rest.slice(0, end) : rest;
    if (/h\("(em|i)\b/.test(head)) emHeads.push(head.replace(/\s+/g, " ").slice(0, 60));
  }
  g8(emHeads.length === 0, "no italic emphasis inside a headline (design-standard.md 2.5)", emHeads.slice(0, 3).join(" | "));
  const eyebrows = [...tsSrc.matchAll(/h\("[a-z0-9]*\.(eyebrow|kicker)\b/g)].length;
  g8(eyebrows === 0, "no eyebrow or kicker labels over headings (design-standard.md 2.5)", eyebrows ? `${eyebrows} found` : "");
  const bold = section(design, /art direction/) ?? "";
  g8(/the bold move/i.test(bold), 'DESIGN.md "Art direction" names "The bold move" (design-standard.md 2.6)');
  const dashLines = tsSrc.split("\n").filter((l) => !l.trim().startsWith("//") && !l.trim().startsWith("*") && /["'`][^"'`]*—/.test(l));
  g8(dashLines.length === 0, "no em dashes in the page's words (design-standard.md 2.5)", dashLines.slice(0, 2).map((l) => l.trim().slice(0, 60)).join(" | "));
  const dr = section(review, /design review/);
  g8(dr, 'REVIEW.md has "Design review"');
  const dv = firstVerdict(dr);
  g8(dv?.startsWith("pass"), 'the newest design review says "Verdict: pass"', dv ? `verdict: ${dv}` : "no design review yet");
  for (const c of ["concept and art direction", "composition and layout", "typography", "colour and tone", "imagery", "motion", "craft and polish", "distinctiveness"]) {
    const line = (dr ?? "").split("\n").find((l) => l.toLowerCase().startsWith(`| ${c}`));
    const score = line ? Number(line.split("|")[2]?.trim()) : NaN;
    g8(score >= 4 && score <= 5, `Design score for ${c} is 4 or 5`, Number.isNaN(score) ? "missing" : `scored ${score}`);
  }
}
if (contracts.length) {
  check(walk(join(dir, "contracts", "test")).some((f) => f.endsWith(".t.sol")), "Contract has Foundry tests");
  check(!/onlyOwner|selfdestruct|Ownable/.test(contractSrc), "Contract has no owner powers");
}
const lookText = src + (read(join(dir, "index.html")) ?? "") + (read(join(dir, "package.json")) ?? "");
check(!/fontsource\/unbounded|font-family[^;]*unbounded|["']unbounded["']/i.test(lookText), "No Unbounded font");
check(label && (read(join(root, "README.md")) ?? "").includes(label), "README row links the site");
check(label && ecosystem.includes(`\`${label}\``), "ECOSYSTEM.md row for the site");

// Report
const failed = rows.filter((r) => !r.ok);
const md = [
  `### Bar check for ${app}`,
  "",
  (failed.length ? `**${failed.length} of ${rows.length} checks failed.** See docs/archive/RECIPE-2026-12-20.md, "The gates" and "The bar, made concrete".` : `All ${rows.length} checks passed.`) +
    (rows.some((r) => r.warn) ? ` ${rows.filter((r) => r.warn).length} would fail under the bar from ${NEW_BAR}.` : "") +
    (gated ? " These checks find the evidence for each gate; whether a gate passes is the independent reviewer's call." : ""),
  "",
  "| | Check | Detail |",
  "|---|---|---|",
  ...[...rows.filter((r) => r.what.startsWith("Gate ")), ...rows.filter((r) => !r.what.startsWith("Gate "))].map((r) => `| ${r.warn ? "⚠️" : r.ok ? "✅" : "❌"} | ${r.what} | ${r.detail} |`),
  "",
].join("\n");
console.log(md);
if (out) writeFileSync(out, md);
process.exit(failed.length ? 1 : 0);
