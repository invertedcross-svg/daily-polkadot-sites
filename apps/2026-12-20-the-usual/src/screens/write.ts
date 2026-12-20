// Every write goes through here: a review sheet that says what will happen in plain words and the
// exact CASH, then the Polkadot app's approval, then the result with its block. In the sample week
// the same sheet runs on the in-memory club and says that nothing is signed or sent.

import { h, toast } from "../ui/dom.ts";
import { openSheet, type SheetRow } from "../ui/sheet.ts";
import { ChainError, NOT_SIGNED_IN, type Call } from "../chain/types.ts";
import { exactCash } from "../domain/money.ts";
import type { Where } from "../app.ts";

export interface WriteOpts {
  title: string;
  lede: string;
  rows?: SheetRow[];
  /** CASH the call takes now (spares), shown with its exact figure. */
  pay?: bigint;
  /** CASH the call allows the contract to take later (a usual's allowance). */
  allow?: bigint;
  note?: string;
  confirm: string;
  tone?: "primary" | "danger";
  call: () => Call;
  /** The toast after it lands, without the block. */
  done: string;
}

/** Opens the review sheet; resolves true once the write has landed. */
export async function write(where: Where, o: WriteOpts): Promise<boolean> {
  if (where.viewOnly) {
    toast("Open The Usual in the Polkadot app to do this. This browser can only read.", "info", 5200);
    return false;
  }
  const rows: SheetRow[] = [...(o.rows ?? [])];
  if (o.pay && o.pay > 0n) rows.push({ label: "Paid now", value: h("span.num", exactCash(o.pay)), strong: true });
  if (o.allow && o.allow > 0n) rows.push({ label: "Allowed for later weeks", value: h("span.num", `up to ${exactCash(o.allow)}`), strong: true });
  if (!where.demo) {
    rows.push({ label: "From", value: "your The Usual account in the Polkadot app" });
    rows.push({ label: "Network fee", value: "from the app's fee allowance" });
  }
  let block = 0;
  const ok = await openSheet({
    title: o.title,
    lede: o.lede,
    rows,
    note: o.note ?? (where.demo ? "This is the sample week: nothing is signed or sent." : "It goes to The Usual's contract on Paseo, a test network, and can't be undone once it lands."),
    confirm: o.confirm,
    tone: o.tone,
    demo: !!where.demo,
    run: async (status) => {
      const b = where.backend;
      if (!b.me()) throw new ChainError(NOT_SIGNED_IN, "NoAccount");
      const p = await b.prepare(o.call());
      const r = await b.send(p, status);
      block = r.block;
    },
  });
  if (ok) toast(where.demo ? o.done : `${o.done} In block ${block.toLocaleString("en-US")}.`, "ok", 4200);
  return ok;
}
