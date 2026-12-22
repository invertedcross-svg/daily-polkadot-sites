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

/** A link someone else opens, in any browser. `hash` is "#record=...", "#ask=..." or "#yes=...". */
export const itemUrl = (hash: string): string => WEB_URL + hash;
export type LinkKind = "record" | "ask" | "yes";
/** What kind of link this hash is, or null for anything else. The rest of it is checked where it is read. */
export const linkIn = (hash: string): LinkKind | null => (/^#(record|ask|yes)=/.exec(hash)?.[1] as LinkKind | undefined) ?? null;
