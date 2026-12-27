// The product's name and links. The name lives in site.json; everything else derives from it.

import site from "../site.json" with { type: "json" };

/** The product's name in the app. Its account and its storage belong to this name. */
export const SITE_NAME = site.name;
/** The name without ".paseo": storage keys, statement topics and room ids start with it. */
export const LABEL = SITE_NAME.replace(/\.paseo$/, "");
/** Opens the product inside the Polkadot app. */
export const APP_URL = `https://${LABEL}.paseo/`;
/** Opens the product in any browser. */
export const WEB_URL = `https://${LABEL}.paseo.li/`;

/** The link a seller gives out. It opens in any browser, and that page leads into the Polkadot app. */
export const pageLink = (id: number) => `${WEB_URL}#page=${id}`;
/** The link for someone who will answer a page too, and the one they send back. */
export const joinLink = (id: number) => `${WEB_URL}#join=${id}`;
export interface Joiner { id: number; who: string; key: string; name: string }
export const addLink = (x: Joiner) => `${WEB_URL}#add=${x.id}.${x.who.slice(2)}.${x.key.slice(2)}.${encodeURIComponent(x.name)}`;

/** The person in "#add=...", "bad" when it was cut or mangled, null for any other hash. */
export function joinerFromHash(hash: string): Joiner | "bad" | null {
  if (!hash.startsWith("#add=")) return null;
  const m = /^(\d{1,9})\.([0-9a-f]{40})\.([0-9a-f]{64})\.([^#]{0,200})$/.exec(hash.slice(5));
  if (!m || Number(m[1]) === 0) return "bad";
  try { return { id: Number(m[1]), who: `0x${m[2]}`, key: `0x${m[3]}`, name: decodeURIComponent(m[4]!).slice(0, 24) }; } catch { return "bad"; }
}

/** The id in "#<key>=<id>"; "bad" when the link was cut or mangled; null when the hash is something else. */
export function idFromHash(hash: string, key: string): number | "bad" | null {
  if (!hash.startsWith(`#${key}=`)) return null;
  const raw = hash.slice(key.length + 2);
  return /^\d{1,9}$/.test(raw) && Number(raw) > 0 ? Number(raw) : "bad";
}
