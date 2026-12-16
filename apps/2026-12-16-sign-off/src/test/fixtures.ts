// Shared test helpers: fixed accounts, fixed times and terms built the way the page builds them.

import { inviteHash } from "../domain/crypto.ts";
import { DAY, type Terms } from "../domain/job.ts";
import { PLANCK_PER_PAS } from "../domain/money.ts";

export const ANA = "0x00000000000000000000000000000000000000a1";
export const MARCO = "0x00000000000000000000000000000000000000b2";
export const INES = "0x00000000000000000000000000000000000000c3";
/** Mon 7 Dec 2026, 13:30 UTC (14:30 in Valletta). */
export const T0 = Date.UTC(2026, 11, 7, 13, 30) / 1000;
export const LINK = new Uint8Array(16).map((_, n) => n + 1);
export const SECRET = new Uint8Array(32).map((_, n) => 200 - n);
export const PAS = (n: number) => BigInt(n) * PLANCK_PER_PAS;

export function terms(over: Partial<Terms> = {}, now = T0): Terms {
  return {
    sealedTerms: "0x" + "07".repeat(64), items: 3, amount: PAS(600), kickoffBps: 5000,
    deliverBy: now + 4 * DAY, rounds: 2, reviewDays: 5, turnaroundDays: 3, peopleOnly: false,
    inviteHash: inviteHash(LINK), ...over,
  };
}

import { FakeChain } from "../chain/fake.ts";
import { keyHash, toHex } from "../domain/crypto.ts";
import { sealWords, type Words } from "../domain/words.ts";
import { KeyRing, type KV } from "../state/keys.ts";

export const WORDS: Words = {
  title: "Logo for Harbour Street Roasters", checklist: ["Two logo concepts", "Final logo in SVG and PNG", "One-page colour guide"],
  from: "Ana Vella", to: "Marco Ferreira", toOrg: "Harbour Street Roasters", tz: "Europe/Malta",
};

export class MemKV implements KV {
  m = new Map<string, string>();
  async get<T>(k: string) { const v = this.m.get(k); return v ? (JSON.parse(v) as T) : null; }
  async set(k: string, v: unknown) { this.m.set(k, JSON.stringify(v)); }
}

/** A chain with Ana's logo job written, and key rings for Ana's and Marco's devices. */
export async function world(o: { rounds?: number } = {}) {
  const chain = new FakeChain({ now: T0, people: { [ANA]: 2, [MARCO]: 2 }, balances: { [MARCO]: PAS(2000) } });
  const ana = new KeyRing(new MemKV());
  const marco = new KeyRing(new MemKV());
  const sealed = await sealWords(LINK, WORDS);
  const id = chain.run(ANA, { fn: "create", terms: terms({ sealedTerms: sealed, rounds: o.rounds ?? 2 }) });
  await ana.saveLink(id, LINK);
  await ana.saveSecret(id, SECRET);
  await marco.saveLink(id, LINK);
  const deliver = { fn: "deliver" as const, id, previewCid: "bafkprev", filesCid: "bafkfiles", keyHash: keyHash(SECRET) };
  return { chain, ana, marco, id, deliver, secretHex: toHex(SECRET) };
}
