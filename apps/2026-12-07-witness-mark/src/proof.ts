// Pure logic for Witness Mark: fingerprints, the on-chain note, certificates and the rosette.
// No DOM here, so it can be tested with node.

export const TAG = "witness-mark:v1:sha256:";

export interface Certificate {
  /** What the person called it. Stays on the certificate, never on chain. */
  title: string;
  /** File name, or "Typed text". Never on chain. */
  name: string;
  /** Size in bytes. */
  size: number;
  /** SHA-256 of the content, 64 lowercase hex characters. */
  sha256: string;
  /** Filled in once sealed. */
  block?: number;
  blockHash?: string;
  index?: number;
  /** Block time in ms since the epoch. */
  time?: number;
  /** The account that signed. */
  account?: string;
}

export const isSealed = (c: Certificate) => c.block !== undefined && !!c.blockHash;

export function toHex(bytes: Uint8Array): string {
  let s = "";
  for (const b of bytes) s += b.toString(16).padStart(2, "0");
  return s;
}

export const isSha256Hex = (s: string) => /^[0-9a-f]{64}$/.test(s);

/** The exact text written on chain for a fingerprint. */
export function remarkText(sha256: string): string {
  if (!isSha256Hex(sha256)) throw new Error("not a SHA-256 fingerprint");
  return TAG + sha256;
}

export const remarkBytes = (sha256: string) => new TextEncoder().encode(remarkText(sha256));

/** True when `needle` occurs anywhere inside `hay`. */
export function contains(hay: Uint8Array, needle: Uint8Array): boolean {
  if (needle.length === 0) return true;
  outer: for (let i = 0; i + needle.length <= hay.length; i++) {
    for (let j = 0; j < needle.length; j++) if (hay[i + j] !== needle[j]) continue outer;
    return true;
  }
  return false;
}

