// Pictures made on the device: watermarked previews of the freelancer's images (so a preview
// is never the finished file), and the demo's sample artwork, drawn from fixed numbers.

import type { FileItem } from "../domain/bundle.ts";

const IMAGE = /^image\/(png|jpe?g|webp|gif|svg\+xml)$/;

/** A preview of one image: at most 720px, with "PROOF" printed across it, as JPEG. */
export async function watermark(f: File): Promise<FileItem | null> {
  if (!IMAGE.test(f.type)) return null;
  try {
    const bmp = await createImageBitmap(f);
    const scale = Math.min(1, 720 / Math.max(bmp.width, bmp.height));
    const w = Math.max(1, Math.round(bmp.width * scale)), hgt = Math.max(1, Math.round(bmp.height * scale));
    const c = document.createElement("canvas");
    c.width = w; c.height = hgt;
    const g = c.getContext("2d")!;
    g.fillStyle = "#fff"; g.fillRect(0, 0, w, hgt);
    g.drawImage(bmp, 0, 0, w, hgt);
    g.save();
    g.translate(w / 2, hgt / 2);
    g.rotate(-Math.PI / 7);
    g.font = `700 ${Math.round(Math.max(w, hgt) / 9)}px "Hanken Grotesk", sans-serif`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillStyle = "rgba(214, 0, 110, 0.32)";
    for (let y = -2; y <= 2; y++) g.fillText("PROOF · PROOF", 0, y * hgt * 0.32);
    g.restore();
    const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", 0.78));
    if (!blob) return null;
    return { name: f.name.replace(/\.[^.]+$/, "") + "-proof.jpg", type: "image/jpeg", bytes: new Uint8Array(await blob.arrayBuffer()) };
  } catch { return null; }
}

export async function readFile(f: File): Promise<FileItem> {
  return { name: f.name, type: f.type || "application/octet-stream", bytes: new Uint8Array(await f.arrayBuffer()) };
}

/** Logo concepts for Harbour Street Roasters: a bean in a harbour ring, set two ways. */
export function roasterLogo(concept: "A" | "B" | "C", warm = false, proof = true): string {
  const ink = concept === "A" ? "#1f2a44" : concept === "C" ? "#0f3b3a" : warm ? "#5a3522" : "#2b2b2b";
  const paper = concept === "A" ? "#f3efe6" : concept === "C" ? "#eef3f0" : warm ? "#f6ead9" : "#efefef";
  const accent = concept === "A" ? "#c8553d" : concept === "C" ? "#d08a3c" : warm ? "#b0703c" : "#8a8a8a";
  const word = concept !== "B"
    ? `<text x="200" y="300" text-anchor="middle" font-family="Georgia, serif" font-size="30" letter-spacing="2" fill="${ink}">HARBOUR STREET</text><text x="200" y="336" text-anchor="middle" font-family="Georgia, serif" font-size="16" letter-spacing="9" fill="${accent}">ROASTERS · TORONTO</text>`
    : `<text x="200" y="300" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-weight="700" font-size="34" fill="${ink}">harbour st.</text><text x="200" y="334" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-size="15" letter-spacing="6" fill="${accent}">COFFEE ROASTERS</text>`;
  const mark = concept !== "B"
    ? `<circle cx="200" cy="150" r="88" fill="none" stroke="${ink}" stroke-width="6"/><circle cx="200" cy="150" r="74" fill="none" stroke="${accent}" stroke-width="2" stroke-dasharray="4 7"/><ellipse cx="200" cy="150" rx="34" ry="48" fill="${ink}" transform="rotate(-24 200 150)"/><path d="M190 108 C 214 136, 186 164, 210 192" stroke="${paper}" stroke-width="5" fill="none"/><path d="M128 214 q 18 -10 36 0 t 36 0 t 36 0 t 36 0" stroke="${accent}" stroke-width="4" fill="none"/>`
    : `<rect x="128" y="78" width="144" height="144" rx="72" fill="${ink}"/><ellipse cx="200" cy="150" rx="30" ry="44" fill="${paper}" transform="rotate(18 200 150)"/><path d="M206 110 C 186 138, 214 164, 194 190" stroke="${ink}" stroke-width="5" fill="none"/><path d="M110 236 h180" stroke="${accent}" stroke-width="3"/>`;
  const stamp = proof ? `<g transform="rotate(-24 200 200)" fill="rgba(214,0,110,0.28)" font-family="Helvetica, Arial, sans-serif" font-weight="700" font-size="44" text-anchor="middle"><text x="200" y="120">PROOF · PROOF</text><text x="200" y="230">PROOF · PROOF</text><text x="200" y="340">PROOF · PROOF</text></g>` : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" width="400" height="400"><rect width="400" height="400" fill="${paper}"/>${mark}${word}${stamp}</svg>`;
}

/** A one-page colour guide for the roaster. */
export function colourGuide(warm: boolean, proof = true): string {
  const sw = warm ? ["#5a3522", "#b0703c", "#f6ead9", "#2b2b2b"] : ["#2b2b2b", "#8a8a8a", "#efefef", "#1f2a44"];
  const cells = sw.map((c, i) => `<rect x="${30 + i * 88}" y="120" width="76" height="160" fill="${c}" stroke="#0002"/><text x="${68 + i * 88}" y="306" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-size="13" fill="#333">${c.toUpperCase()}</text>`).join("");
  const stamp = proof ? `<text x="200" y="370" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-weight="700" font-size="28" fill="rgba(214,0,110,0.3)">PROOF</text>` : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" width="400" height="400"><rect width="400" height="400" fill="#fff"/><text x="30" y="70" font-family="Georgia, serif" font-size="26" fill="#222">Colour guide</text><text x="30" y="96" font-family="Helvetica, Arial, sans-serif" font-size="13" fill="#666">Harbour Street Roasters</text>${cells}${stamp}</svg>`;
}

/** A menu board for Pão Bakery. */
export function bakeryMenu(proof = true): string {
  const items = [["Pão de queijo", "3.5"], ["Pastel de nata", "4"], ["Sourdough loaf", "9"], ["Broa de milho", "6"], ["Cortado", "3.75"]];
  const rows = items.map(([n, p], i) => `<text x="44" y="${150 + i * 40}" font-family="Georgia, serif" font-size="20" fill="#3b2a1a">${n}</text><text x="356" y="${150 + i * 40}" text-anchor="end" font-family="Georgia, serif" font-size="20" fill="#3b2a1a">${p}</text>`).join("");
  const stamp = proof ? `<g transform="rotate(-24 200 200)" fill="rgba(214,0,110,0.28)" font-family="Helvetica, Arial, sans-serif" font-weight="700" font-size="44" text-anchor="middle"><text x="200" y="170">PROOF · PROOF</text><text x="200" y="300">PROOF · PROOF</text></g>` : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" width="400" height="400"><rect width="400" height="400" fill="#f4e7d3"/><text x="200" y="80" text-anchor="middle" font-family="Georgia, serif" font-size="38" fill="#3b2a1a">Pão Bakery</text><text x="200" y="104" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-size="12" letter-spacing="5" fill="#8b5e34">AUSTIN · DAILY MENU</text>${rows}${stamp}</svg>`;
}

export const svgItem = (name: string, svg: string): FileItem => ({ name, type: "image/svg+xml", bytes: new TextEncoder().encode(svg) });
