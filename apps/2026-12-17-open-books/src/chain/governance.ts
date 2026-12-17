// Reads OpenGov on Asset Hub for one fund: which referenda propose money for the fund's account,
// whether they passed, whether the proposal came after the fund's lines were fixed, and which
// Treasury spends pay the fund. Kept apart from the chain client so tests can feed it plain data.
//
// A fund contract's Substrate account is its H160 followed by twelve 0xEE bytes. Storage values
// come back decoded (accounts as SS58 text, hashes as Binary), so matching looks for the account
// in every form it can take: the 32-byte hex, the 20-byte hex and SS58 under the common prefixes.

import { AccountId } from "polkadot-api";
import type { Governance, RefProposal, TreasurySpend } from "./types.ts";

export interface GovReader {
  query: {
    Referenda: {
      ReferendumCount: { getValue(o?: object): Promise<number> };
      ReferendumInfoFor: { getValue(i: number, o?: object): Promise<unknown> };
    };
    Preimage?: { PreimageFor: { getValue(key: [unknown, number], o?: object): Promise<unknown> } };
    Treasury?: { Spends: { getEntries(o?: object): Promise<{ keyArgs: [number]; value: unknown }[]> } };
    ParachainSystem?: { LastRelayChainBlockNumber: { getValue(o?: object): Promise<number> } };
  };
  /** Decodes a call's bytes to its pallet and arguments, or null when it can't. */
  decode(bytes: Uint8Array): Promise<unknown>;
}

const LOOK = 40; // newest referenda to scan
const RELAY_BLOCK_SECONDS = 6;

/** On Asset Hub, Referenda counts relay chain blocks, not Asset Hub blocks: compare by time instead. */
export interface RelayClock { relayNow: number; nowSec: number; createdAt: number }

/** Whether a referendum submitted at a relay block came after the fund was made; null when too close to call. */
export function submittedAfter(submitted: number, c: RelayClock): boolean | null {
  const at = c.nowSec - (c.relayNow - submitted) * RELAY_BLOCK_SECONDS;
  if (Math.abs(at - c.createdAt) < 60) return null;
  return at > c.createdAt;
}

export function fundAccount(h160: string): Uint8Array {
  const hex = h160.replace(/^0x/, "").toLowerCase();
  const out = new Uint8Array(32).fill(0xee);
  for (let i = 0; i < 20; i++) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return out;
}

const toHex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");

/** Every text form the fund's account can take inside decoded chain data. */
export function accountForms(h160: string): string[] {
  const acc = fundAccount(h160);
  const forms = [toHex(acc), h160.replace(/^0x/, "").toLowerCase()];
  for (const prefix of [0, 42]) {
    try { forms.push(AccountId(prefix).dec(acc)); } catch { /* skip */ }
  }
  return forms;
}

/** Decoded chain data as text, with binaries as hex and bigints as numbers, for matching. */
export function flat(v: unknown): string {
  return JSON.stringify(v, (_k, x) => {
    if (typeof x === "bigint") return x.toString();
    if (x && typeof x === "object" && typeof (x as { asHex?: unknown }).asHex === "function") return (x as { asHex(): string }).asHex();
    if (x instanceof Uint8Array) return "0x" + toHex(x);
    return x;
  }) ?? "";
}

export const mentions = (v: unknown, forms: string[]) => {
  const s = flat(v).toLowerCase();
  return forms.some((f) => s.includes(f.toLowerCase()));
};

function bytesOf(v: unknown): Uint8Array | null {
  if (v instanceof Uint8Array) return v;
  // polkadot-api 3 hands back byte fields as hex text.
  if (typeof v === "string" && /^0x([0-9a-f]{2})*$/i.test(v)) return Uint8Array.from(v.slice(2).match(/../g) ?? [], (x) => parseInt(x, 16));
  if (v && typeof v === "object" && typeof (v as { asBytes?: unknown }).asBytes === "function") return (v as { asBytes(): Uint8Array }).asBytes();
  return null;
}

const containsBytes = (hay: Uint8Array, needle: Uint8Array) => {
  outer: for (let i = 0; i + needle.length <= hay.length; i++) {
    for (let j = 0; j < needle.length; j++) if (hay[i + j] !== needle[j]) continue outer;
    return true;
  }
  return false;
};

/** "Treasury.spend", "Utility.batch_all", ... from a decoded call. */
export function callName(c: unknown): string | null {
  const o = c as { type?: string; value?: { type?: string } } | null;
  return o?.type && o.value?.type ? `${o.type}.${o.value.type}` : null;
}

/** The amount of the first Treasury spend inside a decoded call that pays the fund. */
export function spendAmount(c: unknown, forms: string[]): bigint | null {
  const o = c as { type?: string; value?: { type?: string; value?: Record<string, unknown> } } | null;
  if (!o || typeof o !== "object") return null;
  if (o.type === "Treasury" && (o.value?.type === "spend" || o.value?.type === "spend_local")) {
    const args = o.value.value ?? {};
    if (mentions(args.beneficiary, forms)) return BigInt(args.amount as bigint);
  }
  for (const v of Object.values(o as Record<string, unknown>)) {
    if (Array.isArray(v)) for (const x of v) { const a = spendAmount(x, forms); if (a !== null) return a; }
    else if (v && typeof v === "object") { const a = spendAmount(v, forms); if (a !== null) return a; }
  }
  return null;
}

