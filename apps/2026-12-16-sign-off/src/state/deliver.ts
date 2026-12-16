// A delivery, end to end on the freelancer's device: previews sealed with the link's preview key
// (the client opens them at once), full files sealed with a key from the link and her secret
// (they open only once collect publishes the secret), both stored by CID, and the secret's
// fingerprint for the contract. The page and the demo both use it.

import type { Files } from "../chain/types.ts";
import { pack, unpack, type FileItem } from "../domain/bundle.ts";
import { fileKey, fromHex, keyHash, open, previewKey, randomBytes, seal } from "../domain/crypto.ts";
import type { KeyRing } from "./keys.ts";

export interface Delivered { previewCid: string; filesCid: string; keyHash: string }

/** The secret for a job: made once on this device and kept, so every delivery and the collect use the same one. */
export async function secretFor(keys: KeyRing, id: number, seeded?: () => number): Promise<Uint8Array> {
  const have = await keys.secret(id);
  if (have) return have;
  const s = randomBytes(32, seeded);
  await keys.saveSecret(id, s);
  return s;
}

export async function sealDelivery(files: Files, link: Uint8Array, secret: Uint8Array, previews: FileItem[], full: FileItem[], status: (s: string) => void = () => undefined, nonce?: () => Uint8Array): Promise<Delivered> {
  status("Encrypting on this device");
  const listing: FileItem = { name: "files.json", type: "application/json", bytes: new TextEncoder().encode(JSON.stringify(full.map((f) => ({ name: f.name, size: f.bytes.length })))) };
  const p = await seal(await previewKey(link), pack([...previews, listing]), nonce?.());
  const f = await seal(await fileKey(link, secret), pack(full), nonce?.());
  status("Storing the previews on Bulletin");
  const previewCid = await files.put(p, status);
  status("Storing the full files on Bulletin");
  const filesCid = await files.put(f, status);
  return { previewCid, filesCid, keyHash: keyHash(secret) };
}

export interface Previews { images: FileItem[]; listing: { name: string; size: number }[] }

export async function openPreviews(files: Files, link: Uint8Array, cid: string): Promise<Previews | null> {
  const sealed = await files.get(cid);
  const plain = await open(await previewKey(link), sealed);
  const items = plain ? unpack(plain) : null;
  if (!items) return null;
  const list = items.find((i) => i.name === "files.json" && i.type === "application/json");
  let listing: { name: string; size: number }[] = [];
  try { listing = list ? JSON.parse(new TextDecoder().decode(list.bytes)) : []; } catch { listing = []; }
  return { images: items.filter((i) => i !== list), listing };
}

/** The full files, once the key is public (collect) or with the freelancer's own secret. */
export async function openFiles(files: Files, link: Uint8Array, secretHex: string, cid: string): Promise<FileItem[] | null> {
  const sealed = await files.get(cid);
  const plain = await open(await fileKey(link, fromHex(secretHex)), sealed);
  return plain ? unpack(plain) : null;
}
