// What the fresh reviewers of stage 6 are handed, written beside the screenshots every time the
// results are made, because that folder is emptied on each run:
//   critic-rows.md       the rows of design/tells.md only a person can judge (design critic)
//   product-sections.md  PRODUCT.md's Person, Problem, Today and Scenario (product reviewer)
// Usage: node tools/recipe/inputs.mjs apps/<dir> [<out-dir>]
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");

export function criticRows(tells) {
  return tells.split("\n").filter((l) => /\|\s*critic\s*\|\s*$/.test(l)).join("\n") + "\n";
}

export function productSections(md, want = ["person", "problem", "today", "scenario"]) {
  const heads = [...md.matchAll(/^## (.+)$/gm)].map((m) => ({ at: m.index, name: m[1].trim() }));
  return heads.map((h, i) => (want.includes(h.name.split(/\s+/)[0].toLowerCase()) ? md.slice(h.at, heads[i + 1]?.at ?? md.length).trimEnd() : null)).filter(Boolean).join("\n\n") + "\n";
}

export function writeInputs(appDir, outDir = path.join(appDir, ".quality")) {
  const made = [];
  fs.mkdirSync(outDir, { recursive: true });
  const tells = path.join(root, "design", "tells.md");
  if (fs.existsSync(tells)) { fs.writeFileSync(path.join(outDir, "critic-rows.md"), criticRows(fs.readFileSync(tells, "utf8"))); made.push("critic-rows.md"); }
  const product = path.join(appDir, "PRODUCT.md");
  if (fs.existsSync(product)) { fs.writeFileSync(path.join(outDir, "product-sections.md"), productSections(fs.readFileSync(product, "utf8"))); made.push("product-sections.md"); }
  return made;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [appDir, outDir] = process.argv.slice(2);
  if (!appDir) { console.error("Usage: inputs.mjs apps/<dir> [<out-dir>]"); process.exit(2); }
  console.log(`reviewer inputs: ${writeInputs(appDir, outDir).join(", ") || "none"}`);
}
