// Bundles the product chat worker (src/worker/main.ts) into dist-worker/worker.js.
//
// The Polkadot app reads worker code as Latin-1, so the bundle is ASCII only (checked below).
// On 12 Dec 2026, build 1100 of the Android app expected a chat room's `icon` as an optional
// string and a two-field room `config`, while @parity/truapi 0.33.0 (inside host 0.37.2) sends a
// string and three fields (RECIPE.md section 4c). This plugin swaps that one codec at bundle
// time and fails loudly if the SDK's line ever changes, so we notice when it's no longer needed.
// Adapted from Reserved's build-worker.mjs.

import { build } from "esbuild";
import { existsSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";

// For the SDK's room shape only: a room's icon as a data: URL of 64 KiB or less. Android build
// 1100's shape gets no icon (see src/worker/main.ts), so a missing icon file only empties this.
const iconFile = ["public/icon.png", "icon.png"].find((p) => existsSync(p));
const png = iconFile ? readFileSync(iconFile) : null;
const ICON = png && png.length <= 48 * 1024 ? "data:image/png;base64," + png.toString("base64") : "";
if (!ICON) console.warn(`build-worker: no room icon for the SDK's room shape (${iconFile ? `${iconFile} is over 48 KiB` : "no icon.png found"}); Android build 1100 needs none`);

const OLD = "export const HostChatCreateRoomRequest = S.lazy(() => S.Struct({ roomIdSource: S.str, name: S.str, icon: S.str, config: ChatRoomConfig }));";
// Both shapes go in, and the worker picks one at run time (globalThis.__theUsualRoomCodec), because a
// newer app build may want the SDK's shape back. `S.lazy` caches its first answer, so the switch is a
// hand-made codec: scale-ts reads a codec as [enc, dec] and as { enc, dec }.
const NEW = [
  "const __roomAndroid = S.Struct({ roomIdSource: S.str, name: S.str, icon: S.Option(S.str), config: S.Struct({ productSource: S.bool, reactionDetails: S.bool }) });",
  "let __roomSdk;",
  "const __roomPick = () => (globalThis.__theUsualRoomCodec === 'sdk' ? (__roomSdk ??= S.Struct({ roomIdSource: S.str, name: S.str, icon: S.str, config: ChatRoomConfig })) : __roomAndroid);",
  "const __roomEnc = (v) => __roomPick().enc(v);",
  "const __roomDec = (b) => __roomPick().dec(b);",
  "export const HostChatCreateRoomRequest = Object.assign([__roomEnc, __roomDec], { enc: __roomEnc, dec: __roomDec });",
].join("\n");

let swapped = 0;
const roomCodec = {
  name: "room-codec-for-android-1100",
  setup(b) {
    b.onLoad({ filter: /@parity[\\/]truapi[\\/]dist[\\/]generated[\\/]types\.js$/ }, (args) => {
      const src = readFileSync(args.path, "utf8");
      if (!src.includes(OLD)) throw new Error(`build-worker: the room codec in ${args.path} changed; check whether the Android swap is still needed`);
      swapped++;
      return { contents: src.replace(OLD, NEW), loader: "js" };
    });
  },
};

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
  plugins: [roomCodec],
  define: { __ROOM_ICON__: JSON.stringify(ICON), __BUILD__: JSON.stringify(new Date().toISOString().slice(5, 16).replace("T", " ")) },
  logLevel: "warning",
});
if (swapped === 0) throw new Error("build-worker: the truapi types file wasn't bundled, so the room codec wasn't swapped");

const out = readFileSync("dist-worker/worker.js");
const bad = out.findIndex((b) => b > 127);
if (bad >= 0) throw new Error(`build-worker: non-ASCII byte at ${bad}: ${JSON.stringify(out.subarray(Math.max(0, bad - 80), bad + 40).toString("utf8"))}`);
writeFileSync("dist-worker/worker.js", out);
console.log(`worker.js: ${(out.length / 1024).toFixed(1)} KiB, ASCII, room codec switchable`);
