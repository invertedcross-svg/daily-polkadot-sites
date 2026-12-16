// Money. Sign Off pays in CASH, the coin the Polkadot app shows: on Paseo Asset Hub it is the pUSD
// asset (id 50000413, 6 decimals), which the contract holds through the asset's ERC20 address.
// Amounts are kept in CASH base units (1 CASH = 1,000,000 units), exactly as the contract stores
// them, and shown in dollars, since CASH is a dollar coin. The review sheet also shows the exact
// CASH figure. Everything here is exact integer arithmetic.

export const UNIT = 1_000_000n; // base units per CASH
export const MAX_AMOUNT = 1_000_000n * UNIT; // the contract's MAX_AMOUNT: one million CASH

/** "600", "600.50", "1,250", "$12.5" -> base units. Null for anything else (over 2 decimals, negatives, zero, junk). */
export function parseDollars(text: string): bigint | null {
  const t = text.trim().replace(/[$\s]/g, "").replace(/,(?=\d{3}(\D|$))/g, "");
  const m = /^(\d{1,9})(?:[.,](\d{1,2}))?$/.exec(t);
  if (!m) return null;
  const u = BigInt(m[1]) * UNIT + BigInt((m[2] ?? "").padEnd(2, "0")) * (UNIT / 100n);
  return u > 0n && u <= MAX_AMOUNT ? u : null;
}

/** 600_000_000n -> "$600"; cents only when there are some: "$12.50". */
export function dollars(units: bigint): string {
  const neg = units < 0n;
  const u = neg ? -units : units;
  const cents = (u * 100n) / UNIT; // rounds down to the cent
  const whole = cents / 100n;
  const c = cents % 100n;
  const s = whole.toLocaleString("en-US") + (c ? "." + c.toString().padStart(2, "0") : "");
  return (neg ? "−" : "") + "$" + s;
}

/** The exact CASH figure for the review sheet: "600 CASH", "0.000001 CASH". */
export function cash(units: bigint): string {
  const whole = units / UNIT;
  const frac = (units % UNIT).toString().padStart(6, "0").replace(/0+$/, "");
  return `${whole.toLocaleString("en-US")}${frac ? "." + frac : ""} CASH`;
}

/** The kickoff share, rounded down exactly as the contract does. */
export function kickoffOf(amount: bigint, bps: number): bigint {
  return (amount * BigInt(bps)) / 10_000n;
}

/** Kickoff and rest always add up to the amount (the rest takes any rounding). */
export function split(amount: bigint, bps: number): { kickoff: bigint; rest: bigint } {
  const kickoff = kickoffOf(amount, bps);
  return { kickoff, rest: amount - kickoff };
}
