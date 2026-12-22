// Brings the latest "Quality checks" results for an app onto this machine: screenshots, page dumps
// and reports from the shots/<app> branch into apps/<dir>/.quality/, then runs the four design
// checks on them so the reports match the code you have checked out.
//   node tools/recipe/shots.mjs apps/<dir>
// Zero dependencies. Needs git and network access to GitHub.
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const appArg = process.argv[2];
if (!appArg || !fs.existsSync(path.join(appArg, "site.json"))) { console.error("Usage: shots.mjs apps/<dir>"); process.exit(2); }
const appDir = path.resolve(appArg), app = path.basename(appDir), out = path.join(appDir, ".quality");
const sh = (cmd, argv, opts = {}) => spawnSync(cmd, argv, { encoding: "utf8", cwd: ROOT, ...opts });

const fetch = sh("git", ["fetch", "--quiet", "--force", "origin", `shots/${app}`]);
if (fetch.status !== 0) { console.error(`No shots/${app} branch yet. "Quality checks" has not finished for this app, or it failed before screenshots: read the job log (recipe/ref/environment.md).\n${fetch.stderr.trim()}`); process.exit(1); }
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });
const tar = spawnSync("sh", ["-c", `git archive FETCH_HEAD | tar x -C "${out}"`], { cwd: ROOT, encoding: "utf8" });
if (tar.status !== 0) { console.error(`Could not unpack shots/${app}: ${tar.stderr}`); process.exit(1); }

const readme = fs.existsSync(path.join(out, "README.md")) ? fs.readFileSync(path.join(out, "README.md"), "utf8").trim() : "";
const sha = readme.match(/from ([0-9a-f]{40})/)?.[1];
console.log(readme || `Fetched shots/${app}.`);
if (sha) {
  const known = sh("git", ["cat-file", "-e", `${sha}^{commit}`]).status === 0;
  const changed = !known || sh("git", ["diff", "--quiet", sha, "HEAD", "--", ...["src", "public", "index.html", "quality.json", "package.json"].map((f) => path.join(appDir, f))]).status !== 0;
  if (changed) console.log(`\nThese results are for ${sha.slice(0, 7)}, and the app's files have changed since. Either the run for your newest push is still going, or it failed before screenshots: read the job log.`);
}

for (const lint of ["sameness", "tells", "type", "copy"]) {
  const file = path.join(ROOT, "tools", "quality", `${lint}.mjs`);
  if (!fs.existsSync(file) || !fs.existsSync(path.join(out, "dom"))) continue;
  sh(process.execPath, [file, appDir, out]);
  const md = path.join(out, "lint", `${lint}.md`);
  if (fs.existsSync(md)) console.log(`  ${lint}: ${fs.readFileSync(md, "utf8").split("\n").filter((l) => l.trim()).slice(0, 2).join(" ").replace(/[#*]/g, "").trim().slice(0, 200)}`);
}
sh(process.execPath, [path.join(ROOT, "tools", "recipe", "inputs.mjs"), appDir, out]);
const shots = fs.readdirSync(out).filter((f) => f.endsWith(".png"));
console.log(`\n${shots.length} screenshots in ${path.relative(ROOT, out)}/. Look at the phone ones first, then read ${path.relative(ROOT, out)}/report.md and lint/*.md.`);
