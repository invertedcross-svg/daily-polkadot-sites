// The one typed file between the page and the log contract: the call, the view, and the same rules
// for the fake. Stage 4 seals `body` before it leaves the phone, and links each line to the last.

import { pack, SIZE, unpack, type Entry, type Line } from "../domain/shifts.ts";
import type { Rules } from "./fake.ts";
import type { Call, Contract } from "./ports.ts";

/** Writes line number `index`. The network takes only the next number, so a repeat cannot count twice. */
export const writeCall = (index: number, entry: Entry): Call => ({ fn: "write", args: [index, pack(entry)] });

interface Stored { body: string; at: number }

export async function readLog(c: Contract): Promise<Line[]> {
  const me = c.me();
  if (!me) return [];
  const stored = await c.read<Stored[]>("linesOf", [me]);
  return stored.flatMap(({ body, at }) => { const e = unpack(body); return e ? [{ ...e, at: Number(at) }] : []; });
}

export interface LogState { logs: Map<string, Stored[]> }

export const rules: Rules<LogState> = {
  initial: () => ({ logs: new Map() }),
  views: { linesOf: (s, [who]) => s.logs.get(String(who).toLowerCase()) ?? [] },
  calls: {
    write: (s, [index, body], ctx) => {
      const mine = s.logs.get(ctx.me) ?? [];
      if (index !== mine.length) ctx.fail("NotNext", mine.length);
      if (String(body).length !== 2 + SIZE * 2) ctx.fail("WrongSize");
      s.logs.set(ctx.me, [...mine, { body: String(body), at: ctx.now }]);
      ctx.emit("Written", { who: ctx.me, index, at: ctx.now });
    },
  },
};
