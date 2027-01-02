// One contract write, from the check to a final block. The machine is a pure function, and createTx
// drives it. Every step a person can wait on is a phase, and every failure is a code (errors.ts).
//
//   idle > checking > review > permission > approval > sending > in-block > finalized
//   any phase after idle can end in failed

import { toChainError, type Failure, type Sent } from "../chain/errors.ts";
import type { Call, Contract, ContractEvent, Landed, Prepared, Step } from "../chain/ports.ts";
import { createStore, type Store } from "./store.ts";

export type TxPhase =
  | { phase: "idle" }
  | { phase: "checking"; call: Call }
  /** Show the amount, who gets it and what cannot be undone. Then confirm() or reset(). */
  | { phase: "review"; prepared: Prepared }
  | { phase: "permission" | "approval" | "sending"; prepared: Prepared }
  | { phase: "in-block" | "finalized"; prepared: Prepared; block: number; events: ContractEvent[] | null }
  /** `at` is the phase it failed in. */
  | { phase: "failed"; call: Call; failure: Failure; sent: Sent; at: TxPhase["phase"] };

export type TxEvent =
  | { type: "check"; call: Call }
  | { type: "checked"; prepared: Prepared }
  | { type: "confirm" }
  | { type: "step"; step: Step }
  | { type: "landed"; block: number; events: ContractEvent[] | null }
  | { type: "finalized"; block: number }
  | { type: "failed"; failure: Failure; sent: Sent }
  | { type: "reset" };

/** True while a signature or a broadcast is out: the app cannot take it back. */
export const underway = (s: TxPhase): boolean => s.phase === "permission" || s.phase === "approval" || s.phase === "sending";
/** Whether sending the same call again is safe. When it is not, read the contract first. */
export const canRetry = (s: TxPhase): boolean => s.phase === "failed" && s.sent !== "unknown";

/** Events that do not fit the phase change nothing, so a double tap or a late answer is harmless. */
export function txReduce(s: TxPhase, e: TxEvent): TxPhase {
  switch (e.type) {
    case "check":
      return underway(s) ? s : { phase: "checking", call: e.call };
    case "checked":
      return s.phase === "checking" ? { phase: "review", prepared: e.prepared } : s;
    case "confirm":
      return s.phase === "review" ? { phase: "approval", prepared: s.prepared } : s;
    case "step":
      // "sending" after a block means a reorganization took the block away.
      if (underway(s) || (s.phase === "in-block" && e.step.at === "sending")) return { phase: e.step.at, prepared: (s as { prepared: Prepared }).prepared };
      return s;
    case "landed":
      return underway(s) ? { phase: "in-block", prepared: (s as { prepared: Prepared }).prepared, block: e.block, events: e.events } : s;
    case "finalized":
      if (s.phase === "in-block") return { ...s, phase: "finalized", block: e.block };
      return s.phase === "sending" ? { phase: "finalized", prepared: s.prepared, block: e.block, events: null } : s;
    case "failed":
      if (s.phase === "idle" || s.phase === "finalized" || s.phase === "failed") return s;
      return { phase: "failed", call: s.phase === "checking" ? s.call : s.prepared.call, failure: e.failure, sent: e.sent, at: s.phase };
    case "reset":
      return underway(s) ? s : { phase: "idle" };
  }
}

export interface Tx {
  state: Store<TxPhase>;
  /** Checks a call and stops at "review" or "failed". `broken` is why the call could not even be made. */
  check(call: Call, broken?: unknown): Promise<void>;
  /** The person's own confirming tap. Always ask for it: the app may sign without a prompt. */
  confirm(): Promise<void>;
  /** Back to idle. Refused while a signature or a broadcast is out. */
  reset(): void;
}

/** `onLanded` runs once the call is in a block: refresh whatever it changed. */
export function createTx(contract: () => Promise<Contract>, onLanded: (landed: Landed, call: Call) => void = () => undefined): Tx {
  const state = createStore<TxPhase>({ phase: "idle" });
  let run = 0; // answers from an older run are dropped
  const go = (e: TxEvent) => state.set((s) => txReduce(s, e));
  const failed = (e: unknown) => { const c = toChainError(e); go({ type: "failed", failure: c.failure, sent: c.sent }); };
  return {
    state,
    async check(call, broken) {
      if (underway(state.get())) return;
      const mine = ++run;
      go({ type: "check", call });
      try {
        if (broken !== undefined) throw broken;
        const prepared = await (await contract()).prepare(call);
        if (mine === run) go({ type: "checked", prepared });
      } catch (e) {
        // Nothing is sent by a check, whatever went wrong in it.
        if (mine === run) go({ type: "failed", failure: toChainError(e).failure, sent: "no" });
      }
    },
    async confirm() {
      const s = state.get();
      if (s.phase !== "review") return;
      const mine = run;
      go({ type: "confirm" });
      try {
        const landed = await (await contract()).send(s.prepared, (step) => { if (mine === run) go({ type: "step", step }); });
        if (mine === run) go({ type: "landed", block: landed.block, events: landed.events });
        try { onLanded(landed, s.prepared.call); } catch { /* a listener's problem stays there */ }
        void landed.finalized.then((f) => {
          if (mine !== run) return;
          if (f.ok) go({ type: "finalized", block: f.block });
          else go({ type: "failed", failure: f.failure, sent: f.failure.code === "dispatch" ? "yes" : "unknown" });
        });
      } catch (e) {
        if (mine === run) failed(e);
      }
    },
    reset() {
      if (underway(state.get())) return;
      run++;
      go({ type: "reset" });
    },
  };
}
