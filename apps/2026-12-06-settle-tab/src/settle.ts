// Pure tab logic: balances and the fewest transfers that settle them.
export interface Person { id: string; name: string; addr?: string }
export interface Expense { id: string; what: string; amount: bigint; payer: string }
export interface Transfer { from: string; to: string; amount: bigint }

export const DECIMALS = 10; // PAS on Paseo Asset Hub
const UNIT = 10n ** BigInt(DECIMALS);

export function parsePas(text: string): bigint | null {
  const m = /^\s*(\d+)(?:\.(\d{0,10}))?\s*$/.exec(text);
  if (!m) return null;
  const frac = (m[2] ?? "").padEnd(DECIMALS, "0");
  return BigInt(m[1]) * UNIT + BigInt(frac || "0");
}

export function formatPas(v: bigint): string {
  const neg = v < 0n; const a = neg ? -v : v;
  const whole = a / UNIT; const frac = (a % UNIT).toString().padStart(DECIMALS, "0").slice(0, 4).replace(/0+$/, "");
  return `${neg ? "-" : ""}${whole}${frac ? "." + frac : ""} PAS`;
}

/** Net balance per person: positive means they are owed money. Remainders go to the payer. */
export function balances(people: Person[], expenses: Expense[], payments: Transfer[] = []): Map<string, bigint> {
  const bal = new Map(people.map((p) => [p.id, 0n] as [string, bigint]));
  if (people.length === 0) return bal;
  const n = BigInt(people.length);
  for (const e of expenses) {
    if (!bal.has(e.payer)) continue;
    const share = e.amount / n;
    const remainder = e.amount - share * n;
    for (const p of people) bal.set(p.id, bal.get(p.id)! - share);
    bal.set(e.payer, bal.get(e.payer)! + e.amount - remainder);
  }
  for (const t of payments) {
    if (!bal.has(t.from) || !bal.has(t.to)) continue;
    bal.set(t.from, bal.get(t.from)! + t.amount);
    bal.set(t.to, bal.get(t.to)! - t.amount);
  }
  return bal;
}

/** Greedy largest-debtor to largest-creditor matching: at most n-1 transfers. */
export function settle(bal: Map<string, bigint>): Transfer[] {
  const debtors = [...bal].filter(([, v]) => v < 0n).map(([id, v]) => ({ id, v: -v }));
  const creditors = [...bal].filter(([, v]) => v > 0n).map(([id, v]) => ({ id, v }));
  const out: Transfer[] = [];
  const byDesc = (a: { v: bigint }, b: { v: bigint }) => (a.v < b.v ? 1 : a.v > b.v ? -1 : 0);
  while (debtors.length && creditors.length) {
    debtors.sort(byDesc); creditors.sort(byDesc);
    const d = debtors[0], c = creditors[0];
    const amt = d.v < c.v ? d.v : c.v;
    out.push({ from: d.id, to: c.id, amount: amt });
    d.v -= amt; c.v -= amt;
    if (d.v === 0n) debtors.shift();
    if (c.v === 0n) creditors.shift();
  }
  return out;
}
