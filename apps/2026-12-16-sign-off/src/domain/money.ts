// Money. Paseo's PAS has 10 decimals ("planck"); pallet-revive contracts count in planck times
// NativeToEthRatio (1e8), so an amount stored in the contract has 18 decimals. Sign Off is a
// Paseo demo of a euro product, so one test PAS is shown as €1 everywhere except the review
// sheet, which shows both. Everything here is exact integer arithmetic.

export const PLANCK_PER_PAS = 10_000_000_000n;
export const RATIO = 100_000_000n; // Revive.NativeToEthRatio on Paseo Next (probe, 15 Dec 2026)
export const MAX_PLANCK = 10n ** 22n; // the contract's MAX_AMOUNT (1e30 units) in planck

export const toUnits = (planck: bigint): bigint => planck * RATIO;
export const toPlanck = (units: bigint): bigint => units / RATIO;

/** "600", "600.50", "1,250" -> planck. Null for anything else (over 2 decimals, negatives, zero, junk). */
export function parseEuros(text: string): bigint | null {
  const t = text.trim().replace(/[€\s]/g, "").replace(/,(?=\d{3}(\D|$))/g, "");
  const m = /^(\d{1,9})(?:[.,](\d{1,2}))?$/.exec(t);
  if (!m) return null;
  const p = BigInt(m[1]) * PLANCK_PER_PAS + BigInt((m[2] ?? "").padEnd(2, "0")) * (PLANCK_PER_PAS / 100n);
  return p > 0n && p <= MAX_PLANCK ? p : null;
}

/** 6_000_000_000_000n -> "€600"; cents only when there are some: "€12.50". */
export function euros(planck: bigint): string {
  const neg = planck < 0n;
  const p = neg ? -planck : planck;
  const cents = (p * 100n) / PLANCK_PER_PAS; // rounds down to the cent
  const whole = cents / 100n;
  const c = cents % 100n;
  const s = whole.toLocaleString("en-GB") + (c ? "." + c.toString().padStart(2, "0") : "");
  return (neg ? "−" : "") + "€" + s;
}

/** The exact PAS figure for the review sheet: "600 PAS", "0.0001 PAS". */
export function pas(planck: bigint): string {
  const whole = planck / PLANCK_PER_PAS;
  const frac = (planck % PLANCK_PER_PAS).toString().padStart(10, "0").replace(/0+$/, "");
  return `${whole.toLocaleString("en-GB")}${frac ? "." + frac : ""} PAS`;
}

/** The kickoff share, rounded down exactly as the contract does (on 18-decimal units). */
export function kickoffOf(amountPlanck: bigint, bps: number): bigint {
  return toPlanck((toUnits(amountPlanck) * BigInt(bps)) / 10_000n);
}

/** Kickoff and rest always add up to the amount (the rest takes any rounding). */
export function split(amountPlanck: bigint, bps: number): { kickoff: bigint; rest: bigint } {
  const kickoff = kickoffOf(amountPlanck, bps);
  return { kickoff, rest: amountPlanck - kickoff };
}
