// The exit check for each stage of RECIPE.md. It looks for evidence: files, measurements, verdicts.
// It cannot tell whether a product is good. The fresh reviewers do that; this confirms they ran.
//
//   node tools/recipe/check.mjs apps/<dir>            every stage, and where you are
//   node tools/recipe/check.mjs apps/<dir> <stage>    one stage; exit 1 if it fails
//   options: --out <dir>   where CI results are (default apps/<dir>/.quality)
//
// Stages: orient, pitch, direction, first-screen, build, copy, critique, ship, retro.
// Zero dependencies. Runs on the cloud computer.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const args = process.argv.slice(2);
const flag = (n) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : null; };
const pos = args.filter((a, i) => !a.startsWith("--") && args[i - 1] !== "--out");
const appDir = pos[0] && path.resolve(pos[0]);
const only = pos[1];
const STAGES = ["orient", "pitch", "direction", "first-screen", "build", "copy", "critique", "ship", "retro"];
if (!appDir || (only && !STAGES.includes(only))) { console.error(`Usage: check.mjs apps/<dir> [${STAGES.join(" | ")}] [--out <dir>]`); process.exit(2); }
const app = path.basename(appDir);
const outDir = path.resolve(flag("--out") ?? path.join(appDir, ".quality"));

// ---------- helpers ----------
const A = (...p) => path.join(appDir, ...p);
const R = (...p) => path.join(ROOT, ...p);
const read = (f) => (fs.existsSync(f) ? fs.readFileSync(f, "utf8") : null);
const json = (f) => { const t = read(f); if (t == null) return null; try { return JSON.parse(t); } catch { return undefined; } };
const words = (t) => (t ?? "").replace(/```[\s\S]*?```/g, " ").replace(/https?:\/\/\S+/g, " ").split(/\s+/).filter((w) => /[A-Za-z0-9]/.test(w)).length;
const h2s = (md) => (md ?? "").split("\n").filter((l) => /^##\s/.test(l)).map((l) => l.replace(/^##\s+/, "").trim());
function section(md, name) {
  const lines = (md ?? "").split("\n");
  const i = lines.findIndex((l) => /^##\s/.test(l) && l.replace(/^##\s+/, "").trim().toLowerCase() === name.toLowerCase());
  if (i < 0) return null;
  const end = lines.findIndex((l, j) => j > i && /^##\s/.test(l));
  return lines.slice(i + 1, end < 0 ? undefined : end).join("\n");
}
function walk(p, acc = []) {
  if (!fs.existsSync(p)) return acc;
  for (const n of fs.readdirSync(p)) {
    if (n === "node_modules" || n === "dist" || n === "dist-worker" || n === "lib" || n.startsWith(".")) continue;
    const f = path.join(p, n);
    if (fs.statSync(f).isDirectory()) walk(f, acc); else acc.push(f);
  }
  return acc;
}
const budgets = json(R("design", "budgets.json")) ?? { copy: {} };
const budget = (k, d) => budgets.copy?.[k]?.value ?? d;
const run = (script, argv) => spawnSync(process.execPath, [R(script), ...argv], { encoding: "utf8", cwd: ROOT });
// The newest round of a review: name.md, name-2.md, name-3.md
function rounds(name) {
  const dir = A("reviews");
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter((f) => new RegExp(`^${name}(-\\d+)?\\.md$`).test(f)).sort((a, b) => (Number(a.match(/-(\d+)/)?.[1] ?? 1)) - (Number(b.match(/-(\d+)/)?.[1] ?? 1)));
}
// Reads a reviewer's closing lines. Reviewers are told to write plain text, and still add bold, a
// "/5" or a full stop now and then, so those are tolerated: the reply is pasted unedited.
function verdict(md) {
  const lines = (md ?? "").replace(/[*`_]/g, "").split("\n").map((l) => l.trim());
  const vLine = lines.filter((l) => /^Verdict\b[^:]*:/i.test(l)).pop() ?? "";
  const word = vLine.replace(/^Verdict\b[^:]*:/i, "").trim().toLowerCase().match(/\b(pass|rework|build|kill)\b/)?.[1] ?? null;
  const scoreLine = lines.filter((l) => /^Scores:/i.test(l)).pop() ?? "";
  const scores = [...scoreLine.replace(/^Scores:/i, "").matchAll(/([a-z][a-z ]*?)\s*:?\s+(\d)(?:\s*\/\s*5)?(?=\s*(?:[,;.]|$))/gi)].map((m) => ({ name: m[1].trim(), n: Number(m[2]) }));
  const hard = (lines.filter((l) => /^Hard fails:/i.test(l)).pop() ?? "").replace(/^Hard fails:\s*/i, "").replace(/\.$/, "").trim();
  return { verdict: word, scores, hard };
}
// A round counts only when its file holds a verdict and the full set of scores.
const judged = (file, dims) => { const v = verdict(read(file)); return v.verdict && v.scores.length >= dims ? v : null; };

const CAPABILITIES = ["contract", "signer", "statement-store", "bulletin", "host-storage", "notifications", "encryption", "personhood", "username", "open-site", "chat", "payments", "pocket", "contacts", "trusted-products", "theme", "assets"];
const SURFACES = ["notifications", "pocket", "payments", "contacts", "username", "trusted-products"];

// Each stage returns rows: { ok, what, detail, note }
/** How many screens the reader's last line names: "Wrong guesses: 2 (Ask Devon), 6 (Try again)" is 2. */
export function wrongGuesses(reply) {
  const line = (String(reply).replace(/[*`_]/g, "").match(/^Wrong guesses:(.*)$/im) ?? [])[1] ?? "";
  if (/^\s*(none|0|no)\b/i.test(line)) return 0;
  return (line.replace(/\([^)]*\)/g, "").match(/\d+/g) ?? []).length;
}

const stages = {};
const row = (ok, what, detail = "") => ({ ok: !!ok, what, detail });
const note = (what, detail = "") => ({ ok: true, note: true, what, detail });

stages.orient = () => {
  const log = read(A("LOG.md"));
  return [row(log && /orient/i.test(log), "LOG.md has an orient line", log ? "" : "LOG.md is missing: recipe/1-pitch.md step 6 creates it")];
};

stages.pitch = () => {
  const out = [];
  const product = read(A("PRODUCT.md"));
  out.push(row(product, "PRODUCT.md exists"));
  const want = ["Person", "Problem", "Today", "Why this wins", "Shape", "Scenario", "Scope", "Stack"];
  const have = h2s(product).map((h) => h.toLowerCase());
  const missing = want.filter((w) => !have.includes(w.toLowerCase()));
  out.push(row(product && !missing.length, "PRODUCT.md has the eight headings", missing.length ? `missing: ${missing.join(", ")}` : ""));
  const cap = budget("product-words", 1200);
  out.push(row(product && words(product) <= cap, `PRODUCT.md is ${cap} words or fewer`, `${words(product)} words`));
  const links = [...(section(product, "Problem") ?? "").matchAll(/https?:\/\/[^\s)>\]]+/g)].length;
  out.push(row(links >= 5, `"Problem" quotes 5 or more complaints with links`, `${links} links`));
  const site = json(A("site.json"));
  out.push(row(site && site.name && site.displayName && site.description, "site.json has name, displayName and description"));
  const ideas = read(R("docs", "ideas.md")) ?? "";
  const retired = ideas.split("\n").filter((l) => /^\|\s*`[\w-]+`/.test(l) && /retired/i.test(l)).map((l) => l.match(/`([\w-]+)`/)[1]);
  const labels = new Set([...ideas.matchAll(/^\|\s*\d{4}-\d{2}-\d{2}\s*\|\s*`([\w-]+)`/gm)].map((m) => m[1]));
  const label = (site?.name ?? "").replace(/\.paseo$/, "");
  const shape = site?.originality?.shape;
  const shapes = ideas.split("\n").filter((l) => /^\|\s*`[\w-]+`\s*\|/.test(l)).map((l) => l.match(/`([\w-]+)`/)[1]);
  out.push(row(shape && shapes.includes(shape) && !retired.includes(shape), "site.json originality.shape is a shape from docs/ideas.md that is not retired", shape ? (shapes.includes(shape) ? shape : `"${shape}" has no row in the Shapes table: add one, or use ${shapes.filter((x) => !retired.includes(x)).join(", ")}`) : "missing"));
  const nearest = site?.originality?.nearest ?? [];
  out.push(row(nearest.length >= 3 && nearest.every((n) => labels.has(n)), "site.json originality.nearest names three earlier products from docs/ideas.md", nearest.join(", ") || "none"));
  const stack = site?.bar?.stack ?? [], chain = ["contracts", "assets", "identity", "statements", "bulletin", "xcm", "governance"];
  out.push(row(stack.length >= 4 && stack.includes("app") && stack.some((s) => chain.includes(s)), "site.json bar.stack has four or more areas, with a chain area and app", stack.join(", ") || "none"));
  out.push(row((site?.bar?.depth ?? []).length >= 2, "site.json bar.depth has two or more items", (site?.bar?.depth ?? []).join(", ") || "none"));
  // the build stage looks for each capability in the code; a misspelled id would only surface there
  const caps = site?.bar?.capabilities ?? [], unknown = caps.filter((c) => !CAPABILITIES.includes(c)), surfaces = caps.filter((c) => SURFACES.includes(c));
  out.push(row(caps.length && !unknown.length, "site.json bar.capabilities uses ids from recipe/ref/deploy.md", unknown.length ? `not an id: ${unknown.join(", ")}` : caps.join(", ") || "none"));
  out.push(row(caps.includes("chat") && surfaces.length >= 2, "bar.capabilities has chat and two more surfaces of the Polkadot app", `of ${SURFACES.join(", ")}: ${surfaces.join(", ") || "none"}`));
  out.push(row(label && labels.has(label), "docs/ideas.md has this product's row", label || "no name in site.json"));
  const r = rounds("pitch");
  const v = r.length ? verdict(read(A("reviews", r[r.length - 1]))) : null;
  const review = (r.length ? read(A("reviews", r[r.length - 1])) : "").replace(/[*`_]/g, "");
  const ranked = (review.split("\n").filter((l) => /^Ranking:/i.test(l.trim())).pop() ?? "").replace(/^Ranking:\s*/i, "").split(",")[0]?.trim() ?? "";
  const same = (a, b) => { const n = (x) => (x ?? "").toLowerCase().replace(/[^a-z0-9]/g, ""); return n(a) && n(b) && (n(a).includes(n(b)) || n(b).includes(n(a))); };
  if (r.length && ranked && !same(ranked, site?.displayName) && !same(ranked, label)) out.push(row(false, "the product being built is the one the pitch review ranked first", `ranked first: "${ranked}"; site.json displayName: "${site?.displayName ?? ""}". Keep the pitch's name, or build the one ranked first`));
  if (v?.verdict === "build") out.push(row(true, "the pitch review says build", r[r.length - 1]));
  else if (r.filter((f) => verdict(read(A("reviews", f))).verdict).length >= 2) out.push(note("two pitch reviews without build: going on with the best-ranked pitch", "say so in LOG.md and in the report"));
  else out.push(row(false, "reviews/pitch.md says Verdict: build", v ? `verdict: ${v.verdict}` : "no review yet: recipe/1-pitch.md step 3"));
  return out;
};

stages.direction = () => {
  const out = [];
  const v = run("tools/design/draw.mjs", ["verify", appDir]);
  out.push(row(v.status === 0, "direction.json holds one of the three dealt directions and is complete", (v.status === 0 ? v.stdout : v.stderr).trim().split("\n").slice(0, 12).join(" / ")));
  if (fs.existsSync(R("tools", "fonts", "fetch.mjs"))) {
    const f = run("tools/fonts/fetch.mjs", ["--check", appDir]);
    out.push(row(f.status === 0, "the contract's fonts are in the library and free to use", (f.stderr || f.stdout).trim().split("\n").slice(-4).join(" / ")));
  }
  return out;
};

// Run the four lints against some or all states and report each one's first line.
const firstState = () => (json(A("quality.json"))?.states?.[0]?.name ?? "start");
function freshness() {
  const readme = read(path.join(outDir, "README.md"));
  const sha = readme?.match(/from ([0-9a-f]{40})/)?.[1];
  if (!sha) return null; // made on this machine by local.mjs
  const head = spawnSync("git", ["rev-parse", "HEAD"], { encoding: "utf8", cwd: ROOT }).stdout.trim();
  if (spawnSync("git", ["cat-file", "-e", `${sha}^{commit}`], { cwd: ROOT }).status !== 0) return { sha, head, fresh: false };
  // fresh when nothing the page is built from changed between the screenshot commit and HEAD
  const changed = spawnSync("git", ["diff", "--quiet", sha, "HEAD", "--", ...["src", "public", "index.html", "quality.json", "package.json"].map((f) => path.join(appDir, f))], { cwd: ROOT }).status !== 0;
  return { sha, head, fresh: !changed };
}
function lints(names, { firstOnly = false } = {}) {
  const out = [];
  const dom = path.join(outDir, "dom");
  if (!fs.existsSync(dom)) return { rows: [row(false, "CI results are on this machine", `nothing in ${path.relative(ROOT, outDir)}: push, wait for "Quality checks", then run node tools/recipe/shots.mjs ${path.relative(ROOT, appDir)}`)], results: {} };
  const fr = freshness();
  if (fr && !fr.fresh) out.push(row(false, "CI results are for the newest commit", `results are for ${fr.sha.slice(0, 7)}, the app is at ${fr.head.slice(0, 7)}: fetch again, or the run failed before screenshots (read the job log)`));
  let target = outDir;
  if (firstOnly) {
    target = fs.mkdtempSync(path.join(os.tmpdir(), "first-"));
    fs.mkdirSync(path.join(target, "dom"));
    const first = firstState();
    const esc = first.replace(/[^\w-]/g, "\\$&");
    const mine = new RegExp(`^(${esc}-(phone|desktop)-(light|dark)|motion-${esc})\\.json$`);
    for (const f of fs.readdirSync(dom)) if (mine.test(f)) fs.copyFileSync(path.join(dom, f), path.join(target, "dom", f));
    if (!fs.readdirSync(path.join(target, "dom")).length) out.push(row(false, `the first state (${first}) has a page dump`, "check the first entry of quality.json states"));
  }
  const results = {};
  for (const n of names) {
    if (!fs.existsSync(R("tools", "quality", `${n}.mjs`))) { out.push(note(`${n} check is not installed`)); continue; }
    const r = run(`tools/quality/${n}.mjs`, [appDir, target, "--enforce"]);
    results[n] = json(path.join(target, "lint", `${n}.json`)) ?? {};
    const first = (read(path.join(target, "lint", `${n}.md`)) ?? r.stdout ?? "").split("\n").filter((l) => l.trim()).slice(0, 2).join(" ").replace(/[#*]/g, "").trim();
    let where = path.join(target, "lint", `${n}.md`);
    if (firstOnly && fs.existsSync(where)) { fs.mkdirSync(path.join(outDir, "lint"), { recursive: true }); fs.copyFileSync(where, path.join(outDir, "lint", `first-${n}.md`)); where = path.join(outDir, "lint", `first-${n}.md`); }
    out.push(row(r.status === 0, `${n} is clear${firstOnly ? " on the first screen" : ""}`, `${first.slice(0, 220)} (full report: ${path.relative(ROOT, where)})`));
  }
  return { rows: out, results };
}

stages["first-screen"] = () => {
  const { rows } = lints(["sameness", "tells", "type", "copy"], { firstOnly: true });
  const firstHash = json(A("quality.json"))?.states?.[0]?.hash ?? "";
  rows.push(row(firstHash === "", 'the first entry of quality.json "states" opens the bare address (hash "")', firstHash ? `it opens "${firstHash}": the first screen is what a person gets with no hash` : ""));
  const r = rounds("first-screen");
  const v = r.length ? verdict(read(A("reviews", r[r.length - 1]))) : null;
  const done = r.filter((f) => judged(A("reviews", f), 6)).length;
  if (v?.verdict === "pass" && v.scores.length >= 6 && v.scores.every((s) => s.n >= 4)) rows.push(row(true, "the first-screen critic says pass", `${r[r.length - 1]}: ${v.scores.map((s) => `${s.name} ${s.n}`).join(", ")}`));
  else if (done >= 3) rows.push(note("three rounds without a pass: going on with the best candidate", "say so in LOG.md and in the report"));
  else rows.push(row(false, "the newest reviews/first-screen*.md says Verdict: pass with all six scores at 4 or more", v ? `${r[r.length - 1]}: verdict ${v.verdict}; ${v.scores.length} of 6 scores read: ${v.scores.map((s) => `${s.name} ${s.n}`).join(", ")}; ${done} complete round${done === 1 ? "" : "s"} on file` : "no critic reply yet: recipe/3-first-screen.md step 9"));
  return rows;
};

stages.build = () => {
  const out = [];
  const report = json(path.join(outDir, "report.json"));
  if (!report) out.push(row(false, "the screenshot run finished", "no report.json: typecheck, tests or build failed in CI before screenshots, or results were not fetched"));
  else {
    const bad = report.filter((r) => r.overflow > 1 || r.errors.length || r.violations.some((v) => v.impact === "serious" || v.impact === "critical"));
    out.push(row(!bad.length, "no overflow, console error or serious accessibility finding in any state", bad.slice(0, 5).map((b) => `${b.state}/${b.size}/${b.scheme}`).join(", ")));
  }
  const forge = (read(path.join(outDir, "contracts.txt")) ?? "").trim();
  if (fs.existsSync(A("contracts", "test"))) out.push(forge === "success" ? row(true, "the contract tests passed in CI") : forge ? row(false, "the contract tests passed in CI", `the "contracts" job ended as ${forge}: read its log`) : note("contract test result not in the CI results", 'check that the "contracts" job of the run is green'));
  const q = json(A("quality.json")), states = q?.states ?? [];
  const has = (re) => states.some((s) => String(s.name).toLowerCase().split(/[-_]/).some((part) => re.test(part)));
  out.push(row(states.length >= 5, "quality.json lists five or more states", `${states.length}`));
  out.push(row(states.some((s) => s.motion), 'quality.json marks the core moment "motion": true'));
  out.push(row(has(/^(empty|blank|none|new)$/), "a state for empty", "give one state a name with the part empty, blank, none or new, such as list-empty"));
  out.push(row(has(/^(error|failed|refused|declined|offline|slow)$/), "a state for an error the person can recover from", "a name with the part error, failed, refused, declined, offline or slow"));
  out.push(row(has(/^(broken|missing|expired|old|late|closed|past)$/), "a state for a broken link or a passed deadline", "a name with the part broken, missing, expired, old, late, closed or past"));

  // Code evidence for the claims in site.json bar (recipe/ref/stack.md, "What CI looks for").
  const site = json(A("site.json")) ?? {}, bar = site.bar ?? {};
  const srcFiles = walk(A("src")).filter((f) => /\.(ts|tsx|js|mjs|css|html)$/.test(f));
  const src = srcFiles.map((f) => read(f)).join("\n");
  const contracts = walk(A("contracts")).filter((f) => f.endsWith(".sol") && !f.includes(`${path.sep}test${path.sep}`));
  const sol = contracts.map((f) => read(f)).join("\n");
  const tests = srcFiles.filter((f) => /\.test\.(ts|js|mjs)$/.test(f)), testSrc = tests.map((f) => read(f)).join("\n");
  const deploy = read(A("polkadot-app-deploy.config.ts")) ?? "";
  const both = (...res) => res.every((re) => re.test(src));
  const worker = /kind:\s*["']worker["']/.test(deploy);
  const stackEvidence = {
    contracts: () => contracts.length > 0 && /\berror\s+\w+/.test(sol) && walk(A("contracts", "test")).some((f) => f.endsWith(".t.sol")) && both(/Revive\.call/, /ReviveApi\.call/),
    assets: () => both(/tx\.(Assets|Nfts|ForeignAssets|Balances|NominationPools|Staking)\./, /query\.(Assets|Nfts|ForeignAssets|System|Balances|NominationPools|Staking)\./),
    identity: () => /readPersonhoodState|createRingVRFProof|personhoodStatus|personhoodInfoByProof|0a010000/.test(src + sol),
    statements: () => /product-sdk-statement-store|getStatementStore/.test(src) && both(/\.subscribe\(/, /\.(publish|submit)\(/),
    bulletin: () => /product-sdk-cloud-storage/.test(src) && both(/getPreimageManager/, /fetchBytes|\.fetch\(/) && !/\.store\([^)]*\)\s*\.send\(/.test(src),
    xcm: () => both(/XcmPallet|PolkadotXcm/, /DryRunApi|dry_run|dryRun/),
    governance: () => /Referenda|ConvictionVoting/.test(src),
    app: () => worker && /getChatManager/.test(src) && /getPaymentManager|getNotificationManager|getPocketManager|contacts\.pick|getHostLocalStorage|createAndSubmitTransaction/.test(src),
  };
  const depthEvidence = {
    algorithm: () => /from ["']fast-check["']/.test(testSrc),
    crypto: () => /crypto\.subtle|keccak|ecrecover|sha256|blake2|aes-gcm/i.test(src + sol),
    multiparty: () => contracts.length > 0 && /block\.timestamp/.test(sol) && (sol.match(/\berror\s+\w+/g) ?? []).length >= 5,
    realtime: () => /product-sdk-statement-store/.test(src),
    composition: () => Number(bar.tie?.level ?? 0) >= 3,
    storage: () => /product-sdk-cloud-storage/.test(src),
    identity: () => /product-sdk-individuality|createRingVRFProof|lookupUsername|personhood/i.test(src + sol),
    agent: () => /mandate|receipt/i.test(src + sol),
  };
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
    chat: () => /getChatManager|registerRoom/.test(src) && worker,
    payments: () => /getPaymentManager/.test(src),
    pocket: () => /getPocketManager/.test(src),
    contacts: () => /contacts\.pick/.test(src),
    "trusted-products": () => /trustedProducts/.test(deploy),
    theme: () => /getThemeProvider/.test(src),
    assets: () => /\btx\.(Assets|Nfts|ForeignAssets|Balances)\b/.test(src),
  };
  const caps = bar.capabilities ?? [];
  const capMissing = caps.filter((c) => !capabilityEvidence[c]?.());
  out.push(row(!capMissing.length, "every claimed capability is found in the code", capMissing.length ? `not found: ${capMissing.join(", ")} (ids: ${Object.keys(capabilityEvidence).join(", ")})` : caps.join(", ")));
  const surfaces = ["notifications", "pocket", "payments", "contacts", "username", "trusted-products"].filter((c) => caps.includes(c));
  out.push(row(caps.includes("chat") && surfaces.length >= 2, "the product chat plus two more app surfaces", `chat ${caps.includes("chat") ? "claimed" : "not claimed"}; surfaces: ${surfaces.join(", ") || "none"}`));
  const leftovers = ["src/chain/example.ts", "src/domain/example.ts", "contracts/Example.sol"].filter((f) => fs.existsSync(A(f)));
  out.push(row(!leftovers.length, "the starter's EXAMPLE files are replaced", leftovers.length ? `${leftovers.join(", ")}: starter/README.md, "You write these". Until they go, the claims below are met by the starter's code, not the product's` : ""));
  const deep = (bar.stack ?? []).filter((a) => stackEvidence[a]?.());
  const shallow = (bar.stack ?? []).filter((a) => !stackEvidence[a]?.());
  out.push(row(deep.length >= 4 && deep.includes("app") && !shallow.length, "every claimed stack area has both halves of its code", `found: ${deep.join(", ") || "none"}${shallow.length ? `; not found: ${shallow.join(", ")}` : ""}`));
  const depthMissing = (bar.depth ?? []).filter((d) => !depthEvidence[d]?.());
  out.push(row((bar.depth ?? []).length >= 2 && !depthMissing.length, "every claimed depth item is backed by code", depthMissing.length ? `not found: ${depthMissing.join(", ")}` : (bar.depth ?? []).join(", ")));
  out.push(row(tests.length > 0 && /from ["']fast-check["']/.test(testSrc), "unit tests and property tests in src/", `${tests.length} test files`));
  if (worker) out.push(row(walk(A("src", "worker")).some((f) => /\.test\.(ts|mjs|js)$/.test(f)), "the chat worker's logic has tests"));
  if (worker) {
    const sample = read(A("src", "worker", "transcript.ts")) ?? "";
    const scripts = JSON.parse(read(A("package.json")) ?? "{}").scripts ?? {};
    out.push(row(Boolean(scripts["chat-sample"]) && sample.length > 0 && !/^\/\/ EXAMPLE/.test(sample), "the chat's sample is written (src/worker/transcript.ts, run by \"chat-sample\")", !sample ? "missing: recipe/4-build.md step 5" : /^\/\/ EXAMPLE/.test(sample) ? "still the starter's example" : ""));
  }
  if (contracts.length) {
    out.push(row(walk(A("contracts", "test")).some((f) => f.endsWith(".t.sol")), "the contract has Foundry tests"));
    out.push(row(!/onlyOwner|selfdestruct|Ownable/.test(sol), "the contract has no owner powers"));
  }
  const demoFiles = srcFiles.filter((f) => /(^|[\\/])demo([\\/.])/.test(path.relative(appDir, f)) && !/\.test\./.test(f));
  const demoSrc = demoFiles.map((f) => read(f)).join("\n");
  const stop = new Set("The This That They Then When What With Without Each Every Monday Tuesday Wednesday Thursday Friday Saturday Sunday January February March April May June July August September October November December Polkadot Paseo".split(" "));
  const names = [...new Set([...(section(read(A("PRODUCT.md")), "Scenario") ?? "").matchAll(/\b[A-Z][a-z]{2,}\b/g)].map((m) => m[0]))].filter((n) => !stop.has(n));
  const inDemo = names.filter((n) => demoSrc.includes(n));
  out.push(row(demoFiles.length > 0 && inDemo.length >= 3, "the sample uses the scenario's names", inDemo.slice(0, 8).join(", ") || "none found in src/demo"));
  out.push(row(demoFiles.length > 0 && !/Math\.random\(/.test(demoSrc), "the sample is the same every time (no Math.random)"));
  out.push(row(/prefers-reduced-motion/.test(src), "src/ handles prefers-reduced-motion"));
  out.push(row(/data-content/.test(src), "sample rows and typed text are marked data-content"));

  const l = lints(["type", "sameness"]);
  out.push(...l.rows);
  const copy = run("tools/quality/copy.mjs", [appDir, outDir]);
  const tall = (json(path.join(outDir, "lint", "copy.json"))?.findings ?? []).filter((f) => f.rule === "page-height" && f.level === "block");
  if (copy.status != null && fs.existsSync(path.join(outDir, "dom"))) out.push(row(!tall.length, "no state is taller than its budget", tall.map((f) => `${f.where} ${f.measured}`).slice(0, 4).join(", ")));
  return out;
};

stages.copy = () => {
  const { rows, results } = lints(["copy"]);
  if (fs.existsSync(path.join(outDir, "dom")) && fs.existsSync(R("tools", "quality", "tells.mjs"))) {
    run("tools/quality/tells.mjs", [appDir, outDir]);
    const w = (json(path.join(outDir, "lint", "tells.json"))?.findings ?? []).filter((f) => /^W/.test(f.id ?? "") && f.level !== "note");
    const ids = [...new Set(w.map((f) => f.id))];
    rows.push(row(!ids.length, "no copy tells", ids.length ? `${ids.join(", ")}: see lint/tells.md` : ""));
  }
  void results;
  const reader = read(A("reviews", "reader.md")) ?? "";
  rows.push(row(/^Unneeded:/im.test(reader.replace(/[*`_]/g, "")) && words(reader) >= 30, "reviews/reader.md holds the fresh reader's reply, with its \"Unneeded:\" line", reader ? `${words(reader)} words` : "missing: recipe/5-copy.md step 7"));
  // Relabeled controls are guesses until someone new reads them: over three wrong guesses asks for a second reader.
  const guesses = wrongGuesses(reader);
  if (guesses > 3) {
    const second = read(A("reviews", "reader-2.md")) ?? "";
    rows.push(row(/^Unneeded:/im.test(second.replace(/[*`_]/g, "")) && words(second) >= 30, `the first reader was unsure on ${guesses} screens, so a second fresh reader read the fixed screens (reviews/reader-2.md)`, second ? `${words(second)} words, unsure on ${wrongGuesses(second)}` : "missing: recipe/5-copy.md step 7"));
  }
  return rows;
};

stages.critique = () => {
  const out = lints(["tells", "copy", "type", "sameness"]).rows;
  const finish = read(A("reviews", "finish.md"));
  out.push(row(/^Faults:\s*\d+/m.test(finish ?? ""), "the finish pass ran before the critic (reviews/finish.md)", finish ? (finish.match(/^Faults:.*$/m)?.[0] ?? "no \"Faults: N\" line") : "missing: recipe/6-critique.md step 4"));
  for (const [name, dims] of [["design", 10], ["product", 6]]) {
    const r = rounds(name);
    if (!r.length) { out.push(row(false, `reviews/${name}.md exists`, `recipe/6-critique.md`)); continue; }
    const v = verdict(read(A("reviews", r[r.length - 1])));
    const low = v.scores.filter((s) => s.n < 4);
    const passed = v.verdict === "pass" && v.scores.length >= dims && !low.length && /^none\b/i.test(v.hard || "none");
    const done = r.filter((f) => judged(A("reviews", f), dims)).length;
    if (passed) out.push(row(true, `the ${name} review says pass`, `${r[r.length - 1]}, round ${r.length}`));
    else if (done >= 3) out.push(note(`three ${name} reviews without a pass: shipping for review`, `lead the report with: ${low.map((s) => `${s.name} ${s.n}`).join(", ") || v.hard || v.verdict}`));
    else out.push(row(false, `the newest ${name} review says pass, every score 4 or more, no hard fail`, `${r[r.length - 1]}: verdict ${v.verdict}; ${v.scores.length} of ${dims} scores read${low.length ? `; low: ${low.map((s) => `${s.name} ${s.n}`).join(", ")}` : ""}${v.hard && !/^none/i.test(v.hard) ? `; hard fails: ${v.hard}` : ""}`));
  }
  return out;
};

stages.ship = () => {
  const out = [];
  const readme = read(A("README.md"));
  const cap = budget("readme-words", 350);
  // Words a reader reads. A picture's description is for someone who cannot see it, and a cap
  // that counts it gets it cut short.
  const prose = (readme ?? "").replace(/<[^>]+>/g, " ").replace(/!\[[^\]]*\]\([^)]*\)/g, " ");
  out.push(row(readme && words(prose) <= cap, `the app README exists and is ${cap} words or fewer, pictures' descriptions aside`, readme ? `${words(prose)} words` : "missing"));
  const heroDir = A("public", "hero");
  const heroes = fs.existsSync(heroDir) ? fs.readdirSync(heroDir).filter((f) => /\.(png|jpe?g|webp|avif)$/i.test(f)) : [];
  out.push(row(heroes.some((f) => (readme ?? "").includes(`hero/${f}`)), "the app README shows a hero shot from public/hero/", heroes.join(", ") || "no hero images"));
  const review = read(A("REVIEW.md"));
  const want = ["Promises and their tests", "Not tested inside the Polkadot app", "Weak spots"];
  const miss = want.filter((w) => !h2s(review).map((h) => h.toLowerCase()).includes(w.toLowerCase()));
  out.push(row(review && !miss.length && words(review) <= 400, "REVIEW.md has its three headings in 400 words or fewer", review ? `${words(review)} words${miss.length ? `; missing: ${miss.join(", ")}` : ""}` : "missing"));
  const ledger = (read(R("design", "ledger.jsonl")) ?? "").split("\n").filter((l) => l.trim()).map((l) => JSON.parse(l));
  const line = ledger.find((e) => e.app === app);
  out.push(row(line?.measured && line.layout, "design/ledger.jsonl has this build, with its axes and measurements", line ? "" : `run node tools/quality/sameness.mjs ${path.relative(ROOT, appDir)} ${path.relative(ROOT, outDir)} --record`));
  out.push(row(fs.existsSync(R("design", "shots", `${app}.jpg`)), `design/shots/${app}.jpg exists`));
  const lib = json(R("design", "type", "library.json"));
  out.push(row(lib?.families?.some((f) => (f.used_by ?? []).some((u) => u.startsWith(`${app}:`))), "design/type/library.json records the fonts in used_by"));
  const site = json(A("site.json")) ?? {}, label = (site.name ?? "").replace(/\.paseo$/, "");
  out.push(row(label && (read(R("README.md")) ?? "").includes(`apps/${app}/README.md`), "the root README table links the app README"));
  out.push(row(label && (read(R("ECOSYSTEM.md")) ?? "").includes(`\`${label}\``), "ECOSYSTEM.md has the product's entry"));
  const proof = fs.existsSync(A("proof")) ? fs.readdirSync(A("proof")).filter((f) => /\.(png|jpe?g|webp|mp4|webm|mov)$/i.test(f)) : [];
  out.push(proof.length ? row(true, "a capture from inside the Polkadot app is in proof/", proof.join(", ")) : note("no capture from inside the Polkadot app yet", "ask the owner for one in the report"));
  return out;
};

stages.retro = () => {
  const out = [];
  const retro = read(A("RETRO.md"));
  const want = ["Caught late", "Rounds", "Deal", "Time"];
  const miss = want.filter((w) => !h2s(retro).map((h) => h.toLowerCase()).includes(w.toLowerCase()));
  out.push(row(retro && !miss.length, "RETRO.md has its four headings", retro ? (miss.length ? `missing: ${miss.join(", ")}` : "") : "missing"));
  out.push(row(retro && retro.split("\n").filter((l) => l.trim()).length <= 30, "RETRO.md is 30 lines or fewer", retro ? `${retro.split("\n").filter((l) => l.trim()).length} lines` : ""));
  const lateText = (section(retro, "Caught late") ?? "").split("\n").filter((l) => l.trim());
  out.push(row(lateText.length > 0 && lateText.every((l) => /^\s*[-*]\s+\S/.test(l)), '"Caught late" is a list: one "- " line each, or "- none"', lateText.length ? "" : "the section is empty"));
  const late = lateText.filter((l) => /^\s*[-*]\s+\S/.test(l) && !/^\s*[-*]\s+(none|nothing)\b/i.test(l)).length;
  const name = (json(A("site.json")) ?? {}).displayName ?? app;
  const proposals = (read(R("recipe", "proposals.md")) ?? "").split("\n").filter((l) => /^##\s/.test(l) && (l.includes(name) || l.includes(app))).length;
  out.push(row(proposals >= late, "recipe/proposals.md has an entry for each thing caught late", `${late} caught late, ${proposals} proposals naming ${name}`));
  return out;
};

// ---------- run ----------
const print = (name, rows) => {
  const failed = rows.filter((r) => !r.ok);
  console.log(`\n${failed.length ? "FAIL" : "pass"}  ${name}`);
  for (const r of rows) if (!r.ok || r.note || only) console.log(`  ${r.ok ? (r.note ? "note" : " ok ") : "FAIL"}  ${r.what}${r.detail ? `: ${r.detail}` : ""}`);
  return !failed.length;
};
if (only) {
  const ok = print(only, stages[only]());
  console.log(ok ? `\nStage "${only}" is done. Add a line to LOG.md and open the next stage.` : `\nStage "${only}" is not done. Fix the FAIL lines and run this again.`);
  process.exit(ok ? 0 : 1);
}
console.log(`Stages for ${app}`);
let next = null;
for (const s of STAGES) { const ok = print(s, stages[s]()); if (!ok && !next) next = s; }
console.log(next ? `\nYou are at: ${next} (recipe/${STAGES.indexOf(next)}-${next}.md)` : "\nEvery stage passes.");
