// The invite gate. Each draw stores the address of a key derived from the invite link; to join,
// your site signs (draw, your address) with that key and the contract checks the signature.
// A copied signature is useless to anyone else, and the key never leaves the link.

import type { Hex } from "./types.ts";

const viem = () => import("viem");
const accounts = () => import("viem/accounts");

export async function gateAddress(pk: Hex): Promise<string> {
  return (await accounts()).privateKeyToAccount(pk).address.toLowerCase();
}

export async function signInvite(pk: Hex, hash: Hex): Promise<{ v: number; r: Hex; s: Hex }> {
  const [{ privateKeyToAccount }, { parseSignature }] = await Promise.all([accounts(), viem()]);
  const sig = parseSignature(await privateKeyToAccount(pk).signMessage({ message: { raw: hash } }));
  return { v: Number(sig.v ?? BigInt(sig.yParity + 27)), r: sig.r, s: sig.s };
}

export async function checkInviteSig(hash: Hex, v: number, r: Hex, s: Hex, gate: string): Promise<boolean> {
  try {
    const { recoverMessageAddress, serializeSignature } = await viem();
    const who = await recoverMessageAddress({ message: { raw: hash }, signature: serializeSignature({ r, s, v: BigInt(v) }) });
    return who.toLowerCase() === gate.toLowerCase();
  } catch { return false; }
}
