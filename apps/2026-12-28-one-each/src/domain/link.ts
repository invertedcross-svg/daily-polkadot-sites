// A giveaway's link: its number, and nothing that anyone needs to keep secret.
import { idFromHash } from "../site.ts";

export const giveHash = (id: number): string => `#one=${id}`;
export const readGive = (hash: string): number | "bad" | null => idFromHash(hash, "one");
