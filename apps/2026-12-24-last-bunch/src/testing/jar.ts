// KEEP THIS FILE. A tiny contract that holds money, for testing the engine under every product: the
// checks, the phases of a send and the refusals work the same for any contract. The product itself
// never uses it, so the engine's tests keep passing when you delete the EXAMPLE files.

import type { Rules } from "../chain/fake.ts";
import type { Call, Contract } from "../chain/ports.ts";

export const putCall = (amount: bigint): Call => ({ fn: "put", args: [amount], takes: amount });
export const takeCall = (): Call => ({ fn: "take", args: [] });

export async function readJar(c: Contract): Promise<{ total: bigint; mine: bigint }> {
  const [total, mine] = await Promise.all([c.read<bigint>("total"), c.read<bigint>("held", [c.me()])]);
  return { total, mine };
}

export const rules: Rules<{ jar: Map<string, bigint> }> = {
  initial: () => ({ jar: new Map() }),
  views: {
    total: (s) => [...s.jar.values()].reduce((a, b) => a + b, 0n),
    held: (s, [who]) => s.jar.get(String(who).toLowerCase()) ?? 0n,
  },
  calls: {
    put: (s, [amount], ctx) => {
      if ((amount as bigint) <= 0n) ctx.fail("NothingToPut");
      ctx.pull(amount as bigint, "NoCash");
      s.jar.set(ctx.me, (s.jar.get(ctx.me) ?? 0n) + (amount as bigint));
      ctx.emit("Put", { who: ctx.me, amount });
    },
    take: (s, _args, ctx) => {
      const mine = s.jar.get(ctx.me) ?? ctx.fail("NothingToTake");
      s.jar.delete(ctx.me);
      ctx.pay(ctx.me, mine);
      ctx.emit("Taken", { who: ctx.me, amount: mine });
    },
  },
};
