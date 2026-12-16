// The job link: "#j=<id>&k=<link key>". The link key never reaches the chain, so the link is
// what lets someone lock the job and open its files. Anything else in the hash is ignored.

import { b64url, fromB64url } from "./crypto.ts";

export interface JobLink { id: number; key: Uint8Array | null }

export function jobHash(id: number, key: Uint8Array | null): string {
  return `#j=${id}${key ? `&k=${b64url(key)}` : ""}`;
}

/** Null when the hash isn't a job link at all; `bad` when it looks like one but is damaged. */
export function parseHash(hash: string): JobLink | "bad" | null {
  const h = hash.replace(/^#/, "");
  const params = new URLSearchParams(h);
  const j = params.get("j");
  if (j === null) return null;
  if (!/^\d{1,9}$/.test(j)) return "bad";
  const k = params.get("k");
  if (k === null || k === "") return { id: Number(j), key: null };
  try {
    const key = fromB64url(k);
    return key.length === 16 ? { id: Number(j), key } : "bad";
  } catch { return "bad"; }
}
