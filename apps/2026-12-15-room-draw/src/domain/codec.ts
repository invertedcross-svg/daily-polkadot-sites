// Everything a draw puts on chain is encrypted with a key that only lives in the invite
// link (#d=<id>&k=<key>). This module turns that 16-byte key into an AES-GCM key and the
// invite gate's signing key, and packs and unpacks meta, names, bids and presence pings.
// WebCrypto only, so it runs the same in the Polkadot app, a browser and Node tests.

import { MAX_ROOMS, MIN_ROOMS, MAX_RENT } from "./fair.ts";
import { isCurrency, type Currency } from "./money.ts";

export const KEY_BYTES = 16;
const enc = new TextEncoder();
const dec = new TextDecoder("utf-8", { fatal: true });

// ---------------------------------------------------------------- bytes

export function b64url(bytes: Uint8Array): string {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
export function fromB64url(s: string): Uint8Array | null {
  if (!/^[A-Za-z0-9_-]*$/.test(s)) return null;
  try {
    const bin = atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4));
    return Uint8Array.from(bin, (c) => c.charCodeAt(0));
  } catch { return null; }
}
export function toHex(b: Uint8Array): `0x${string}` {
  return `0x${Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("")}`;
}
export function fromHex(h: string): Uint8Array {
  const s = h.replace(/^0x/, "");
  if (s.length % 2 || /[^0-9a-f]/i.test(s)) throw new Error("bad hex");
  const out = new Uint8Array(s.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(s.slice(i * 2, i * 2 + 2), 16);
  return out;
}
const buf = (u: Uint8Array): ArrayBuffer => u.buffer.slice(u.byteOffset, u.byteOffset + u.byteLength) as ArrayBuffer;

// ---------------------------------------------------------------- links

export interface Invite { id: number; key: Uint8Array }

/** "#d=12&k=..." -> { id, key }, or null when the link is incomplete. */
export function parseInvite(hash: string): Invite | null {
  const q = new URLSearchParams(hash.replace(/^#/, ""));
  const id = Number(q.get("d"));
  const key = fromB64url(q.get("k") ?? "");
  if (!Number.isSafeInteger(id) || id < 1 || !key || key.length !== KEY_BYTES) return null;
  return { id, key };
}
export function inviteHash(inv: Invite): string {
  return `#d=${inv.id}&k=${b64url(inv.key)}`;
}
export function newKey(): Uint8Array {
  return crypto.getRandomValues(new Uint8Array(KEY_BYTES));
}

// ---------------------------------------------------------------- keys

export interface DrawKeys { aes: CryptoKey; gatePrivateKey: `0x${string}` }

// secp256k1 group order; the gate key must be in [1, n-1].
const N = 0xfffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364141n;

async function hkdf(key: Uint8Array, info: string, bytes: number): Promise<Uint8Array> {
  const base = await crypto.subtle.importKey("raw", buf(key), "HKDF", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt: buf(enc.encode("room-draw/v1")), info: buf(enc.encode(info)) }, base, bytes * 8);
  return new Uint8Array(bits);
}

export async function deriveKeys(key: Uint8Array): Promise<DrawKeys> {
  const aesRaw = await hkdf(key, "enc", 32);
  const aes = await crypto.subtle.importKey("raw", buf(aesRaw), "AES-GCM", false, ["encrypt", "decrypt"]);
  let counter = 0;
  for (;;) {
    const raw = await hkdf(key, `gate/${counter}`, 32);
    const k = BigInt(toHex(raw));
    if (k > 0n && k < N) return { aes, gatePrivateKey: toHex(raw) };
    counter++; // astronomically unlikely
  }
}

async function seal(aes: CryptoKey, plain: Uint8Array, aad: string): Promise<Uint8Array> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: buf(enc.encode(aad)) }, aes, buf(plain)));
  const out = new Uint8Array(12 + ct.length);
  out.set(iv);
  out.set(ct, 12);
  return out;
}
async function open(aes: CryptoKey, data: Uint8Array, aad: string): Promise<Uint8Array | null> {
  if (data.length < 12 + 16) return null;
  try {
    const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv: buf(data.slice(0, 12)), additionalData: buf(enc.encode(aad)) }, aes, buf(data.slice(12)));
    return new Uint8Array(pt);
  } catch { return null; }
}

// ---------------------------------------------------------------- meta

export const ROOM_TAGS = ["ensuite", "balcony", "big", "quiet", "light", "small", "shared-bath", "street"] as const;
export type RoomTag = (typeof ROOM_TAGS)[number];

export interface Room { name: string; tags: RoomTag[]; size?: number /* m² */ }
export interface Meta {
  title: string;
  currency: Currency;
  rent: number; // minor units, per period
  period: "month" | "week" | "stay";
  rooms: Room[];
  arrivals?: number; // linked Arrivals board id
}

export const LIMITS = { title: 60, roomName: 28, name: 32 } as const;

/** Problems with a draft meta, in words; empty when it's fine. */
export function checkMeta(m: Meta): string[] {
  const out: string[] = [];
  if (!m.title.trim()) out.push("Give the place a name.");
  if (m.title.length > LIMITS.title) out.push(`Keep the name under ${LIMITS.title} characters.`);
  if (!Number.isSafeInteger(m.rent) || m.rent < m.rooms.length || m.rent > MAX_RENT) out.push("Enter the total rent.");
  if (m.rooms.length < MIN_ROOMS || m.rooms.length > MAX_ROOMS) out.push(`A draw needs ${MIN_ROOMS} to ${MAX_ROOMS} rooms.`);
  m.rooms.forEach((r, i) => {
    if (!r.name.trim()) out.push(`Room ${i + 1} needs a name.`);
    if (r.name.length > LIMITS.roomName) out.push(`Room ${i + 1}'s name is too long.`);
  });
  const names = m.rooms.map((r) => r.name.trim().toLowerCase());
  if (new Set(names).size !== names.length) out.push("Two rooms have the same name.");
  return out;
}