export function fromHex(hex: string): Uint8Array {
  const h = hex.startsWith("0x") ? hex.slice(2) : hex;
  if (h.length % 2 || /[^0-9a-f]/i.test(h)) throw new Error("bad hex");
  const out = new Uint8Array(h.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(h.slice(i * 2, i * 2 + 2), 16);
  return out;
}

/** Which extrinsic in a block body carries the note for this fingerprint, or -1. */
export function findRemark(body: (Uint8Array | string)[], sha256: string): number {
  const needle = remarkBytes(sha256);
  return body.findIndex((x) => contains(typeof x === "string" ? fromHex(x) : x, needle));
}

// ── Certificate links ──
type Wire = [number, string, string, number, string, number?, string?, number?, number?, string?];

const b64url = (s: string) => {
  const bytes = new TextEncoder().encode(s);
  let bin = ""; bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};
const unb64url = (s: string) => {
  const bin = atob(s.replace(/-/g, "+").replace(/_/g, "/"));
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
};

export function encodeCert(c: Certificate): string {
  const w: Wire = [1, c.title, c.name, c.size, c.sha256];
  if (isSealed(c)) w.push(c.block!, c.blockHash!, c.index ?? 0, c.time ?? 0, c.account ?? "");
  return b64url(JSON.stringify(w));
}

export function decodeCert(s: string): Certificate | null {
  try {
    const w = JSON.parse(unb64url(s)) as Wire;
    if (!Array.isArray(w) || w[0] !== 1) return null;
    const [, title, name, size, sha256, block, blockHash, index, time, account] = w;
    if (!isSha256Hex(String(sha256))) return null;
    const c: Certificate = { title: String(title ?? "").slice(0, 80), name: String(name ?? "").slice(0, 120), size: Math.max(0, Number(size) || 0), sha256: String(sha256) };
    if (typeof block === "number" && typeof blockHash === "string" && /^0x[0-9a-f]{64}$/i.test(blockHash)) {
      Object.assign(c, { block, blockHash, index: Number(index) || 0, time: Number(time) || undefined, account: account ? String(account) : undefined });
    }
    return c;
  } catch { return null; }
}

/** A certificate file a person can keep beside the original. */
export function certFile(c: Certificate): string {
  return JSON.stringify({
    kind: "witness-mark-certificate", version: 1, title: c.title, file: c.name, bytes: c.size, sha256: c.sha256,
    onChain: remarkText(c.sha256), network: "Paseo Asset Hub",
    block: c.block ?? null, blockHash: c.blockHash ?? null, extrinsicIndex: c.index ?? null,
    time: c.time ? new Date(c.time).toISOString() : null, account: c.account ?? null,
  }, null, 2);
}

export function parseCertFile(text: string): Certificate | null {
  try {
    const j = JSON.parse(text);
    if (j?.kind !== "witness-mark-certificate" || !isSha256Hex(String(j.sha256))) return null;
    const c: Certificate = { title: String(j.title ?? "").slice(0, 80), name: String(j.file ?? "").slice(0, 120), size: Number(j.bytes) || 0, sha256: j.sha256 };
    if (typeof j.block === "number" && typeof j.blockHash === "string") {
      Object.assign(c, { block: j.block, blockHash: j.blockHash, index: Number(j.extrinsicIndex) || 0, time: j.time ? Date.parse(j.time) || undefined : undefined, account: j.account ?? undefined });
    }
    return c;
  } catch { return null; }
}

// ── Formatting ──
export function formatBytes(n: number): string {
  if (n < 1024) return `${n} byte${n === 1 ? "" : "s"}`;
  const units = ["KB", "MB", "GB"];
  let v = n / 1024, i = 0;
  while (v >= 1024 && i < units.length - 1) { v /= 1024; i++; }
  return `${v < 10 ? v.toFixed(1) : Math.round(v)} ${units[i]}`;
}

/** The fingerprint in groups of eight, for reading aloud or comparing by eye. */
export const groupHex = (hex: string, size = 8) => hex.match(new RegExp(`.{1,${size}}`, "g"))?.join(" ") ?? "";

export const shortHex = (h: string, n = 6) => (h.length > n * 2 + 1 ? `${h.slice(0, n + (h.startsWith("0x") ? 2 : 0))}…${h.slice(-n)}` : h);

// ── The rosette: a guilloché drawn from the fingerprint ──
export interface Rosette { paths: string[]; lobes: number; twist: number }

/**
 * Builds a guilloché rosette from a fingerprint. Same fingerprint, same rosette; one changed
 * byte changes the drawing, so people can compare two certificates at a glance.
 */
export function rosette(sha256: string, size = 200, lines = 18, steps = 720): Rosette {
  const b = isSha256Hex(sha256) ? fromHex(sha256) : new Uint8Array(32);
  const lobes = 5 + (b[0] % 9);          // 5..13 petals
  const ripple = 17 + (b[1] % 23);       // fine ripple frequency
  const twist = (b[2] / 255) * Math.PI;  // how far the strands drift round
  const a1 = 0.12 + (b[3] / 255) * 0.12; // petal depth
  const a2 = 0.025 + (b[4] / 255) * 0.035; // ripple depth
  const inner = 0.34 + (b[5] / 255) * 0.12;
  const c = size / 2, R = size * 0.46;
  const paths: string[] = [];
  for (let k = 0; k < lines; k++) {
    const f = k / lines;
    const phase = twist * f + (b[6 + (k % 20)] / 255) * 0.15;
    const base = inner + (1 - inner - a1 - a2) * (0.5 + 0.5 * Math.sin(f * Math.PI));
    let d = "";
    for (let i = 0; i <= steps; i++) {
      const t = (i / steps) * Math.PI * 2;
      const r = R * (base + a1 * Math.sin(lobes * t + phase * lobes) + a2 * Math.sin(ripple * t - phase * 3));
      const x = c + r * Math.cos(t), y = c + r * Math.sin(t);
      d += `${i ? "L" : "M"}${x.toFixed(2)} ${y.toFixed(2)}`;
    }
    paths.push(d + "Z");
  }
  return { paths, lobes, twist };
}
