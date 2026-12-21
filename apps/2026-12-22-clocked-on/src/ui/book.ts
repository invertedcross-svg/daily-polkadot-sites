// What the first screen shows and does: her lines, the one being sent, and where they go.
// The same for the sample and for her own log.

import { readLog, writeCall } from "../chain/log.ts";
import type { Contract } from "../chain/ports.ts";
import { HOME_TIME, sample, ZONE, type Stage } from "../demo/sample.ts";
import { openStage } from "../demo/scenario.ts";
import type { Kind, Line } from "../domain/shifts.ts";
import type { App } from "../state/app.ts";
import { createStore, type Store } from "../state/store.ts";
import type { Tx } from "../state/tx.ts";
import { failed } from "./words.ts";

export interface Page {
  /** Lines the network has. */
  written: Line[];
  /** Her tap, shown at once. It is not written until the network says so. */
  sending: Line | null;
  /** What went wrong, in words. */
  problem: string | null;
  /** False until her log has been read, and when it could not be. */
  ready: boolean;
}

export interface Book {
  page: Store<Page>;
  sample: boolean;
  zone: string | undefined;
  now(): number;
  write(kind: Kind): Promise<void>;
  /** The sample from the top. */
  restart(): void;
}

function bookOn(tx: Tx, reader: () => Promise<Contract>, rest: Pick<Book, "sample" | "zone" | "now" | "restart"> & { before?(kind: Kind): void; signIn?(): Promise<unknown> }): Book & { load(): Promise<void> } {
  const page = createStore<Page>({ written: [], sending: null, problem: null, ready: false });
  const load = async () => {
    try { page.set({ written: await readLog(await reader()), ready: true }); }
    catch { page.set({ ready: false, problem: "Your log didn’t load. Open this again in a minute." }); }
  };
  return {
    ...rest, page, load,
    async write(kind) {
      if (page.get().sending || !page.get().ready) return;
      rest.before?.(kind);
      page.set({ sending: { kind, about: null, at: rest.now() }, problem: null });
      // Signing in can bring a log with it, and the next number comes from that log.
      if (rest.signIn) {
        await rest.signIn().catch(() => undefined);
        await load();
        if (!page.get().ready) return page.set({ sending: null });
      }
      const { written } = page.get();
      // Her tap on a button that names the line is the confirming tap: there is no money in it,
      // and the button says exactly what gets written.
      await tx.check(writeCall(written.length, { kind, about: null }));
      await tx.confirm();
      const end = tx.state.get();
      if (end.phase === "failed") {
        if (end.sent === "unknown") await load();
        page.set({ sending: null, problem: failed(end.failure, end.sent) });
        return;
      }
      await load();
      page.set({ sending: null });
    },
  };
}

export async function sampleBook(stage: Stage, restart: () => void): Promise<Book> {
  const { contract, tx } = openStage(sample, stage, 200);
  const book = bookOn(tx, async () => contract, {
    sample: true, zone: ZONE, now: () => contract.now(), restart,
    before: (kind) => { if (kind === "out" && contract.clock < HOME_TIME) contract.advance(HOME_TIME - contract.clock); },
  });
  await book.load();
  return book;
}

export async function ownBook(app: App): Promise<Book> {
  let clock = () => Math.floor(Date.now() / 1000);
  const reader = async () => { const c = await app.reader(); clock = () => c.now(); return c; };
  const book = bookOn(app.tx, reader, { sample: false, zone: undefined, now: () => clock(), restart: () => undefined, signIn: () => app.signer() });
  await book.load();
  return book;
}
