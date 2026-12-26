// What the layers above need from the outside, as interfaces. The Paseo adapters and the in-memory
// fakes both implement them, so nothing above src/chain knows which one it has.

import type { Failure } from "./errors.ts";

export type Hex = `0x${string}`;

// ---------------------------------------------------------------- the contract

/** One contract write, before any check. Build these in one typed file per product. */
export interface Call {
  fn: string;
  args: readonly unknown[];
  /** CASH base units the contract pulls from the signer. The adapter allows exactly this much. */
  takes?: bigint;
  /**
   * The contract's own checks, by reads. It runs only when an approval has to go first: the dry run
   * would then fail for want of the approval, so it cannot check anything. Throw a ChainError.
   */
  precheck?(): Promise<void>;
  /** A name that is never used twice, for sends the app follows by itself (tracked.ts). At most 64 bytes, no "/". */
  key?: string;
}

/** A checked call, ready for the review step. */
export interface Prepared {
  call: Call;
  /** CASH base units it takes from the signer. */
  takes: bigint;
  /** PAS planck held as a storage deposit, at most. 0n when `checked` is false. */
  deposit: bigint;
  /** False when an approval goes first, so no dry run was possible. */
  checked: boolean;
  /** Private to the adapter. */
  token: unknown;
}

export type Step =
  /** The app asks for the "send transactions" permission. Once per visit. */
  | { at: "permission" }
  /** The app asks the person to approve this call. */
  | { at: "approval" }
  /** Broadcast, not in a block yet (or a reorganization took it out of one). */
  | { at: "sending" };

export interface ContractEvent { name: string; args: Record<string, unknown> }

export type Finality = { ok: true; block: number } | { ok: false; failure: Failure };

/** A call that is in a block. */
export interface Landed {
  block: number;
  /** This contract's events in the transaction. Null when the sender could not see them: read the state. */
  events: ContractEvent[] | null;
  /** Settles when the block is final, and never rejects. */
  finalized: Promise<Finality>;
}

export interface Contract {
  readonly kind: "paseo" | "demo";
  /** The connected person's contract address (lower-case H160), or null. */
  me(): string | null;
  /** Unix seconds by the chain's clock. Use it for every deadline. */
  now(): number;
  /** Calls a view. Works before anyone signs in. */
  read<T>(fn: string, args?: readonly unknown[]): Promise<T>;
  /** CASH the connected account holds, or null when unknown. */
  cash(): Promise<bigint | null>;
  /** Checks a call without sending it. Throws a ChainError when it would fail. */
  prepare(call: Call): Promise<Prepared>;
  /** Signs and sends. Resolves once the call is in a block. */
  send(prepared: Prepared, onStep?: (step: Step) => void): Promise<Landed>;
}

// ---------------------------------------------------------------- live signals

export interface SignalFrom {
  /** The account the sender claims. Anyone can write any name here. */
  who: string;
  at: number;
}

/** Messages between phones that are open now. Never authoritative: the contract is. */
export interface Live<S> {
  live(): boolean;
  /** Replaces this account's last signal of the same kind in the room. False when it could not. */
  publish(room: string, signal: S): Promise<boolean>;
  subscribe(room: string, on: (signal: S, from: SignalFrom) => void): () => void;
}

// ---------------------------------------------------------------- storage on this device

export interface KV {
  readonly where: "app" | "browser" | "memory";
  get<T>(key: string): Promise<T | null>;
  set(key: string, value: unknown): Promise<void>;
  /** Calls `on` with the value now and after each change, the chat worker's writes included. */
  watch<T>(key: string, on: (value: T | null) => void): () => void;
}

// ---------------------------------------------------------------- files

/** Files named by their fingerprint: the 32-byte hash of what is in them. */
export interface Files {
  /** Stores bytes and returns their fingerprint. Needs the signed-in account. */
  put(bytes: Uint8Array): Promise<Hex>;
  /** The bytes with that fingerprint, checked, or null when nobody keeps them any more. */
  get(digest: Hex): Promise<Uint8Array | null>;
  /** When the network lets the bytes go, or null when it doesn't have them. */
  until(digest: Hex): Promise<Till | null>;
}
/** `at`: unix seconds, give or take a few. `stored`: stays the same until someone stores the bytes again. */
export interface Till { at: number; stored: number }
