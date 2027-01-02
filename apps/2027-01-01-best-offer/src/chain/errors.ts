// Every way a call can fail, as a code with data. No sentences: the interface and the chat each
// write their own words per code. A switch over `code` lets the type checker find a missing one.

export type Failure =
  /** Not inside the Polkadot app or dot.li. The chain is reached through them, so only the demo works. */
  | { code: "no-host" }
  /** The app has not handed over the product's account (signed out, or a prompt is still open). */
  | { code: "no-account" }
  /** The person refused the "send transactions" permission. */
  | { code: "not-allowed" }
  /** The app did not store the photo. */
  | { code: "photo"; detail: string }
  /** The person turned this one call down in the app. */
  | { code: "declined" }
  /** A read or a connection got no answer in time. */
  | { code: "timeout"; during: string }
  /** The contract refused it. `name` is the Solidity error's name. */
  | { code: "reverted"; name: string; args: readonly unknown[] }
  /** The account holds less CASH than the call takes. Base units. */
  | { code: "cash-short"; need: bigint; have: bigint }
  /** The account cannot cover the fee or the storage deposit. */
  | { code: "fees-short"; /** What the app or the chain said about it. */ detail?: string }
  /** contracts/deployments.json has no address yet. */
  | { code: "not-deployed" }
  /** The address holds no contract. */
  | { code: "no-contract" }
  /** The chain could not run the dry run. */
  | { code: "dry-run"; detail: string }
  /** The transaction landed in a block and failed there. */
  | { code: "dispatch"; detail: string }
  /** It may still land. Never send it again by yourself: read the state first. */
  | { code: "unconfirmed" }
  /** The app already took a transaction under this key. */
  | { code: "already-sent" }
  /** The host or the node refused it. */
  | { code: "submit"; detail: string }
  /** Anything else: a bug, or a host answer nobody has seen yet. */
  | { code: "unexpected"; detail: string };

export type FailureCode = Failure["code"];

/** "no": nothing left the device. "yes": it reached a block and changed nothing. "unknown": it may still land. */
export type Sent = "no" | "yes" | "unknown";

export class ChainError extends Error {
  readonly failure: Failure;
  readonly sent: Sent;
  constructor(failure: Failure, sent: Sent = "no") {
    super(failure.code);
    this.name = "ChainError";
    this.failure = failure;
    this.sent = sent;
  }
}

export const detailOf = (e: unknown): string => (e instanceof Error ? e.message : typeof e === "string" ? e : "unknown").slice(0, 200);

/** Any thrown value as a ChainError. */
export const toChainError = (e: unknown): ChainError => (e instanceof ChainError ? e : new ChainError({ code: "unexpected", detail: detailOf(e) }, "unknown"));

/** What a failed signature or broadcast means, from the host's own text (it sends no codes on this path). */
export function submitFailure(message: string, broadcast: boolean): ChainError {
  if (broadcast) return new ChainError({ code: "submit", detail: message.slice(0, 200) }, "unknown");
  if (/reject|cancel|denied|declin/i.test(message)) return new ChainError({ code: "declined" });
  if (/payment|balance|funds/i.test(message)) return new ChainError({ code: "fees-short", detail: message.slice(0, 120) });
  return new ChainError({ code: "submit", detail: message.slice(0, 200) });
}
