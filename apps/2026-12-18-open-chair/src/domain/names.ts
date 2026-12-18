// What to call an account. A chair on chain only knows addresses; the page and the chat use a name
// when they know one: "you", a name from the demo, Paseo's public test accounts, or the short address.

import { shortAddr } from "./chair.ts";

/** Paseo's well-known test accounts (the //Alice, //Bob ... development keys), by contract address. */
export const TEST_ACCOUNTS: Record<string, string> = {
  "0x9621dde636de098b43efb0fa9b61facfe328f99d": "Alice (test account)",
  "0x41dccbd49b26c50d34355ed86ff0fa9e489d1e01": "Bob (test account)",
  "0xe2235a2ffe0354b27a6a1c543be6bf2920ff2134": "Charlie (test account)",
  "0xa799a942f85792ddc0028a7dd32b582e75d5e57b": "Dave (test account)",
};

export type Names = Record<string, string>;

export function nameOf(addr: string, me: string | null, names: Names = {}, capital = false): string {
  const a = addr.toLowerCase();
  if (me && a === me.toLowerCase()) return capital ? "You" : "you";
  return names[a] ?? TEST_ACCOUNTS[a] ?? shortAddr(a);
}

/** A first name only, for tight places: "Alice", "Andre", "0x41dc…1e01". */
export const firstName = (addr: string, me: string | null, names: Names = {}) => nameOf(addr, me, names, true).replace(/ \(.*\)$/, "");
