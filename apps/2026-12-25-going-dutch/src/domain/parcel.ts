// The parcel a set travels in. The front is open to everyone: a picture and the list of what is
// inside. The rest is a zip file sealed with AES-GCM, and the contract holds the key.
//
//   "GD1" | length of the front, 4 bytes | the front as JSON | 12 random bytes | the sealed zip

type Hex = `0x${string}`;
type Bytes = Uint8Array<ArrayBuffer>;
const bytesToHex = (b: Uint8Array): Hex => `0x${Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("")}`;
const hexToBytes = (h: Hex): Bytes => Uint8Array.from(h.slice(2).match(/../g) ?? [], (x) => parseInt(x, 16));

export interface Entry { name: string; size: number }
export interface Front {
  /** A picture of the set: a data URL, WebP, PNG or JPEG. */
  picture: string;
  files: Entry[];
}
export interface File_ { name: string; bytes: Uint8Array }

export const MAX_PARCEL = 2 * 1024 * 1024;
export const MAX_PICTURE = 300 * 1024;
const MARK = new TextEncoder().encode("GD1");
const utf8 = new TextEncoder();

const aes = (key: Hex, use: "encrypt" | "decrypt") => crypto.subtle.importKey("raw", hexToBytes(key) as Bytes, "AES-GCM", false, [use]);

/** Seals files for posting. `random` gives fresh random bytes; the sample passes fixed ones. */
export async function seal(picture: string, files: readonly File_[], random: (n: number) => Uint8Array = (n) => crypto.getRandomValues(new Uint8Array(n))): Promise<{ bytes: Bytes; key: Hex }> {
  const key = bytesToHex(random(32)), iv = Uint8Array.from(random(12));
  const front = utf8.encode(JSON.stringify({ picture, files: files.map((f) => ({ name: f.name, size: f.bytes.length })) } satisfies Front));
  const head = Uint8Array.from([...MARK, front.length >>> 24, (front.length >>> 16) & 255, (front.length >>> 8) & 255, front.length & 255]);
  // The front is part of what the seal covers, so a picture can't be put on somebody else's files.
  const box = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: front }, await aes(key, "encrypt"), zip(files)));
  const bytes = new Uint8Array(head.length + front.length + iv.length + box.length);
  bytes.set(head); bytes.set(front, head.length); bytes.set(iv, head.length + front.length); bytes.set(box, head.length + front.length + iv.length);
  return { bytes, key };
}

const PICTURE = /^data:image\/(webp|png|jpeg);base64,[A-Za-z0-9+/=]+$/;
function cut(bytes: Uint8Array): { front: Bytes; iv: Bytes; box: Bytes } | null {
  if (bytes.length < 7 || bytes.length > MAX_PARCEL || !MARK.every((b, i) => bytes[i] === b)) return null;
  const n = new DataView(bytes.buffer, bytes.byteOffset).getUint32(3), at = 7 + n;
  return at + 12 >= bytes.length ? null : { front: Uint8Array.from(bytes.subarray(7, at)), iv: Uint8Array.from(bytes.subarray(at, at + 12)), box: Uint8Array.from(bytes.subarray(at + 12)) };
}
/** Reads the open part of a parcel somebody posted. Null for anything not well formed. */
export function readFront(bytes: Uint8Array): Front | null {
  try {
    const c = cut(bytes);
    if (!c) return null;
    const f = JSON.parse(new TextDecoder().decode(c.front)) as Partial<Front>;
    if (typeof f.picture !== "string" || f.picture.length > MAX_PICTURE * 1.4 || !PICTURE.test(f.picture)) return null;
    if (!Array.isArray(f.files) || f.files.length < 1 || f.files.length > 400) return null;
    if (!f.files.every((x: unknown) => { const e = x as Partial<Entry> | null; return typeof e?.name === "string" && e.name.length > 0 && e.name.length <= 80 && Number.isInteger(e.size) && e.size! >= 0; })) return null;
    return { picture: f.picture, files: f.files.map((e) => ({ name: e.name, size: e.size })) };
  } catch { return null; }
}
/** The zip inside, or null when the key or the parcel is wrong. */
export async function unseal(bytes: Uint8Array, key: Hex): Promise<Bytes | null> {
  try {
    const c = cut(bytes);
    return c && new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: c.iv, additionalData: c.front }, await aes(key, "decrypt"), c.box));
  } catch { return null; }
}

// ---------------------------------------------------------------- a zip file with nothing compressed

const TABLE = Uint32Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
export function crc32(b: Uint8Array): number { let c = 0xffffffff; for (const x of b) c = TABLE[(c ^ x) & 255]! ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }

export function zip(files: readonly File_[]): Bytes {
  const parts: Uint8Array[] = [], index: Uint8Array[] = [];
  let at = 0;
  const record = (size: number, write: (v: DataView) => void) => { const b = new Uint8Array(size); write(new DataView(b.buffer)); return b; };
  for (const f of files) {
    const name = utf8.encode(f.name), sum = crc32(f.bytes), n = f.bytes.length, start = at;
    const common = (v: DataView, o: number) => { v.setUint16(o, 20, true); v.setUint16(o + 2, 0x0800, true); v.setUint16(o + 6, 0, true); v.setUint16(o + 8, 0x5d99, true); v.setUint32(o + 10, sum, true); v.setUint32(o + 14, n, true); v.setUint32(o + 18, n, true); v.setUint16(o + 22, name.length, true); };
    const local = record(30, (v) => { v.setUint32(0, 0x04034b50, true); common(v, 4); });
    parts.push(local, name, f.bytes);
    at += 30 + name.length + n;
    index.push(record(46, (v) => { v.setUint32(0, 0x02014b50, true); v.setUint16(4, 20, true); common(v, 6); v.setUint32(42, start, true); }), name);
  }
  const size = index.reduce((a, b) => a + b.length, 0);
  const end = record(22, (v) => { v.setUint32(0, 0x06054b50, true); v.setUint16(8, files.length, true); v.setUint16(10, files.length, true); v.setUint32(12, size, true); v.setUint32(16, at, true); });
  const all = [...parts, ...index, end], out = new Uint8Array(all.reduce((a, b) => a + b.length, 0));
  let o = 0;
  for (const b of all) { out.set(b, o); o += b.length; }
  return out;
}
