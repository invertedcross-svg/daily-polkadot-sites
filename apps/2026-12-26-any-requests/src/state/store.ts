// A small store, and writes that show before they land.

export interface Store<S> {
  get(): S;
  /** Replaces the state, or changes some of its fields. */
  set(next: Partial<S> | ((s: S) => S)): void;
  /** Called after every change. Returns the unsubscribe. */
  subscribe(f: (s: S) => void): () => void;
}

export function createStore<S extends object>(initial: S): Store<S> {
  let state = initial;
  const listeners = new Set<(s: S) => void>();
  return {
    get: () => state,
    set: (next) => {
      const to = typeof next === "function" ? next(state) : { ...state, ...next };
      if (to === state) return;
      state = to;
      for (const f of [...listeners]) f(state);
    },
    subscribe: (f) => { listeners.add(f); return () => { listeners.delete(f); }; },
  };
}

/** What the chain confirmed, plus the person's own writes still on their way. */
export interface Optimistic<S> {
  confirmed: S;
  pending: readonly { id: string; apply(s: S): S }[];
}

export const confirmedAs = <S>(confirmed: S): Optimistic<S> => ({ confirmed, pending: [] });
/** The state to show. Mark what is pending: never show it as done. */
export const shown = <S>(o: Optimistic<S>): S => o.pending.reduce((s, op) => op.apply(s), o.confirmed);
/** A write starts. The same id twice counts once. */
export const begin = <S>(o: Optimistic<S>, id: string, apply: (s: S) => S): Optimistic<S> =>
  (o.pending.some((p) => p.id === id) ? o : { ...o, pending: [...o.pending, { id, apply }] });
/** A write failed: its effect goes away. */
export const rollBack = <S>(o: Optimistic<S>, id: string): Optimistic<S> => ({ ...o, pending: o.pending.filter((p) => p.id !== id) });
/** Fresh state from the chain. Name the writes it already contains, so they do not count twice. */
export const refresh = <S>(o: Optimistic<S>, confirmed: S, landed: readonly string[] = []): Optimistic<S> => ({ confirmed, pending: o.pending.filter((p) => !landed.includes(p.id)) });
