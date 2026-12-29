// EXAMPLE, delete it: the jar's rules, exactly as contracts/Example.sol has them.
// Files in this folder are pure: no SDK, no clock and no randomness except passed in.

/** Who holds what, in CASH base units. */
export type Jar = ReadonlyMap<string, bigint>;

export const total = (jar: Jar): bigint => [...jar.values()].reduce((a, b) => a + b, 0n);

/** Null when the contract would refuse it. */
export function put(jar: Jar, who: string, amount: bigint): Jar | null {
  return amount > 0n ? new Map(jar).set(who, (jar.get(who) ?? 0n) + amount) : null;
}

/** What comes out, and the jar after it. Null when the contract would refuse it. */
export function take(jar: Jar, who: string): { jar: Jar; amount: bigint } | null {
  const amount = jar.get(who) ?? 0n;
  if (amount === 0n) return null;
  const next = new Map(jar);
  next.delete(who);
  return { jar: next, amount };
}
