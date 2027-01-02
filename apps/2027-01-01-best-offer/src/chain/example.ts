// EXAMPLE, replace it: the one typed file between a product and its contract. It holds
// - the calls, with the CASH each one takes;
// - the views, decoded into domain types;
// - the same rules for the fake;
// - the live signals, checked field by field because anyone can send anything.

import * as jar from "../domain/example.ts";
import type { Rules } from "./fake.ts";
import type { Call, Contract } from "./ports.ts";
import type { SignalCodec } from "./statements.ts";

export const putCall = (amount: bigint): Call => ({ fn: "put", args: [amount], takes: amount });
export const takeCall = (): Call => ({ fn: "take", args: [] });

export interface JarView { total: bigint; mine: bigint }
export async function readJar(c: Contract): Promise<JarView> {
  const me = c.me();
  const [total, mine] = await Promise.all([c.read<bigint>("total"), me ? c.read<bigint>("held", [me]) : 0n]);
  return { total, mine };
}

export const rules: Rules<{ jar: jar.Jar }> = {
  initial: () => ({ jar: new Map() }),
  views: {
    total: (s) => jar.total(s.jar),
    held: (s, [who]) => s.jar.get(String(who).toLowerCase()) ?? 0n,
  },
  calls: {
    put: (s, [amount], ctx) => {
      const next = jar.put(s.jar, ctx.me, amount as bigint) ?? ctx.fail("NothingToPut");
      ctx.pull(amount as bigint, "NoCash");
      s.jar = next;
      ctx.emit("Put", { who: ctx.me, amount });
    },
    take: (s, _args, ctx) => {
      const out = jar.take(s.jar, ctx.me) ?? ctx.fail("NothingToTake");
      s.jar = out.jar;
      ctx.pay(ctx.me, out.amount);
      ctx.emit("Taken", { who: ctx.me, amount: out.amount });
    },
  },
};

/** "Someone is typing an amount", the smallest useful live signal. */
export interface Signal { kind: "typing"; amount: string }
export const signals: SignalCodec<Signal> = {
  kind: (s) => s.kind,
  parse: (x) => {
    if (typeof x !== "object" || x === null) return null;
    const { kind, amount } = x as Record<string, unknown>;
    return kind === "typing" && typeof amount === "string" && /^\d{1,20}$/.test(amount) ? { kind, amount } : null;
  },
};
