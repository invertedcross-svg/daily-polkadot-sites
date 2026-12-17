// The fund's rules, as plain functions. The contract (contracts/OpenBooks.sol) is the authority;
// these mirror it so the page can explain a request before anyone signs, the demo can run the
// same rules in memory, and the chat can say who still has to sign. Property tests in
// fund.test.ts check that the mirror never lets a line overspend.

export type State = "open" | "paid" | "refused" | "withdrawn" | "expired";
export const STATES: State[] = ["open", "paid", "refused", "withdrawn", "expired"];
/** Personhood as the precompile reports it: 0 none, 1 lite, 2 full, 255 no answer. */
export type Person = 0 | 1 | 2 | 255;
export const verified = (p: Person) => p === 1 || p === 2;

export const REQUEST_DAYS = 30;
export const NO_LINE = 0xffff_ffff;

export interface Line { name: string; approved: bigint; spent: bigint; held: bigint }

export interface FundInfo {
  address: string; // lower-case H160
  name: string;
  purpose: string;
  threshold: number;
  curators: string[]; // lower-case H160s
  curatorLine: number; // NO_LINE when none
  peopleOnly: boolean;
  createdAt: number; // unix seconds
  createdBlock: number;
  referendum: number | null; // noted by a curator
  approvedTotal: bigint;
  spentTotal: bigint;
  heldTotal: bigint;
  toppedUp: bigint;
  balance: bigint;
  requestCount: number;
}

export interface Request {
  id: number;
  line: number;
  payee: string;
  amount: bigint;
  purpose: string;
  link: string;
  askedAt: number;
  expiresAt: number;
  settledAt: number;
  payeePerson: Person;
  payeeIsCurator: boolean;
  needed: number;
  signatures: number;
  refusals: number;
  signedMask: number;
  refusedMask: number;
  state: State;
}

export interface Fund { info: FundInfo; lines: Line[]; requests: Request[] }

export const left = (l: Line) => l.approved - l.spent - l.held;

/** How many signatures a payout needs, by the contract's rule. */
export function neededFor(threshold: number, curatorCount: number, payeePerson: Person, payeeIsCurator: boolean): number {
  if (payeeIsCurator) return Math.min(threshold, curatorCount - 1);
  return verified(payeePerson) ? threshold : curatorCount;
}

/** Why the contract would turn an ask down, in the contract's own error names, or null. */
export function askProblem(f: Fund, line: number, amount: bigint, purpose: string, link: string, payeeIsCurator: boolean): string | null {
  if (line < 0 || line >= f.lines.length) return "BadRequest";
  const words = new TextEncoder();
  const pl = words.encode(purpose).length;
  if (amount <= 0n || pl === 0 || pl > 160 || words.encode(link).length > 200) return "BadRequest";
  if (amount > left(f.lines[line])) return "OverLine";
  if (payeeIsCurator && line !== f.info.curatorLine) return "CuratorPayWrongLine";
  return null;
}

/** Each curator's mark on a request: signed, said no or not yet. */
export function marks(r: Request, curatorCount: number): ("signed" | "refused" | "waiting")[] {
  return Array.from({ length: curatorCount }, (_, i) => (r.signedMask & (1 << i) ? "signed" : r.refusedMask & (1 << i) ? "refused" : "waiting"));
}

/** What a curator may do on a request right now. */
export function curatorCan(f: Fund, r: Request, who: string, now: number): { sign: boolean; refuse: boolean; why?: string } {
  const i = f.info.curators.indexOf(who.toLowerCase());
  if (i < 0) return { sign: false, refuse: false, why: "NotCurator" };
  if (r.state !== "open") return { sign: false, refuse: false, why: "NotOpen" };
  if (now > r.expiresAt) return { sign: false, refuse: false, why: "TooLate" };
  if ((r.signedMask | r.refusedMask) & (1 << i)) return { sign: false, refuse: false, why: "AlreadyVoted" };
  if (r.payee.toLowerCase() === who.toLowerCase()) return { sign: false, refuse: true, why: "SelfSign" };
  if (r.signatures + 1 >= r.needed && f.info.balance < r.amount) return { sign: false, refuse: true, why: "NotFunded" };
  return { sign: true, refuse: true };
}

/** One line of the budget sheet as fractions of what voters approved, for the bars. */
export function barOf(l: Line, pending = 0n) {
  const a = l.approved > 0n ? l.approved : 1n;
  const frac = (x: bigint) => Math.max(0, Math.min(1, Number((x * 10_000n) / a) / 10_000));
  const spent = frac(l.spent), held = frac(l.held);
  // What's left is the rest of the bar, so the three always fill it exactly.
  return { spent, held, pending: frac(pending), left: Math.max(0, 1 - spent - held) };
}

/** Plain words for a request's state, from the payee's side. */
export function stateWords(r: Request, now: number): string {
  switch (r.state) {
    case "paid": return "Paid";
    case "refused": return "Turned down";
    case "withdrawn": return "Withdrawn";
    case "expired": return "Expired unsigned";
    case "open": {
      if (now > r.expiresAt) return "Expired unsigned";
      const more = r.needed - r.signatures;
      return `${r.signatures} of ${r.needed} signed, ${more} more to pay`;
    }
  }
}

/** Requests whose amount is held on a line, newest first. */
export const openRequests = (f: Fund, now: number) => f.requests.filter((r) => r.state === "open" && now <= r.expiresAt).slice().reverse();

/** What the fund holds that didn't come through topUp: treasury spends and other plain transfers. */
export function fromTreasury(info: FundInfo): bigint {
  const inTotal = info.balance + info.spentTotal;
  return inTotal > info.toppedUp ? inTotal - info.toppedUp : 0n;
}

export function shortAddr(a: string) { return a.length > 12 ? `${a.slice(0, 6)}…${a.slice(-4)}` : a; }

/** "in 29 days", "in 5 hours", "2 days ago", "just now". */
export function when(at: number, now: number): string {
  const d = at - now;
  const abs = Math.abs(d);
  // Block times and the device clock drift by seconds, so a request made a moment ago can look a little in the future.
  if (abs < 90) return "just now";
  const unit = abs >= 86_400 ? [Math.round(abs / 86_400), "day"] as const : abs >= 3600 ? [Math.round(abs / 3600), "hour"] as const : [Math.max(1, Math.round(abs / 60)), "minute"] as const;
  const s = `${unit[0]} ${unit[1]}${unit[0] === 1 ? "" : "s"}`;
  return d >= 0 ? `in ${s}` : `${s} ago`;
}
