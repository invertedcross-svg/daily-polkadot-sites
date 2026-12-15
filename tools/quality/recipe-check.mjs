// The bar check from RECIPE.md ("The bar, made concrete" and section 7).
// Reads an app folder and fails when a required write-up is missing, a score is under 4, or a
// claim in site.json "bar" has no matching code. No dependencies; prints a Markdown report.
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

// Sites before the recipe's bar are not held to it.
const date = app.slice(0, 10);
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
for (const [re, name] of [[/toy test/, "Toy tests"], [/minimum/, "Minimums"], [/invariant/, "Invariants"], [/must/, "Musts"], [/stack depth/, "Stack depth"], [/score/, "Scores"], [/polish/, "Polish"], [/adversarial/, "Adversarial"], [/untested/, "Untested"]]) {
  check(hasHeading(review, re), `REVIEW.md has "${name}"`);
}
const criteria = ["product clarity", "visual craft", "interaction quality", "accessibility", "performance", "robustness", "depth of polkadot use", "app integration"];
for (const c of criteria) {
  const line = (review ?? "").split("\n").find((l) => l.toLowerCase().startsWith(`| ${c}`));
  const score = line ? Number(line.split("|")[2]?.trim()) : NaN;
  const ok = score >= 4 && score <= 5;
  const detail = Number.isNaN(score) ? "missing" : `scored ${score}`;
  if (!ok && c === "app integration" && date < NEW_BAR) warn(`Score for ${c} is 4 or 5 (from ${NEW_BAR})`, detail);
  else check(ok, `Score for ${c} is 4 or 5`, detail);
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
  bulletin: () => /product-sdk-cloud-storage/.test(src) && both(/\.store\(/, /fetchBytes|\.fetch\(/),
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
  const needsChat = depth.includes("multiparty") || depth.includes("realtime") || /deadline|turn|approv|pay/i.test(product ?? "");
  const reason = typeof bar.noChat === "string" && bar.noChat.trim().length >= 20;
  if (needsChat) check(caps.includes("chat") || reason, "Product chat for a group, deadline, approval or payment", caps.includes("chat") ? "" : reason ? `reason given: ${bar.noChat}` : "add a chat worker (section 4c) or bar.noChat with the reason");
  const surfaces = ["notifications", "pocket", "payments", "contacts", "username", "trusted-products"].filter((c) => caps.includes(c));
  check(surfaces.length >= 2, "Two or more other app surfaces", surfaces.join(", ") || "none");
}
if (/kind:\s*["']worker["']/.test(deployConfig)) {
  check(pkg.scripts?.["build:worker"], "Worker has a build:worker script");
  check(walk(join(dir, "src", "worker")).some((f) => /\.test\.(ts|mjs|js)$/.test(f)), "Worker's event-to-message logic has tests");
}

// 3. Tests, screens, contract, look, listings
check(tests.length > 0, "Unit tests in src/", `${tests.length} test files`);
check(/from ["']fast-check["']/.test(testSrc), "Property tests with fast-check");
const quality = JSON.parse(read(join(dir, "quality.json")) ?? "{}");
const states = quality.states ?? [];
check(states.length >= 5, "quality.json lists five or more states", `${states.length}`);
check(states.some((s) => /demo/.test(`${s.name} ${s.hash}`)), "quality.json includes a demo state");
check(states.some((s) => /error|broken|missing|fail|offline|not-found/.test(s.name)), "quality.json includes an error state");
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
  (failed.length ? `**${failed.length} of ${rows.length} checks failed.** See RECIPE.md, "The bar, made concrete".` : `All ${rows.length} checks passed.`) +
    (rows.some((r) => r.warn) ? ` ${rows.filter((r) => r.warn).length} would fail under the bar from ${NEW_BAR}.` : ""),
  "",
  "| | Check | Detail |",
  "|---|---|---|",
  ...rows.map((r) => `| ${r.warn ? "⚠️" : r.ok ? "✅" : "❌"} | ${r.what} | ${r.detail} |`),
  "",
].join("\n");
console.log(md);
if (out) writeFileSync(out, md);
process.exit(failed.length ? 1 : 0);
