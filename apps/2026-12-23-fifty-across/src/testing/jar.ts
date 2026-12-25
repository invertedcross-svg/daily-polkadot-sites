// A tiny contract that holds money, for testing the engine under every product: the
// checks, the phases of a send and the refusals work the same for any contract. The product itself
// never uses it, it only tests the engine.

import type { Rules } from "../chain/fake.ts";
import type { Call, Contract } from "../chain/ports.ts";
import { parseCash } from "../domain/cash.ts";
import type { Script } from "../worker/bot.ts";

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

/** A chat for the jar, for testing the chat's engine. */
export const jarScript: Script = {
  words: {
    ask: "Reply with a number:", yes: "Yes", no: "No", dropped: "Dropped", sending: "Approve it", expired: "Expired", busy: "Busy", offline: "Offline", landed: "Landed", noAccount: "No account",
    failure: (f, sent, first = sent === "unknown" ? "It may still go through" : "Nothing changed") => `${first} (${f.code})`,
  },
  async look(contract) {
    const jar = await readJar(contract);
    return [{
      source: "jar", name: "Jar",
      events: [
        { key: "ready", text: "The jar is ready", catchUp: true },
        ...(jar.total >= 10_000_000n ? [{ key: "ten", text: "The jar reached 10", catchUp: false, notify: "The jar reached 10" }] : []),
      ],
      options: [{ id: "see", title: "See the jar" }, ...(jar.mine > 0n ? [{ id: "take", title: "Take it out" }] : [])],
    }];
  },
  async act(contract, _me, _room, option) {
    const jar = await readJar(contract);
    return option.id === "take" ? { call: takeCall(), review: `Take out ${jar.mine}?`, done: "Took it out" } : { say: `The jar holds ${jar.total}` };
  },
  async read(_contract, _me, _room, text) {
    const amount = parseCash(text);
    if (amount === null || amount === 0n) return { say: "Type an amount" };
    return { call: putCall(amount), review: `Put in ${amount}?`, done: "Put in" };
  },
};
