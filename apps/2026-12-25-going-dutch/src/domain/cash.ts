// CASH amounts, in base units exactly as the contract keeps them. 6 decimals, integers throughout.

export const CASH_DECIMALS = 6;
/** One CASH. */
export const UNIT = 10n ** BigInt(CASH_DECIMALS);

/**
 * "2", "2.50", "1,234.5", "$0.75" as base units. Null for anything else: negative, more than 6
 * decimals, empty.
 */
export function parseCash(text: string): bigint | null {
  const m = /^\$?\s*(\d{1,3}(?:,\d{3})+|\d+)?(?:\.(\d{0,6}))?$/.exec(text.trim());
  if (!m || (m[1] === undefined && !m[2])) return null;
  return BigInt((m[1] ?? "0").replace(/,/g, "")) * UNIT + BigInt((m[2] ?? "").padEnd(CASH_DECIMALS, "0"));
}

/** The exact figure with no symbol: "44", "30.80", "0.000001", "1,234.50". It never rounds. */
export function formatCash(units: bigint): string {
  const u = units < 0n ? -units : units;
  const whole = (u / UNIT).toString().replace(/\B(?=(\d{3})+$)/g, ",");
  const cents = (u % UNIT).toString().padStart(CASH_DECIMALS, "0").replace(/0{1,4}$/, "");
  return `${units < 0n ? "-" : ""}${whole}${u % UNIT === 0n ? "" : `.${cents}`}`;
}
