// Money. Paseo's PAS has 10 decimals ("planck"); pallet-revive contracts count in planck times
// NativeToEthRatio (1e8), so a fee stored in the contract has 18 decimals. Everything here is
// exact integer arithmetic.

export const PLANCK_PER_PAS = 10_000_000_000n;
export const RATIO = 100_000_000n; // Revive.NativeToEthRatio on Paseo Next (probe, 15 Dec 2026)

/** "6", "6.5", "0.25" -> planck. Null for anything else (more than 10 decimals, negatives, junk). */
export function parsePas(text: string): bigint | null {
  const t = text.trim().replace(",", ".");
  const m = /^(\d{1,9})(?:\.(\d{1,10}))?$/.exec(t);
  if (!m) return null;
  return BigInt(m[1]) * PLANCK_PER_PAS + BigInt((m[2] ?? "").padEnd(10, "0") || "0");
}

export const toUnits = (planck: bigint): bigint => planck * RATIO;
export const toPlanck = (units: bigint): bigint => units / RATIO;

export type Currency = "PAS" | "EUR";

/** 60000000000n -> "6 PAS" (or "€6" in the demo, where 1 PAS stands in for €1). */
export function money(planck: bigint, cur: Currency = "PAS"): string {
  const neg = planck < 0n;
  const p = neg ? -planck : planck;
  const whole = p / PLANCK_PER_PAS;
  const frac = (p % PLANCK_PER_PAS).toString().padStart(10, "0").replace(/0+$/, "");
  const f = cur === "EUR" ? (frac ? "." + frac.padEnd(2, "0").slice(0, 2) : "") : frac ? "." + frac.slice(0, 4) : "";
  const s = `${whole.toLocaleString("en-GB")}${f}`;
  return (neg ? "−" : "") + (cur === "EUR" ? `€${s}` : `${s} PAS`);
}
