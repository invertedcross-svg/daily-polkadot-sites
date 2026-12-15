// What the interface needs from "the chain", so the real Paseo backend and the in-memory
// demo backend are interchangeable and the UI never knows which one it is talking to.

export type Phase = "none" | "sealing" | "revealing" | "agreeing" | "signed" | "disputed" | "lapsed";
export const PHASES: readonly Phase[] = ["none", "sealing", "revealing", "agreeing", "signed", "disputed", "lapsed"];
export type Hex = `0x${string}`;

export interface DrawView {
  id: number;
  host: string; // lower-case H160
  gate: string;
  createdAt: number; // unix seconds
  sealBy: number;
  revealBy: number; // 0 until everyone has sealed
  revealWindow: number;
  round: number;
  rooms: number;
  count: number;
  sealedCount: number;
  revealedCount: number;
  agreedCount: number;
  phase: Phase;
  resultHash: Hex;
  meta: Uint8Array;
}

export interface MemberView {
  who: string;
  name: Uint8Array;
  hasSealed: boolean;
  revealed: boolean;
  bid: Uint8Array;
  agreed: Hex;
  joinedAt: number;
}

export type Call =
  | { fn: "create"; gate: string; rooms: number; sealBy: number; revealWindow: number; meta: Uint8Array; name: Uint8Array }
  | { fn: "join"; id: number; name: Uint8Array; v: number; r: Hex; s: Hex }
  | { fn: "leave"; id: number }
  | { fn: "remove"; id: number; who: string }
  | { fn: "rename"; id: number; name: Uint8Array }
  | { fn: "extend"; id: number; sealBy: number }
  | { fn: "seal"; id: number; commitment: Hex }
  | { fn: "reveal"; id: number; bid: Uint8Array }
  | { fn: "agree"; id: number; resultHash: Hex }
  | { fn: "object"; id: number }
  | { fn: "reopen"; id: number; sealBy: number };

/** A checked call, ready to sign: what it will cost and the backend's own handle on it. */
export interface Prepared {
  call: Call;
  deposit: bigint; // planck of PAS held as a storage deposit, at most
  token: unknown;
}

export type SendStatus = "permission" | "signing" | "broadcasting" | "in-block" | "done";

export interface Backend {
  readonly kind: "paseo" | "demo";
  /** The connected person's contract address (lower-case H160), or null. */
  me(): string | null;
  /** Current time as the chain sees it, in unix seconds. */
  now(): number;
  nextId(): Promise<number>;
  getDraw(id: number): Promise<DrawView | null>;
  getMembers(id: number): Promise<MemberView[]>;
  drawsOf(who: string): Promise<number[]>;
  inviteHash(id: number, who: string): Promise<Hex>;
  /** Dry-run the call. Throws a ChainError with plain words when it would fail. */
  prepare(call: Call): Promise<Prepared>;
  /** Sign and send. Resolves once the call is in a block. */
  send(p: Prepared, onStatus?: (s: SendStatus) => void): Promise<{ block: number }>;
  /** Free test PAS, when known. */
  balance(): Promise<bigint | null>;
}

export class ChainError extends Error {
  constructor(message: string, readonly code: string = "unknown", readonly nothingSent = true) { super(message); }
}

/** Contract errors in plain words, for people. */
export const ERROR_WORDS: Record<string, string> = {
  NoDraw: "There's no draw with that number on Paseo.",
  WrongPhase: "The draw has moved on since this page was loaded.",
  NotHost: "Only the person who started the draw can do that.",
  NotMember: "You're not in this draw yet.",
  AlreadyMember: "You're already in this draw.",
  Full: "Every room already has someone. Ask the host to add a room.",
  BadInvite: "This invite link doesn't open this draw. Ask for a fresh link.",
  BadInput: "Something in the form isn't allowed. Check the dates and rooms.",
  TooBig: "That's too long to store. Shorten the names.",
  SealTaken: "That sealed bid matches someone else's, so it was refused. Seal again.",
  SealMismatch: "Your revealed bid doesn't match the one you sealed.",
  AlreadyDone: "That's already done.",
  TooManyDraws: "You're in the most draws one account can hold (40).",
};