export async function packMeta(keys: DrawKeys, m: Meta): Promise<Uint8Array> {
  const j = { v: 1, t: m.title.trim(), c: m.currency, r: m.rent, p: m.period, rm: m.rooms.map((r) => [r.name.trim(), r.tags, r.size ?? 0]), a: m.arrivals ?? 0 };
  return seal(keys.aes, enc.encode(JSON.stringify(j)), "room-draw/v1/meta");
}

export async function openMeta(keys: DrawKeys, data: Uint8Array): Promise<Meta | null> {
  const pt = await open(keys.aes, data, "room-draw/v1/meta");
  if (!pt) return null;
  try {
    const j = JSON.parse(dec.decode(pt));
    if (j.v !== 1 || !isCurrency(j.c) || !Array.isArray(j.rm)) return null;
    const rooms: Room[] = j.rm.map((r: unknown[]) => {
      const room: Room = {
        name: String(r[0] ?? "").slice(0, LIMITS.roomName),
        tags: Array.isArray(r[1]) ? (r[1] as string[]).filter((t): t is RoomTag => (ROOM_TAGS as readonly string[]).includes(t)) : [],
      };
      if (Number(r[2]) > 0) room.size = Number(r[2]);
      return room;
    });
    const period = j.p === "week" || j.p === "stay" ? j.p : "month";
    const m: Meta = { title: String(j.t).slice(0, LIMITS.title), currency: j.c, rent: Number(j.r), period, rooms };
    if (Number(j.a) > 0) m.arrivals = Number(j.a);
    return checkMeta(m).length ? null : m;
  } catch { return null; }
}

// ---------------------------------------------------------------- names

const nameAad = (addr: string) => `room-draw/v1/name|${addr.toLowerCase()}`;
export async function packName(keys: DrawKeys, addr: string, name: string): Promise<Uint8Array> {
  return seal(keys.aes, enc.encode(name.trim().slice(0, LIMITS.name)), nameAad(addr));
}
export async function openName(keys: DrawKeys, addr: string, data: Uint8Array): Promise<string | null> {
  if (!data.length) return null;
  const pt = await open(keys.aes, data, nameAad(addr));
  if (!pt) return null;
  try { return dec.decode(pt).slice(0, LIMITS.name) || null; } catch { return null; }
}

// ---------------------------------------------------------------- bids

export interface Bid { values: number[]; cap: number | null }

const bidAad = (id: number, round: number, addr: string) => `room-draw/v1/bid|${id}|${round}|${addr.toLowerCase()}`;

export function bidBytes(b: Bid): Uint8Array {
  const n = b.values.length;
  const out = new Uint8Array(3 + 4 * n + 4);
  const dv = new DataView(out.buffer);
  out[0] = 1; out[1] = n; out[2] = b.cap == null ? 0 : 1;
  b.values.forEach((v, i) => dv.setUint32(3 + 4 * i, v));
  dv.setUint32(3 + 4 * n, b.cap ?? 0);
  return out;
}
export function bidFromBytes(u: Uint8Array): Bid | null {
  if (u.length < 3 || u[0] !== 1) return null;
  const n = u[1]!;
  if (n < MIN_ROOMS || n > MAX_ROOMS || u.length !== 3 + 4 * n + 4) return null;
  const dv = new DataView(u.buffer, u.byteOffset, u.byteLength);
  const values = Array.from({ length: n }, (_, i) => dv.getUint32(3 + 4 * i));
  return { values, cap: u[2] ? dv.getUint32(3 + 4 * n) : null };
}

export async function packBid(keys: DrawKeys, id: number, round: number, addr: string, b: Bid): Promise<Uint8Array> {
  return seal(keys.aes, bidBytes(b), bidAad(id, round, addr));
}
export async function openBid(keys: DrawKeys, id: number, round: number, addr: string, data: Uint8Array): Promise<Bid | null> {
  const pt = await open(keys.aes, data, bidAad(id, round, addr));
  return pt ? bidFromBytes(pt) : null;
}

// ---------------------------------------------------------------- presence

export type PresenceState = "here" | "bidding" | "sealed" | "revealed" | "signed";
export interface Presence { who: string; state: PresenceState; at: number }
const PRESENCE: readonly PresenceState[] = ["here", "bidding", "sealed", "revealed", "signed"];

export async function packPresence(keys: DrawKeys, id: number, p: Presence): Promise<Uint8Array> {
  return seal(keys.aes, enc.encode(JSON.stringify([p.who.toLowerCase(), p.state, p.at])), `room-draw/v1/presence|${id}`);
}
export async function openPresence(keys: DrawKeys, id: number, data: Uint8Array): Promise<Presence | null> {
  const pt = await open(keys.aes, data, `room-draw/v1/presence|${id}`);
  if (!pt) return null;
  try {
    const [who, state, at] = JSON.parse(dec.decode(pt));
    if (typeof who !== "string" || !/^0x[0-9a-f]{40}$/.test(who) || !PRESENCE.includes(state) || !Number.isFinite(at)) return null;
    return { who, state, at };
  } catch { return null; }
}
