// The deployed contract's address and ABI, and what its bytes mean. Pure: no network.
// When you replace the example contract, change the two imports and NAME.

import { decodeErrorResult, decodeEventLog, bytesToHex, type Abi } from "viem";
import artifact from "../../contracts/build/GoingDutch.json" with { type: "json" };
import book from "../../contracts/deployments.json" with { type: "json" };
import { ChainError } from "./errors.ts";
import type { ContractEvent, Hex } from "./ports.ts";

const NAME = "GoingDutch";
const ZERO = "0x0000000000000000000000000000000000000000";

export const ABI = artifact.abi as unknown as Abi;
/** The zero address until the deploy workflow has written the real one. */
export const ADDRESS = ((book.contracts as Record<string, { address?: string }>)[NAME]?.address ?? ZERO).toLowerCase() as Hex;
export const DEPLOYED = ADDRESS !== ZERO;

/** Bytes as lower-case hex from whatever the chain client hands over (hex, bytes or a Binary). */
export function hexOf(v: unknown): Hex | null {
  if (typeof v === "string") return v.startsWith("0x") ? (v.toLowerCase() as Hex) : null;
  if (v instanceof Uint8Array) return bytesToHex(v);
  if (typeof v === "object" && v !== null && typeof (v as { asHex?: unknown }).asHex === "function") return (v as { asHex(): string }).asHex().toLowerCase() as Hex;
  return null;
}

/** A revert's data as a failure carrying the Solidity error's name and arguments. */
export function revertOf(data: Hex): ChainError {
  try {
    const e = decodeErrorResult({ abi: ABI, data });
    return new ChainError({ code: "reverted", name: e.errorName, args: (e.args ?? []) as readonly unknown[] });
  } catch {
    return new ChainError({ code: "reverted", name: "Unknown", args: [] });
  }
}

/** This contract's own events among a transaction's events. Unreadable entries are skipped. */
export function eventsOf(events: unknown, address: Hex = ADDRESS): ContractEvent[] {
  const found: ContractEvent[] = [];
  if (!Array.isArray(events)) return found;
  for (const e of events as { type?: unknown; value?: { type?: unknown; value?: unknown } }[]) {
    if (e?.type !== "Revive" || e.value?.type !== "ContractEmitted") continue;
    const body = (e.value.value ?? {}) as { contract?: unknown; data?: unknown; topics?: unknown };
    if (hexOf(body.contract) !== address) continue;
    const data = hexOf(body.data);
    const topics = Array.isArray(body.topics) ? (body.topics as unknown[]).map(hexOf) : [];
    if (!data || topics.length === 0 || topics.some((t) => t === null)) continue;
    try {
      const d = decodeEventLog({ abi: ABI, data, topics: topics as [Hex, ...Hex[]] }) as unknown as { eventName: string; args?: Record<string, unknown> };
      found.push({ name: d.eventName, args: d.args ?? {} });
    } catch { /* an event the ABI does not know */ }
  }
  return found;
}