const STATUS: Record<string, RefProposal["status"]> = {
  Ongoing: "ongoing", Approved: "approved", Rejected: "rejected", Cancelled: "cancelled", TimedOut: "timedout", Killed: "killed",
};

/** Reads one referendum and works out whether it proposes money for the fund. */
export async function readReferendum(r: GovReader, index: number, h160: string, createdBlock: number, clock?: RelayClock): Promise<RefProposal | null> {
  const info = (await r.query.Referenda.ReferendumInfoFor.getValue(index, { at: "best" })) as { type: string; value: unknown } | undefined;
  if (!info) return null;
  const forms = accountForms(h160);
  const status = STATUS[info.type] ?? "unknown";
  const base: RefProposal = { index, status, track: null, submitted: null, ended: null, ayes: null, nays: null, namesFund: false, afterFund: null, amount: null, call: null };
  if (info.type !== "Ongoing") {
    // Finished referenda keep only the block they ended at; their proposal is gone from storage.
    const v = info.value as unknown[] | number;
    base.ended = Array.isArray(v) ? Number(v[0]) : typeof v === "number" ? v : null;
    return base;
  }
  const o = info.value as { track: number; proposal: { type: string; value: unknown }; submitted: number; tally?: { ayes: bigint; nays: bigint }; deciding?: unknown; decision_deposit?: unknown };
  base.track = Number(o.track);
  base.submitted = Number(o.submitted);
  base.deciding = o.deciding != null;
  base.ayes = o.tally ? BigInt(o.tally.ayes) : null;
  base.nays = o.tally ? BigInt(o.tally.nays) : null;
  base.afterFund = clock ? submittedAfter(base.submitted, clock) : createdBlock > 0 ? base.submitted >= createdBlock : null;
  let bytes: Uint8Array | null = null;
  if (o.proposal.type === "Inline") bytes = bytesOf(o.proposal.value);
  if (o.proposal.type === "Lookup" && r.query.Preimage) {
    const { hash, len } = o.proposal.value as { hash: unknown; len: number };
    try { bytes = bytesOf(await r.query.Preimage.PreimageFor.getValue([hash, len], { at: "best" })); } catch { bytes = null; }
  }
  if (!bytes) return base;
  const acc = fundAccount(h160);
  base.namesFund = containsBytes(bytes, acc) || containsBytes(bytes, acc.slice(0, 20));
  try {
    const call = await r.decode(bytes);
    if (call) {
      base.call = callName(call);
      base.amount = spendAmount(call, forms);
      if (base.amount !== null) base.namesFund = true;
    }
  } catch { /* raw match only */ }
  return base;
}

export async function scanGovernance(r: GovReader, h160: string, createdBlock: number, noted: number | null, createdAt?: number): Promise<Governance> {
  const out: Governance = { looked: 0, total: 0, proposals: [], spends: [], noted: null, notedIndex: noted };
  let clock: RelayClock | undefined;
  if (createdAt && r.query.ParachainSystem) {
    try {
      const relayNow = Number(await r.query.ParachainSystem.LastRelayChainBlockNumber.getValue({ at: "best" }));
      if (relayNow > 0) clock = { relayNow, nowSec: Math.floor(Date.now() / 1000), createdAt };
    } catch { /* fall back to blocks */ }
  }
  try {
    out.total = Number(await r.query.Referenda.ReferendumCount.getValue({ at: "best" }));
    const from = Math.max(0, out.total - LOOK);
    const idx = Array.from({ length: out.total - from }, (_, k) => out.total - 1 - k);
    const seen = await Promise.all(idx.map((i) => readReferendum(r, i, h160, createdBlock, clock).catch(() => null)));
    out.looked = idx.length;
    out.proposals = seen.filter((p): p is RefProposal => !!p && p.namesFund);
    if (noted !== null) out.noted = seen.find((p) => p?.index === noted) ?? (await readReferendum(r, noted, h160, createdBlock, clock).catch(() => null));
  } catch {
    out.error = "Paseo's referenda couldn't be read just now.";
  }
  try {
    const forms = accountForms(h160);
    const entries = (await r.query.Treasury?.Spends.getEntries({ at: "best" })) ?? [];
    out.spends = entries.filter((e) => mentions((e.value as { beneficiary?: unknown }).beneficiary, forms)).map((e): TreasurySpend => {
      const v = e.value as { amount?: bigint; status?: { type?: string } | string };
      const st = typeof v.status === "string" ? v.status : v.status?.type ?? "Pending";
      return { index: Number(e.keyArgs[0]), amount: v.amount !== undefined ? BigInt(v.amount) : null, status: st };
    });
  } catch {
    out.error ??= "Paseo's treasury spends couldn't be read just now.";
  }
  return out;
}
