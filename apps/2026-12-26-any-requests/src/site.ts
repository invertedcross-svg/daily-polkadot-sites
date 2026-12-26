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

/** A link to one night: it opens in any browser, and from there in the app. */
export const nightLink = (id: number) => `${WEB_URL}#night=${id}`;
/** The sign on the piano: always this player's newest night, so it is printed once. */
export const playerLink = (player: string) => `${WEB_URL}#player=${player.toLowerCase()}`;

/** The id in "#<key>=<id>"; "bad" when the link was cut or mangled; null when the hash is something else. */
export function idFromHash(hash: string, key: string): number | "bad" | null {
  if (!hash.startsWith(`#${key}=`)) return null;
  const raw = hash.slice(key.length + 2);
  return /^\d{1,9}$/.test(raw) && Number(raw) > 0 ? Number(raw) : "bad";
}
/** The player in "#player=<account>", told apart the same way. */
export function playerFromHash(hash: string): string | "bad" | null {
  if (!hash.startsWith("#player=")) return null;
  const raw = hash.slice(8).toLowerCase();
  return /^0x[0-9a-f]{40}$/.test(raw) ? raw : "bad";
}
