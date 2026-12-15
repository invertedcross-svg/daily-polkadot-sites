// Game-day roll call over the statement store: each player who has a place says "on my way",
// "running late (ETA)", "here" or "can't make it now". One statement per player (the store
// keeps the latest per account and channel). Inside the Polkadot app the host signs statements
// with the product's allowance key, which is not the contract account, so a signer can't always
// be matched to an entry. The rules: a statement whose signer is the player's own account is
// verified and outranks any other; otherwise the first signer heard for a player is pinned and
// statements about that player from any other key are ignored.

import { keccak256, hexToBytes, type Hex } from "../chain/hash.ts";

export type Signal = "omw" | "late" | "here" | "out";
export const SIGNALS: readonly Signal[] = ["omw", "late", "here", "out"];
export const SIGNAL_WORDS: Record<Signal, string> = { omw: "On my way", late: "Running late", here: "Here", out: "Can't make it" };

export interface Payload { v: 1; s: Signal; eta?: number; a: string; at: number }

export interface Heard { data: unknown; signerHex?: string }

export interface Mark { signal: Signal; eta?: number; at: number; verified: boolean; by?: string }

/** pallet-revive's address for a 32-byte account: keccak256(pubkey)[12..], as deriveH160 does. */
export function h160OfPublicKey(pub: Hex): string {
  const b = hexToBytes(pub);
  if (b.length !== 32) throw new Error("need 32 bytes");
  if (b.subarray(20).every((x) => x === 0xee)) return ("0x" + pub.slice(2, 42)).toLowerCase();
  return ("0x" + keccak256(b).slice(26)).toLowerCase();
}

export function makePayload(signal: Signal, account: string, now: number, eta?: number): Payload {
  const p: Payload = { v: 1, s: signal, a: account.toLowerCase(), at: now };
  if (signal === "late" && eta !== undefined) p.eta = Math.max(1, Math.min(120, Math.round(eta)));
  return p;
}

function valid(d: unknown): d is Payload {
  if (!d || typeof d !== "object") return false;
  const p = d as Record<string, unknown>;
  return p.v === 1 && SIGNALS.includes(p.s as Signal) && typeof p.a === "string" && /^0x[0-9a-f]{40}$/.test(p.a) &&
    typeof p.at === "number" && Number.isFinite(p.at) && (p.eta === undefined || (typeof p.eta === "number" && p.eta >= 1 && p.eta <= 120));
}

/**
 * Fold what was heard into one mark per player with a place. Ignores junk, people without a
 * place, and anything older than what we already have for that player. A statement signed by
 * the player's own account is verified; an unverified one never replaces a verified one, and
 * once a signer is pinned for a player, other keys can't speak for them.
 */
export function fold(prev: ReadonlyMap<string, Mark>, heard: readonly Heard[], players: ReadonlySet<string>): Map<string, Mark> {
  const out = new Map(prev);
  for (const h of heard) {
    if (!valid(h.data)) continue;
    const p = h.data;
    if (!players.has(p.a)) continue;
    const by = h.signerHex?.toLowerCase();
    let verified = false;
    if (by) {
      try { verified = h160OfPublicKey(by as Hex) === p.a; } catch { continue; }
    }
    const old = out.get(p.a);
    if (old) {
      if (old.verified && !verified) continue;
      if (!verified && old.by && by !== old.by) continue;
      if (old.verified === verified && old.at > p.at) continue;
    }
    out.set(p.a, { signal: p.s, eta: p.eta, at: p.at, verified, by });
  }
  return out;
}

export interface Tally { here: number; omw: number; late: number; out: number; silent: number }

export function tally(marks: ReadonlyMap<string, Mark>, players: ReadonlySet<string>): Tally {
  const t: Tally = { here: 0, omw: 0, late: 0, out: 0, silent: 0 };
  for (const a of players) {
    const m = marks.get(a);
    if (!m) t.silent++;
    else t[m.signal]++;
  }
  return t;
}

export const topicOf = (sessionId: number) => `fair-shake/v1/rollcall/${sessionId}`;
