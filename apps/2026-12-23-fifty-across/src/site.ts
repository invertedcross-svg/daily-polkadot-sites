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

/** A link to one item, for sending: it opens in any browser. itemLink("p", 12) ends in "#p=12". */
export const itemLink = (key: string, id: number) => `${WEB_URL}#${key}=${id}`;

/** The id in "#<key>=<id>"; "bad" when the link was cut or mangled; null when the hash is something else. */
export function idFromHash(hash: string, key: string): number | "bad" | null {
  if (!hash.startsWith(`#${key}=`)) return null;
  const raw = hash.slice(key.length + 2);
  return /^\d{1,9}$/.test(raw) && Number(raw) > 0 ? Number(raw) : "bad";
}
