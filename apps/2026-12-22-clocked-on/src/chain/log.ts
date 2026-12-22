// The one typed file between the product and ShiftLog.sol: the call, the views, and the same rules
// for the fake. Lines go through here sealed; src/domain/seal.ts says what is inside.

import { keyOf, openLog, printOf, seal, SIZE, START, type Sealed } from "../domain/seal.ts";
import type { Entry, Line } from "../domain/shifts.ts";
import type { Chain } from "../domain/record.ts";
import { withTrueYes } from "../domain/yes.ts";
import type { Rules } from "./fake.ts";
import type { Call, Contract, Hex } from "./ports.ts";

/** Lines linesOf returns at once. The contract has the same limit. */
const PAGE = 60;

/** Writes line number `index`. The network takes only the next number, so a repeat cannot count twice. */
export const writeCall = (index: number, entry: Entry, who: string, secret: Uint8Array): Call =>
  ({ fn: "write", args: [BigInt(index), seal(entry, keyOf(secret, who, index))] });

interface Raw { at: bigint | number; print: string; body: string }
const clean = ({ at, print, body }: Raw): Sealed => ({ at: Number(at), print: print as Hex, body: body as Hex });

/** An account's lines from place `from`, up to `count` of them. */
export async function readLines(c: Contract, who: string, from = 0, count = Infinity): Promise<Sealed[]> {
  const all: Sealed[] = [];
  while (all.length < count) {
    const want = Math.min(PAGE, count - all.length);
    const page = await c.read<readonly Raw[]>("linesOf", [who, BigInt(from + all.length), BigInt(want)]);
    all.push(...page.map(clean));
    if (page.length < want) break;
  }
  return all;
}

export interface Log { who: string | null; sealed: Sealed[]; lines: Line[]; /** Lines this phone cannot open. */ shut: number }

/** Her own log, opened. `have` is what this page read before: only what came after it is read again. */
export async function readLog(c: Contract, secret: Uint8Array, have: readonly Sealed[] = []): Promise<Log> {
  const who = c.me();
  if (!who) return { who, sealed: [], lines: [], shut: 0 };
  const sealed = [...have, ...(await readLines(c, who, have.length))];
  const { lines, shut } = openLog(sealed, who, secret);
  return { who, sealed, lines: withTrueYes(lines, who, sealed), shut };
}

/** The network's lines behind a record, with one more on each side. */
export async function readChain(c: Contract, r: { who: string; from: number; lines: readonly unknown[] }): Promise<Chain> {
  const start = Math.max(0, r.from - 1);
  const run = await readLines(c, r.who, start, r.from - start + r.lines.length + 1);
  const mine = run.slice(r.from - start);
  return { before: r.from > 0 ? run[0] ?? null : null, lines: mine.slice(0, r.lines.length), after: mine[r.lines.length] ?? null };
}

export interface LogState { logs: Map<string, Sealed[]> }

export const rules: Rules<LogState> = {
  initial: () => ({ logs: new Map() }),
  views: {
    linesOf: (s, [who, from, max]) => (s.logs.get(String(who).toLowerCase()) ?? []).slice(Number(from), Number(from) + Math.min(PAGE, Number(max))),
    count: (s, [who]) => BigInt(s.logs.get(String(who).toLowerCase())?.length ?? 0),
    head: (s, [who]) => s.logs.get(String(who).toLowerCase())?.at(-1)?.print ?? START,
  },
  calls: {
    write: (s, [index, body], ctx) => {
      const mine = s.logs.get(ctx.me) ?? [];
      const size = (String(body).length - 2) / 2;
      if (Number(index) !== mine.length) ctx.fail("NotNext", BigInt(mine.length));
      if (size !== SIZE) ctx.fail("WrongSize", BigInt(size));
      const print = printOf(mine.at(-1)?.print ?? START, ctx.me, mine.length, ctx.now, body as Hex);
      s.logs.set(ctx.me, [...mine, { at: ctx.now, print, body: body as Hex }]);
      ctx.emit("Written", { who: ctx.me, index, at: BigInt(ctx.now), print });
    },
  },
};
