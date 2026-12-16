// The words of a job (title, checklist, who it's between), sealed with a key from the link so
// the chain only ever holds ciphertext: a freelancer's client list and prices-per-client are
// nobody else's business. The contract needs only how many checklist lines there are.

import { concat, enc, fromHex, open, seal, toHex } from "./crypto.ts";

export interface Words {
  title: string; // up to 80 characters
  checklist: string[]; // 1 to 8 lines, each up to 120 characters
  from: string; // the freelancer, as she signs her work
  fromOrg?: string; // her studio, if any
  to: string; // the person the job is for
  toOrg?: string; // their business
  note?: string; // anything else, up to 280 characters
  tz?: string; // the freelancer's time zone, so the client sees deadlines in both
}
/** The client's own name and time zone, sealed and given when locking. */
export interface ClientWords { name: string; tz?: string }

export const LIMITS = { title: 80, line: 120, lines: 8, name: 60, note: 280 } as const;

async function wordsKey(linkKey: Uint8Array): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", concat(enc("sign-off/words"), linkKey) as BufferSource));
}

/** Null when the words are fine, else what to fix, in words for people. */
export function checkWords(w: Words): string | null {
  if (!w.title.trim()) return "Give the job a title.";
  if (w.title.length > LIMITS.title) return `Keep the title under ${LIMITS.title} characters.`;
  const lines = w.checklist.map((l) => l.trim()).filter(Boolean);
  if (lines.length === 0) return "Add at least one thing you'll deliver.";
  if (lines.length > LIMITS.lines) return `A checklist holds up to ${LIMITS.lines} lines.`;
  if (lines.some((l) => l.length > LIMITS.line)) return `Keep each checklist line under ${LIMITS.line} characters.`;
  if (!w.from.trim() || w.from.length > LIMITS.name) return "Add your name as clients know you.";
  if (!w.to.trim() || w.to.length > LIMITS.name) return "Add who the job is for.";
  if ((w.fromOrg ?? "").length > LIMITS.name || (w.toOrg ?? "").length > LIMITS.name) return `Keep business names under ${LIMITS.name} characters.`;
  if ((w.note ?? "").length > LIMITS.note) return `Keep the note under ${LIMITS.note} characters.`;
  return null;
}

export const tidy = (w: Words): Words => ({
  title: w.title.trim(), checklist: w.checklist.map((l) => l.trim()).filter(Boolean),
  from: w.from.trim(), to: w.to.trim(),
  ...(w.fromOrg?.trim() ? { fromOrg: w.fromOrg.trim() } : {}),
  ...(w.toOrg?.trim() ? { toOrg: w.toOrg.trim() } : {}),
  ...(w.note?.trim() ? { note: w.note.trim() } : {}),
  ...(w.tz ? { tz: w.tz } : {}),
});

/** "Marco" from "Marco Ferreira". */
export const firstName = (name: string) => name.trim().split(/\s+/)[0] || name;

export async function sealWords(linkKey: Uint8Array, w: Words, nonce?: Uint8Array): Promise<string> {
  return toHex(await seal(await wordsKey(linkKey), enc(JSON.stringify(tidy(w))), nonce));
}

export async function openWords(linkKey: Uint8Array, sealedHex: string): Promise<Words | null> {
  try {
    const plain = await open(await wordsKey(linkKey), fromHex(sealedHex));
    if (!plain) return null;
    const w = JSON.parse(new TextDecoder().decode(plain)) as Words;
    return typeof w.title === "string" && Array.isArray(w.checklist) && typeof w.from === "string" && typeof w.to === "string" ? w : null;
  } catch { return null; }
}

export async function sealClient(linkKey: Uint8Array, c: ClientWords, nonce?: Uint8Array): Promise<string> {
  return toHex(await seal(await wordsKey(linkKey), enc(JSON.stringify({ name: c.name.trim().slice(0, LIMITS.name), ...(c.tz ? { tz: c.tz } : {}) })), nonce));
}

export async function openClient(linkKey: Uint8Array, sealedHex: string): Promise<ClientWords | null> {
  if (!sealedHex || sealedHex === "0x") return null;
  try {
    const plain = await open(await wordsKey(linkKey), fromHex(sealedHex));
    if (!plain) return null;
    const c = JSON.parse(new TextDecoder().decode(plain)) as ClientWords;
    return typeof c.name === "string" && c.name ? c : null;
  } catch { return null; }
}
