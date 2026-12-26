// Bundles the chat worker (src/worker/main.ts) into dist-worker/worker.js.
// The Polkadot app reads worker code as Latin-1, so the bundle must be ASCII. The check below fails
// the build on any other byte.

import { build } from "esbuild";
import { existsSync, mkdirSync, readFileSync } from "node:fs";

// The room icon goes in as hex. The host takes an inline image of at most 64 KiB.
const iconFile = ["icon.png", "public/icon.png"].find((p) => existsSync(p));
const png = iconFile ? readFileSync(iconFile) : null;
const icon = png && png.length <= 64 * 1024 ? `0x${png.toString("hex")}` : "";
if (!icon) console.warn(`build-worker: no room icon (${iconFile ? `${iconFile} is over 64 KiB` : "no icon.png"})`);

mkdirSync("dist-worker", { recursive: true });
await build({
  entryPoints: ["src/worker/main.ts"],
  outfile: "dist-worker/worker.js",
  bundle: true,
  format: "esm",
  platform: "browser",
  target: "es2022",
  minify: true,
  charset: "ascii",
  legalComments: "none",
  define: { __ROOM_ICON__: JSON.stringify(icon), __BUILD__: JSON.stringify(new Date().toISOString().slice(5, 16).replace("T", " ")) },
  logLevel: "warning",
});

const out = readFileSync("dist-worker/worker.js");
const bad = out.findIndex((b) => b > 127);
if (bad >= 0) throw new Error(`build-worker: non-ASCII byte at ${bad}: ${JSON.stringify(out.subarray(Math.max(0, bad - 80), bad + 40).toString("utf8"))}`);
console.log(`worker.js: ${(out.length / 1024).toFixed(1)} KiB, ASCII`);
