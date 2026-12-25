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

/** A link to one item: itemLink("sale", 12) ends in "#sale=12". It opens in any browser, and from there in the app. */
export const itemLink = (key: string, id: number) => `${WEB_URL}#${key}=${id}`;

/** The sign at a stall: always the newest sale of this grower, so it is printed once. */
export const stallLink = (grower: string) => `${WEB_URL}#stall=${grower.toLowerCase()}`;
/** The grower in "#stall=<account>"; "bad" when the link was cut; null when the hash is something else. */
export function growerFromHash(hash: string): string | "bad" | null {
  if (!hash.startsWith("#stall=")) return null;
  const raw = hash.slice(7).toLowerCase();
  return /^0x[0-9a-f]{40}$/.test(raw) ? raw : "bad";
}

/** The id in "#<key>=<id>"; "bad" when the link was cut or mangled; null when the hash is something else. */
export function idFromHash(hash: string, key: string): number | "bad" | null {
  if (!hash.startsWith(`#${key}=`)) return null;
  const raw = hash.slice(key.length + 2);
  return /^\d{1,9}$/.test(raw) && Number(raw) > 0 ? Number(raw) : "bad";
}
