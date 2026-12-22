// Run the whole quality pass for one app on this machine: build, preview, screenshots, axe, the
// page probe, then every lint script that exists. Needs a browser that Playwright can drive, so it
// is for a laptop; the cloud builder gets the same output from the "Quality checks" workflow and
// the shots/<app> branch.
// Usage: node tools/quality/local.mjs apps/<dir> [--no-build] [--out <dir>] [--only <state,state>]
// --only shoots just those states into <out>/only/, runs tells, copy and type on them and leaves the full
// results alone: a look after a fix, at about 15 seconds a state. The full pass is still the one that counts.
import fs from "node:fs";
import path from "node:path";
import net from "node:net";
import { spawn, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const appDir = args.find((a) => !a.startsWith("--"));
if (!appDir || !fs.existsSync(path.join(appDir, "package.json"))) { console.error("Usage: local.mjs apps/<dir> [--no-build] [--out <dir>] [--only <state,state>]"); process.exit(2); }
const flag = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : null; };
const only = flag("--only");
const outDir = path.resolve(flag("--out") ?? path.join(appDir, ".quality"), only ? "only" : "");
const run = (cmd, argv, cwd) => { const r = spawnSync(cmd, argv, { cwd, stdio: "inherit" }); if (r.status !== 0) { console.error(`${cmd} ${argv.join(" ")} failed in ${cwd}`); process.exit(r.status ?? 1); } };

if (!fs.existsSync(path.join(here, "node_modules"))) run("npm", ["install", "--no-audit", "--no-fund"], here);
// One run at a time for an app: two runs empty and fill the same folder, and both reports come out
// wrong without saying so (a builder's run and the supervisor's overlapped on 22 Dec 2026).
const lock = path.join(appDir, ".quality.lock");
const other = fs.existsSync(lock) ? Number(fs.readFileSync(lock, "utf8")) : 0;
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
if (other && other !== process.pid && alive(other)) { console.error(`Another run of local.mjs is at work on ${appDir} (process ${other}). Wait for it to finish.`); process.exit(3); }
fs.writeFileSync(lock, String(process.pid));
process.on("exit", () => { try { if (Number(fs.readFileSync(lock, "utf8")) === process.pid) fs.rmSync(lock); } catch { /* gone already */ } });
if (!args.includes("--no-build")) {
  if (fs.existsSync(path.join(appDir, "direction.json")) && fs.existsSync(path.join(here, "..", "fonts", "fetch.mjs"))) run("node", [path.join(here, "..", "fonts", "fetch.mjs"), appDir], process.cwd());
  if (!fs.existsSync(path.join(appDir, "node_modules"))) run("npm", ["ci", "--no-audit", "--no-fund"], appDir);
  run("npm", ["run", "build"], appDir);
}
const port = await new Promise((res) => { const s = net.createServer(); s.listen(0, () => { const p = s.address().port; s.close(() => res(p)); }); });
const preview = spawn("npx", ["vite", "preview", "--port", String(port), "--strictPort"], { cwd: appDir, stdio: "ignore" });
const stop = () => { try { preview.kill(); } catch { /* already gone */ } };
process.on("exit", stop);
let up = false;
for (let i = 0; i < 40 && !up; i++) { await new Promise((r) => setTimeout(r, 250)); up = await fetch(`http://localhost:${port}/`).then((r) => r.ok, () => false); }
if (!up) { console.error("vite preview did not start"); process.exit(1); }

fs.rmSync(outDir, { recursive: true, force: true });
const check = spawnSync("node", [path.join(here, "check.mjs"), `http://localhost:${port}`, appDir, outDir], { stdio: "inherit", env: { ...process.env, ...(only ? { QUALITY_ONLY: only } : {}) } });
stop();
let failed = check.status !== 0;
if (only) {
  // The three checks that read one screen at a time run on these states too, so a block shows now
  // and not after the next full run. Sameness needs the first screen, and the motion rules the
  // motion state: both wait for the full pass.
  for (const lint of ["tells.mjs", "copy.mjs", "type.mjs"]) {
    const r = spawnSync("node", [path.join(here, lint), appDir, outDir, "--enforce"], { stdio: "ignore" });
    if (r.status !== 0) { failed = true; console.log(`BLOCKED on these states: ${lint.replace(".mjs", "")} (${path.join(outDir, "lint", lint.replace(".mjs", ".md"))})`); }
  }
  console.log(`\nOnly ${only}: screenshots and three design checks in ${outDir}. The full pass is the one that counts.`);
  process.exit(failed ? 1 : 0);
}
for (const lint of ["tells.mjs", "copy.mjs", "type.mjs", "sameness.mjs"]) {
  const file = path.join(here, lint);
  if (!fs.existsSync(file)) continue;
  // --enforce: a blocked design check fails this run. Until 22 Dec 2026 it did not, and "exit 0"
  // was read as "all clear" with a blocked report sitting in lint/.
  const r = spawnSync("node", [file, appDir, outDir, "--enforce"], { stdio: "inherit" });
  if (r.status !== 0) { failed = true; console.log(`BLOCKED: ${lint.replace(".mjs", "")} (lint/${lint.replace(".mjs", ".md")})`); }
}
if (fs.existsSync(path.join(here, "contact.mjs"))) spawnSync("node", [path.join(here, "contact.mjs"), appDir, outDir], { stdio: "inherit" });
spawnSync("node", [path.join(here, "..", "recipe", "inputs.mjs"), appDir, outDir], { stdio: "inherit" });
// The chat played on the fakes by the product's own worker code, when the app has the script.
spawnSync("npm", ["run", "chat-sample", "--if-present", "--", path.join(outDir, "chat-transcript.md")], { cwd: appDir, stdio: "inherit" });
console.log(`\nOutput in ${outDir}`);
process.exit(failed ? 1 : 0);
