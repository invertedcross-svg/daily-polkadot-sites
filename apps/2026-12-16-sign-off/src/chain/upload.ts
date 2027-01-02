// How a file goes up through the app: tried again when the allowance is late, and in pieces when it is big.

import { ChainError } from "./types.ts";

export interface Uploads {
  /** The key that the app stored the bytes under, or null when it gave no answer. */
  upload(bytes: Uint8Array): Promise<string | null>;
  ask(): Promise<boolean>;
  pause(ms: number): Promise<void>;
}
/** Stores the bytes through the app. The app finds the allowance itself, so it is asked for only when a try fails. */
export async function store(bytes: Uint8Array, u: Uploads, tries = 4): Promise<string> {
  for (let left = tries - 1; ; left--) {
    try {
      const key = await u.upload(bytes);
      if (key === null) throw new ChainError("The Polkadot app didn't answer, so nothing was delivered. Try again.", "Bulletin");
      return key.toLowerCase();
    } catch (e) {
      if (e instanceof ChainError) throw e;
      const why = e instanceof Error ? e.message : String(e);
      if (left === 0) throw new ChainError(`The files didn't save, so nothing was delivered. The Polkadot app said: ${why.slice(0, 120)}`, "Bulletin");
      // A fresh allowance takes some seconds to land.
      if (left === tries - 1) await u.ask();
      await u.pause(6000);
    }
  }
}

/** One upload holds 2 MiB at most. A bigger delivery goes up in pieces, with a list of them as the file that the contract names. */
const PIECE = 1024 * 1024;
const MARK = "SIGN OFF PIECES\n";

export async function putPieces(bytes: Uint8Array, put: (piece: Uint8Array, n: number, of: number) => Promise<string>, size = PIECE): Promise<string> {
  if (bytes.length <= size) return put(bytes, 1, 1);
  const of = Math.ceil(bytes.length / size) + 1, ids: string[] = [];
  for (let o = 0; o < bytes.length; o += size) ids.push(await put(bytes.subarray(o, o + size), ids.length + 1, of));
  return put(new TextEncoder().encode(MARK + ids.join("\n")), of, of);
}

export async function getPieces(id: string, get: (id: string) => Promise<Uint8Array>): Promise<Uint8Array> {
  const first = await get(id);
  if (new TextDecoder().decode(first.subarray(0, MARK.length)) !== MARK) return first;
  const parts: Uint8Array[] = [];
  for (const one of new TextDecoder().decode(first.subarray(MARK.length)).split("\n")) parts.push(await get(one));
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}
