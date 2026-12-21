// Follows one signed transaction from the app's prompt to a final block.

import { ChainError, detailOf, submitFailure } from "./errors.ts";
import type { ContractEvent, Finality, Landed, Step } from "./ports.ts";

type TxEvent =
  | { type: "created" | "broadcasted" | "notInBestBlock" }
  | { type: "inBestBlock" | "finalized"; ok: boolean; block: { number: number }; events: unknown; dispatchError?: unknown };

interface Stream { subscribe(o: { next(e: TxEvent): void; error(e: unknown): void }): { unsubscribe(): void } }
export interface Watchable { createSubmitAndWatch(signer: unknown, options: unknown): Stream }

/** People may take minutes over the app's prompt. After broadcast a block should follow within seconds. */
export const LIMITS = { sign: 10 * 60_000, land: 150_000, finalize: 180_000 };

export function watch(submit: () => Stream, onStep: (step: Step) => void, decode: (events: unknown) => ContractEvent[], limits = LIMITS): Promise<Landed> {
  return new Promise((resolve, reject) => {
    let finish: (f: Finality) => void = () => undefined;
    const finalized = new Promise<Finality>((r) => { finish = r; });
    let sub: { unsubscribe(): void } | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let broadcast = false;
    let over = false;

    const end = () => { over = true; clearTimeout(timer); try { sub?.unsubscribe(); } catch { /* gone */ } };
    // Before the first block this rejects the send. After it, only `finalized` can still change.
    const fail = (e: ChainError) => { if (over) return; end(); reject(e); finish({ ok: false, failure: e.failure }); };
    const unconfirmed = () => fail(new ChainError({ code: "unconfirmed" }, "unknown"));
    const within = (ms: number) => { clearTimeout(timer); timer = setTimeout(unconfirmed, ms); };

    within(limits.sign);
    try {
      sub = submit().subscribe({
        next: (e) => {
          if (over) return;
          switch (e.type) {
            case "created": return;
            case "broadcasted":
              broadcast = true;
              within(limits.land);
              return onStep({ at: "sending" });
            case "notInBestBlock":
              within(limits.land);
              return onStep({ at: "sending" });
            case "inBestBlock":
            case "finalized":
              if (!e.ok) return fail(new ChainError({ code: "dispatch", detail: detailOf(JSON.stringify(e.dispatchError, (_k, v: unknown) => (typeof v === "bigint" ? v.toString() : v))) }, "yes"));
              resolve({ block: e.block.number, events: decode(e.events), finalized });
              if (e.type === "inBestBlock") return within(limits.finalize);
              end();
              return finish({ ok: true, block: e.block.number });
          }
        },
        error: (e) => fail(submitFailure(detailOf(e), broadcast)),
      });
      if (over) sub.unsubscribe();
    } catch (e) {
      fail(submitFailure(detailOf(e), broadcast));
    }
  });
}
