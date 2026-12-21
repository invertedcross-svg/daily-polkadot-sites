// Sends that the app builds, signs, retries and follows by itself, even when the product or the app
// closes. Behind SWITCHES.trackedSend. A host without it answers "Unsupported", having taken
// nothing, and the adapter then signs the proven way.

import type { ProductId } from "@parity/product-sdk-host";
import { ChainError, type Failure } from "./errors.ts";
import type { Finality, Hex, Landed } from "./ports.ts";

const GROUP = "calls";
/** Time for the person to answer the app's prompt, then for the first block. */
const ANSWER_MS = 10 * 60_000;
const LAND_MS = 10 * 60_000;

type Host = NonNullable<Awaited<ReturnType<typeof import("@parity/product-sdk-host").getTruApi>>>;
/** The part of the host's signing client this file uses. */
export type TrackedSigning = Pick<Host["signing"], "createAndSubmitTransaction" | "observeGroup">;
type Request = Parameters<TrackedSigning["createAndSubmitTransaction"]>[0];

export interface TrackedCall {
  /** Never reuse one: the same key is refused, which is what stops a double send. */
  key: string;
  genesis: Hex;
  callData: Hex;
  /** The product's name, whose first account signs. */
  product: string;
}

/** Null when this host cannot do it and has taken nothing. */
export async function sendTracked(signing: TrackedSigning, call: TrackedCall, sending: () => void): Promise<Landed | null> {
  const request: Request = {
    name: { group: GROUP, key: call.key },
    origin: { tag: "ProductAccount", value: { dotNsIdentifier: call.product as ProductId, derivationIndex: { tag: "Index", value: 0 } } },
    genesisHash: call.genesis,
    callData: call.callData,
    retryRules: { maxRetries: 2, retryOn: { expired: true, rejected: true } },
  };
  const taken = await new Promise<"yes" | "unsupported">((resolve, reject) => {
    const timer = setTimeout(() => reject(new ChainError({ code: "unconfirmed" }, "unknown")), ANSWER_MS);
    signing.createAndSubmitTransaction(request).match(
      () => { clearTimeout(timer); resolve("yes"); },
      (e) => {
        clearTimeout(timer);
        if (e.tag === "Unsupported") { resolve("unsupported"); return; }
        if (e.tag === "Denied") { reject(new ChainError({ code: "declined" })); return; }
        if (e.tag === "Domain") { reject(refusal(e.value.value)); return; }
        reject(new ChainError({ code: "submit", detail: JSON.stringify(e).slice(0, 200) }, "unknown"));
      },
    ).then(undefined, (e: unknown) => { clearTimeout(timer); reject(e); });
  });
  if (taken === "unsupported") return null;
  sending();
  return follow(signing, call.key);
}

function refusal(e: { tag: string; value?: unknown }): ChainError {
  if (e.tag === "Rejected") return new ChainError({ code: "declined" });
  if (e.tag === "PermissionDenied") return new ChainError({ code: "no-account" });
  if (e.tag === "AlreadySubmitted") return new ChainError({ code: "already-sent" }, "unknown");
  return new ChainError({ code: "submit", detail: JSON.stringify(e).slice(0, 200) });
}

function follow(signing: TrackedSigning, key: string): Promise<Landed> {
  return new Promise((resolve, reject) => {
    let finish: (f: Finality) => void = () => undefined;
    const finalized = new Promise<Finality>((r) => { finish = r; });
    let block = 0;
    let sub: { unsubscribe(): void } | null = null;
    let over = false;
    const end = () => { over = true; clearTimeout(timer); sub?.unsubscribe(); };
    const fail = (failure: Failure, sent: "yes" | "no" | "unknown") => { end(); reject(new ChainError(failure, sent)); finish({ ok: false, failure }); };
    const timer = setTimeout(() => fail({ code: "unconfirmed" }, "unknown"), LAND_MS);
    const land = (n: number) => { block = n; resolve({ block, events: null, finalized }); };
    sub = signing.observeGroup({ request: { group: GROUP } }).subscribe({
      next: (group) => {
        const status = group.transactions.find((t) => t.key === key)?.status;
        if (!status || over) return;
        if (status.tag === "InBestBlock") land(Number(status.value.blockNumber));
        if (status.tag === "Finalized") {
          const n = Number(status.value.blockNumber ?? block);
          land(n);
          end();
          finish({ ok: true, block: n });
        }
        if (status.tag === "Failed") {
          if (status.value === "DispatchFailed") fail({ code: "dispatch", detail: "" }, "yes");
          else fail({ code: "submit", detail: status.value }, "no");
        }
      },
      // The app still follows the call: only our view of it is gone.
      error: () => { if (!over) fail({ code: "unconfirmed" }, "unknown"); },
    });
    if (over) sub.unsubscribe();
  });
}
