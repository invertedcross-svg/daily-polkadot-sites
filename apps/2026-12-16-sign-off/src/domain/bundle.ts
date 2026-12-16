// Several files in one blob, so a delivery is one upload and one encryption.
// Layout: 4-byte big-endian header length, a JSON header of [{name, type, size}], then the bytes
// in order. Unpacking checks every size, so a damaged blob is refused rather than misread.

export interface FileItem { name: string; type: string; bytes: Uint8Array }

export const MAX_FILES = 20;
export const MAX_TOTAL = 8 * 1024 * 1024; // 8 MiB: what one delivery may hold here

export function pack(files: FileItem[]): Uint8Array {
  if (files.length === 0 || files.length > MAX_FILES) throw new Error("A delivery holds 1 to 20 files.");
  const total = files.reduce((n, f) => n + f.bytes.length, 0);
  if (total > MAX_TOTAL) throw new Error("A delivery can hold up to 8 MB.");
  const head = new TextEncoder().encode(JSON.stringify(files.map((f) => ({ name: f.name.slice(0, 120), type: f.type.slice(0, 80), size: f.bytes.length }))));
  const out = new Uint8Array(4 + head.length + total);
  new DataView(out.buffer).setUint32(0, head.length);
  out.set(head, 4);
  let o = 4 + head.length;
  for (const f of files) { out.set(f.bytes, o); o += f.bytes.length; }
  return out;
}

export function unpack(blob: Uint8Array): FileItem[] | null {
  try {
    if (blob.length < 4) return null;
    const n = new DataView(blob.buffer, blob.byteOffset, blob.byteLength).getUint32(0);
    if (n > blob.length - 4 || n > 64 * 1024) return null;
    const head = JSON.parse(new TextDecoder().decode(blob.subarray(4, 4 + n))) as { name: unknown; type: unknown; size: unknown }[];
    if (!Array.isArray(head) || head.length === 0 || head.length > MAX_FILES) return null;
    let o = 4 + n;
    const out: FileItem[] = [];
    for (const h of head) {
      if (typeof h.name !== "string" || typeof h.type !== "string" || typeof h.size !== "number" || !Number.isInteger(h.size) || h.size < 0) return null;
      if (o + h.size > blob.length) return null;
      out.push({ name: h.name, type: h.type, bytes: blob.slice(o, o + h.size) });
      o += h.size;
    }
    return o === blob.length ? out : null;
  } catch { return null; }
}
