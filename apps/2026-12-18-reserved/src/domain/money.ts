// Money. Open Chair takes deposits in CASH, the coin the Polkadot app shows: on Paseo Asset Hub it is the
// pUSD asset (id 50000413, 6 decimals), which the Reserved contract holds through the asset's ERC20 address.
// Amounts stay in CASH base units (1 CASH = 1,000,000 units), exactly as the contract keeps them,
// and are shown in dollars, since CASH is a dollar coin. Exact integer arithmetic throughout.

export const UNIT = 1_000_000n;
export const MAX_ASK = 1_000_000n * UNIT;

/** "400", "400.50", "1,250", "$12.5" -> base units. Null for anything else. */
export function parseDollars(text: string): bigint | null {
  const t = text.trim().replace(/[$\s]/g, "").replace(/,(?=\d{3}(\D|$))/g, "");
  const m = /^(\d{1,9})(?:[.,](\d{1,2}))?$/.exec(t);
  if (!m) return null;
  const u = BigInt(m[1]) * UNIT + BigInt((m[2] ?? "").padEnd(2, "0")) * (UNIT / 100n);
  return u > 0n && u <= MAX_ASK ? u : null;
}

/** 400_000_000n -> "$400"; cents only when there are some: "$12.50". */
export function dollars(units: bigint): string {
  const neg = units < 0n;
  const u = neg ? -units : units;
  const cents = (u * 100n) / UNIT;
  const whole = cents / 100n;
  const c = cents % 100n;
  return (neg ? "-" : "") + "$" + whole.toLocaleString("en-US") + (c ? "." + c.toString().padStart(2, "0") : "");
}

/** "$18k", "$2.6k", "$950": for tight spaces like the budget bars' scale. */
export function short(units: bigint): string {
  const whole = Number(units / UNIT);
  if (whole >= 10_000) return `$${Math.round(whole / 1000)}k`;
  if (whole >= 1_000) return `$${(Math.floor(whole / 100) / 10).toString()}k`;
  return dollars(units);
}

/** The exact CASH figure for the review sheet: "400 CASH", "0.000001 CASH". */
export function cash(units: bigint): string {
  const whole = units / UNIT;
  const frac = (units % UNIT).toString().padStart(6, "0").replace(/0+$/, "");
  return `${whole.toLocaleString("en-US")}${frac ? "." + frac : ""} CASH`;
}

/** Share of a whole in [0, 1], safe for zero. */
export function share(part: bigint, whole: bigint): number {
  if (whole <= 0n) return 0;
  const p = Number((part * 10_000n) / whole) / 10_000;
  return Math.max(0, Math.min(1, p));
}
