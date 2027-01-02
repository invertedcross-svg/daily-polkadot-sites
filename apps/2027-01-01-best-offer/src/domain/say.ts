// Sums and names inside sentences, the same on the page and in the chat.

import { formatCash } from "./cash.ts";

export const money = (units: bigint): string => `$${formatCash(units)}`;
/** "Leo’s", "James’". */
export const whose = (name: string): string => `${name}\u2019${/s$/i.test(name) ? "" : "s"}`;
export const count = (n: number, one: string, many = `${one}s`): string => `${n} ${n === 1 ? one : many}`;
