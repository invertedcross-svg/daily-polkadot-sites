// Money. Entries and prizes are in CASH, the dollar coin the Polkadot app shows (pUSD on Paseo Asset
// Hub, 6 decimals), kept in base units exactly as the contract keeps them and shown in dollars.
// Exact integer arithmetic throughout.

export const CASH_DECIMALS = 6;
export const UNIT = 10n ** BigInt(CASH_DECIMALS);

const group3 = (whole: bigint) => whole.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");

/**
 * Dollars for people: "$44", "$30.80", "$0.01", "$1,234.50". Whole dollars drop ".00"; otherwise two
 * decimals, or as many as it takes (up to 6) when there is something below a cent: "$0.000001".
 * Never rounds.
 */
export function formatCash(units: bigint): string {
  const neg = units < 0n;
  const u = neg ? -units : units;
  const whole = u / UNIT;
  const frac = u % UNIT;
  let tail = "";
  if (frac !== 0n) {
    const digits = frac.toString().padStart(CASH_DECIMALS, "0").replace(/0+$/, "");
    tail = "." + digits.padEnd(2, "0");
  }
  return `${neg ? "-" : ""}$${group3(whole)}${tail}`;
}

/** The exact figure for the review sheet: "30.800000 CASH", "1,234.500000 CASH". */
export function exactCash(units: bigint): string {
  const neg = units < 0n;
  const u = neg ? -units : units;
  return `${neg ? "-" : ""}${group3(u / UNIT)}.${(u % UNIT).toString().padStart(CASH_DECIMALS, "0")} CASH`;
}

/**
 * "2", "2.5", "$2.50", " 0.75 ", "1,234.50" -> base units; at most 6 decimals. Null for anything
 * else, negatives included.
 */
export function parseDollars(s: string): bigint | null {
  const t = s.trim().replace(/^\$\s*/, "");
  const m = /^(\d{1,3}(?:,\d{3})+|\d+)?(?:\.(\d{0,6}))?$/.exec(t);
  if (!m) return null;
  const wholeText: string | undefined = m[1];
  const fracText: string | undefined = m[2];
  if (wholeText === undefined && !fracText) return null; // "", ".", "$"
  const whole = wholeText === undefined ? 0n : BigInt(wholeText.replace(/,/g, ""));
  const frac = fracText ? BigInt(fracText.padEnd(CASH_DECIMALS, "0")) : 0n;
  return whole * UNIT + frac;
}
