// Packs a folder of files and a picture as one parcel, the same way the page does when a maker posts.
//   node --experimental-transform-types art/seal.mjs <folder> <picture.webp> <out.parcel>
// The key comes from the file's name, so the sample is the same on every run. A real post draws it at random.
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { seal } from "../src/domain/parcel.ts";

const [folder, picture, out] = process.argv.slice(2);
const TERMS = "Use these in anything, sold or free. Don't sell the files by themselves.\n";
const files = readdirSync(folder).sort().map((name) => ({ name, bytes: new Uint8Array(readFileSync(join(folder, name))) }));
files.push({ name: "terms.txt", bytes: new TextEncoder().encode(TERMS) });
const { bytes, key } = await seal(`data:image/webp;base64,${readFileSync(picture).toString("base64")}`, files, (n) => createHash("sha512").update(`${basename(out)} ${n}`).digest().subarray(0, n));
writeFileSync(out, bytes);
console.log(JSON.stringify({ out: basename(out), key, files: files.length, size: bytes.length }));
