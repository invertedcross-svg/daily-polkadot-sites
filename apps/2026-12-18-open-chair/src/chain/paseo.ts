// The real backend: the OpenChair contract on Paseo Asset Hub through pallet-revive. Reads are dry
// runs (ReviveApi.call) from any account; writes are signed by the person's Open Chair account in
// the Polkadot app (Revive.call) and pay their fee from the app's PGAS allowance (the AsPgas
// extension). Deposits are CASH, the pUSD asset (50000413), reached through its ERC20 address:
// a booking first approves the chair contract for the deposit, then books, which pulls it in.
// Paying for the cut at the chair is a plain asset transfer to the barber's own account, sent in
// one batch with the check-in, so one signature gets the deposit back and pays the barber.
// Adapted from Open Books.

import { createChainClient } from "@parity/product-sdk-chain-client";
import { paseo_asset_hub } from "@parity/product-sdk-descriptors/paseo-asset-hub";
import { AccountId } from "polkadot-api";
import { encodeFunctionData, decodeFunctionResult, decodeErrorResult, bytesToHex, hexToBytes, type Abi } from "viem";
import artifact from "../../contracts/build/OpenChair.json";
import book from "../../contracts/deployments.json";
import { STATES, emptyRecord, type Booking, type Chair, type ClientRecord, type Offer, type Waiter } from "../domain/chair.ts";
import { ChainError, ERROR_WORDS, NOT_SIGNED_IN, type Backend, type Call, type ChairView, type Hex, type Prepared, type SendStatus } from "./types.ts";

const ABI = artifact.abi as Abi;
export const CONTRACT = ((book.contracts as Record<string, { address: string }>).OpenChair?.address ?? "0x0000000000000000000000000000000000000000").toLowerCase() as Hex;
/** The chair Paseo's test account opened when the contract was deployed: anyone can book it. */
export const TEST_CHAIR = 0;
const PGAS = 2_000_000_000;
export const CASH_ID = 50_000_413;
export const assetAddress = (id: number) => `0x${id.toString(16).padStart(8, "0")}${"0".repeat(24)}01200000` as Hex;
export const CASH = assetAddress(CASH_ID);
const ERC20 = [
  { type: "function", name: "approve", stateMutability: "nonpayable", inputs: [{ name: "spender", type: "address" }, { name: "amount", type: "uint256" }], outputs: [{ name: "", type: "bool" }] },
  { type: "function", name: "allowance", stateMutability: "view", inputs: [{ name: "owner", type: "address" }, { name: "spender", type: "address" }], outputs: [{ name: "", type: "uint256" }] },
] as const;
const READER = "5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY"; // any mapped account can dry-run a read
const ss58 = AccountId(0);

const openChain = () => createChainClient({ chains: { assetHub: paseo_asset_hub } });
type Chain = Awaited<ReturnType<typeof openChain>>;

export interface Signing { address: string; h160: string; signer: unknown; pgas: boolean }

function withTimeout<T>(p: Promise<T>, ms: number, what: string): Promise<T> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new ChainError(`${what} took too long. Check your connection and try again.`, "Timeout")), ms);
    p.then((v) => { clearTimeout(t); resolve(v); }, (e) => { clearTimeout(t); reject(e); });
  });
}

export function revertWords(data: Hex): ChainError {
  try {
    const e = decodeErrorResult({ abi: ABI, data });
    return new ChainError(ERROR_WORDS[e.errorName] ?? "Paseo turned the request down.", e.errorName);
  } catch {
    return new ChainError("Paseo turned the request down.", "Revert");
  }
}

interface Dry { data: Hex; weight: { ref_time: bigint; proof_size: bigint }; deposit: bigint }
const num = (v: unknown) => Number(v as bigint | number);
const lower = (v: unknown) => String(v).toLowerCase();

/** An Asset Hub account (SS58) as the 0x AccountId32 the contract stores. */
export const accountHex = (address: string) => bytesToHex(ss58.enc(address)) as Hex;
export const accountSs58 = (hex: string) => ss58.dec(hexToBytes(hex as Hex));

export function argsOf(c: Call): [string, unknown[]] {
  const terms = (t: { week: bigint; deposit: bigint; price: bigint; slotMins: number; cutoffMins: number; peopleOnly: boolean; paused: boolean }) =>
    ({ week: t.week, deposit: t.deposit, price: t.price, slotMins: t.slotMins, cutoffMins: t.cutoffMins, peopleOnly: t.peopleOnly, paused: t.paused });
  switch (c.fn) {
    case "openChair": return ["openChair", [c.account, c.name, c.place, c.timeZone, terms(c.terms)]];
    case "setTerms": return ["setTerms", [BigInt(c.chair), terms(c.terms)]];
    case "book": case "take": return [c.fn, [BigInt(c.chair), BigInt(c.start)]];
    case "cancel": case "barberCancel": case "checkIn": case "settleNoShow": case "wasntHere": return [c.fn, [BigInt(c.id)]];
    case "setBlocked": return ["setBlocked", [BigInt(c.chair), c.who, c.on]];
    case "joinWaitlist": return ["joinWaitlist", [BigInt(c.chair), BigInt(c.from), BigInt(c.until), c.moveFrom]];
    case "leaveWaitlist": return ["leaveWaitlist", [BigInt(c.chair)]];
    case "withdraw": return ["withdraw", []];
  }
}

export function decodeBooking(id: number, v: Record<string, unknown>): Booking {
  return {
    id, chair: num(v.chair), client: lower(v.client), start: num(v.start), deposit: v.deposit as bigint,
    slotMins: num(v.slotMins), cutoffMins: num(v.cutoffMins), state: STATES[num(v.state)] ?? "booked",
    viaWaitlist: Boolean(v.viaWaitlist), disputed: Boolean(v.disputed), bookedAt: num(v.bookedAt), settledAt: num(v.settledAt),
  };
}

function decodeChair(id: number, v: Record<string, unknown>, r: readonly unknown[] | null): Chair {
  const t = v.terms as Record<string, unknown>;
  const rec = r ? {
    bookings: num(r[0]), kept: num(r[1]), onTime: num(r[2]), late: num(r[3]), noShows: num(r[4]), barberCancels: num(r[5]),
    disputes: num(r[6]), fromWaitlist: num(r[7]), cashReturned: BigInt(r[8] as bigint), cashKept: BigInt(r[9] as bigint),
  } : emptyRecord();
  return {
    id, barber: lower(v.barber), barberAccount: lower(v.barberAccount), name: String(v.name), place: String(v.place), timeZone: String(v.timeZone),
    terms: { week: BigInt(t.week as bigint), deposit: BigInt(t.deposit as bigint), price: BigInt(t.price as bigint), slotMins: num(t.slotMins), cutoffMins: num(t.cutoffMins), peopleOnly: Boolean(t.peopleOnly), paused: Boolean(t.paused) },
    createdAt: num(v.createdAt), record: rec,
  };
}

export class PaseoChain implements Backend {
  readonly kind = "paseo" as const;
  private signing: Signing | null = null;
  private skew = 0;

  private constructor(private chain: Chain) {}

  static async open(): Promise<PaseoChain> {
    const chain = await withTimeout(openChain(), 20_000, "Reaching Paseo");
    const c = new PaseoChain(chain);
    await c.syncClock();
    return c;
  }

  setSigning(s: Signing | null) { this.signing = s; }
  askToSend: (() => Promise<boolean>) | null = null;
  topUpFees: (() => Promise<void>) | null = null;
  private maySend = false;
  /** The chat worker only: whose view to take when it can't sign (the page's account, read-only). */
  watching: string | null = null;
  me() { return this.signing?.h160 ?? this.watching; }
  account() { return this.signing ? accountHex(this.signing.address) : null; }
  now() { return Math.floor(Date.now() / 1000) + this.skew; }
  contract() { return CONTRACT; }

  async syncClock() {
    try {
      const ms = await this.chain.assetHub.query.Timestamp.Now.getValue({ at: "best" });
      this.skew = Math.round(Number(ms) / 1000 - Date.now() / 1000);
    } catch { /* keep the local clock */ }
  }

  private async dryRaw(dest: Hex, input: Hex, origin: string): Promise<Dry> {
    const r = await withTimeout(
      this.chain.assetHub.apis.ReviveApi.call(origin, dest as never, 0n, undefined, undefined, hexToBytes(input) as never, { at: "best" }),
      20_000, "Paseo",
    );
    if (!r.result.success) {
      const why = JSON.stringify(r.result.value ?? "", (_k, v) => (typeof v === "bigint" ? v.toString() : v));
      if (/Balance|Funds|NotEnough/i.test(why)) throw new ChainError("Your Open Chair account can't cover this: it needs a little test PAS for Paseo's storage deposit.", "Funds");
      if (/CodeNotFound|ContractNotFound/i.test(why)) throw new ChainError("Open Chair's contract isn't answering on Paseo. Try again later.", "NoContract");
      throw new ChainError("Paseo couldn't run that just now. Try again in a moment.", "DryRun");
    }
    const out = r.result.value as { flags: number; data: Uint8Array | { asHex(): string } };
    const data = (out.data instanceof Uint8Array ? bytesToHex(out.data) : out.data.asHex()) as Hex;
    if (out.flags & 1) throw revertWords(data);
    const dep = r.max_storage_deposit as { type: string; value: bigint };
    return { data, weight: r.weight_required as Dry["weight"], deposit: dep.type === "Charge" ? dep.value : 0n };
  }

  private dry(fn: string, args: readonly unknown[], origin?: string): Promise<Dry> {
    return this.dryRaw(CONTRACT, encodeFunctionData({ abi: ABI, functionName: fn, args }), origin ?? this.signing?.address ?? READER);
  }

  private async read<T>(fn: string, args: readonly unknown[] = []): Promise<T> {
    const { data } = await this.dry(fn, args, READER);
    return decodeFunctionResult({ abi: ABI, functionName: fn, data }) as T;
  }

  async chairCount() { return num(await this.read<bigint>("chairCount")); }

  async chair(id: number): Promise<Chair> {
    const [c, r] = await Promise.all([
      this.read<Record<string, unknown>>("chair", [BigInt(id)]),
      this.read<readonly unknown[]>("records", [BigInt(id)]).catch(() => null),
    ]);
    return decodeChair(id, c, r);
  }

  async view(id: number, from: number, count: number): Promise<ChairView> {
    const [chair, ids, tail, wl] = await Promise.all([
      this.chair(id),
      this.read<readonly number[]>("slots", [BigInt(id), BigInt(from), BigInt(count)]).catch(() => [] as readonly number[]),
      this.read<readonly [readonly number[], readonly Record<string, unknown>[]]>("chairBookingsTail", [BigInt(id), 100n]),
      this.read<readonly Record<string, unknown>[]>("waitlist", [BigInt(id)]),
    ]);
    const step = chair.terms.slotMins * 60;
    const taken = new Map<number, number>();
    ids.forEach((b, j) => { if (num(b)) taken.set(from + j * step, num(b)); });
    const bookings = new Map<number, Booking>();
    tail[0].forEach((b, j) => bookings.set(num(b), decodeBooking(num(b), tail[1][j])));
    const now = this.now();
    const closed = new Set<number>();
    const freed = new Set<number>();
    for (const b of bookings.values()) {
      if (b.state === "barber-cancelled") closed.add(b.start);
      // A slot a client gave up in the last few hours may still be in its waitlist turns.
      if ((b.state === "cancelled" || b.state === "late-cancel" || b.state === "moved") && b.start > now && now - b.settledAt < 3 * 3600 && !taken.has(b.start)) freed.add(b.start);
    }
    const offers = new Map<number, Offer>();
    await Promise.all([...freed].slice(0, 12).map(async (start) => {
      try {
        const [freedAt, who] = await this.read<readonly [bigint, readonly string[]]>("offer", [BigInt(id), BigInt(start)]);
        if (num(freedAt)) offers.set(start, { start, freedAt: num(freedAt), who: who.map(lower) });
      } catch { /* shown without its queue */ }
    }));
    const waitlist: Waiter[] = wl.map((w) => ({ who: lower(w.who), from: num(w.from), until: num(w.until), moveFrom: num(w.moveFrom), joinedAt: num(w.joinedAt) }));
    return { chair, taken, closed, bookings, waitlist, offers };
  }

  async myBookings(who: string): Promise<Booking[]> {
    const [ids, list] = await this.read<readonly [readonly number[], readonly Record<string, unknown>[]]>("clientBookingsTail", [who as Hex, 30n]);
    return ids.map((b, j) => decodeBooking(num(b), list[j]));
  }

  async clientRecord(chair: number, who: string): Promise<ClientRecord> {
    const r = await this.read<readonly unknown[]>("clientRecords", [BigInt(chair), who as Hex]);
    return { kept: num(r[0]), late: num(r[1]), noShows: num(r[2]), disputes: num(r[3]) };
  }

  /** Asks the personhood precompile through the contract, the same way it checks a booking. */
  async personOf(who: string): Promise<number> {
    try {
      const [status] = await this.read<readonly [number, Hex]>("personOf", [who as Hex]);
      return num(status);
    } catch { return 255; }
  }

  async owed(who: string) {
    try { return BigInt(await this.read<bigint>("owed", [who as Hex])); } catch { return 0n; }
  }

  private async allowance(): Promise<bigint> {
    const s = this.signing!;
    const input = encodeFunctionData({ abi: ERC20, functionName: "allowance", args: [s.h160 as Hex, CONTRACT] });
    const { data } = await this.dryRaw(CASH, input, s.address);
    return decodeFunctionResult({ abi: ERC20, functionName: "allowance", data }) as bigint;
  }

  async prepare(call: Call): Promise<Prepared> {
    if (!this.signing) throw new ChainError(NOT_SIGNED_IN, "NoAccount");
    const [fn, args] = argsOf(call);
    const pulls = (call.fn === "book" || call.fn === "take") ? call.deposit : 0n;
    const pays = call.fn === "checkIn" && call.pay ? call.pay.amount : 0n;
    if (pulls > 0n || pays > 0n) {
      const held = await this.balance();
      if (held !== null && held < pulls + pays) throw new ChainError(pays ? `You hold ${fmt(held)} CASH, and paying the barber takes ${fmt(pays)}. Add CASH and try again.` : ERROR_WORDS.NoCash, "NoCash");
    }
    if (pulls > 0n && (await this.allowance()) < pulls) {
      const approve = encodeFunctionData({ abi: ERC20, functionName: "approve", args: [CONTRACT, pulls] });
      const dryApprove = await this.dryRaw(CASH, approve, this.signing.address);
      return { call, value: pulls, deposit: dryApprove.deposit, token: { fn, args, dry: null, approve: { input: approve, dry: dryApprove } } };
    }
    const dry = await this.dry(fn, args, this.signing.address);
    return { call, value: pulls + pays, deposit: dry.deposit, token: { fn, args, dry } };
  }

  async send(p: Prepared, onStatus?: (s: SendStatus) => void) {
    const sign = this.signing;
    if (!sign) throw new ChainError(NOT_SIGNED_IN, "NoAccount");
    const tok = p.token as { fn: string; args: unknown[]; dry: Dry | null; approve?: { input: Hex; dry: Dry } };
    const pad = (n: bigint) => (n * 15n) / 10n + 1n;
    const reviveCall = (dest: Hex, input: Hex, dry: Dry) => this.chain.assetHub.tx.Revive.call({
      dest: dest as never,
      value: 0n,
      data: hexToBytes(input) as never,
      weight_limit: { ref_time: pad(dry.weight.ref_time), proof_size: pad(dry.weight.proof_size) },
      storage_deposit_limit: pad(dry.deposit),
    });
    if (this.askToSend && !this.maySend) {
      onStatus?.("permission");
      if (!(await this.askToSend())) throw new ChainError("Open Chair wasn't allowed to send in the Polkadot app, so nothing was sent.", "Denied", true);
      this.maySend = true;
    }
    if (sign.pgas && this.topUpFees) await this.ensureFees(sign.address);
    let dry = tok.dry;
    if (tok.approve) {
      onStatus?.("approving");
      await watch(reviveCall(CASH, tok.approve.input, tok.approve.dry) as unknown as Watchable, sign, (s) => { if (s !== "signing") onStatus?.(s); });
      dry = await this.dry(tok.fn, tok.args, sign.address);
      onStatus?.("approved");
    }
    const input = encodeFunctionData({ abi: ABI, functionName: tok.fn, args: tok.args }) as Hex;
    if (!tok.approve) onStatus?.("signing");
    let tx: unknown = reviveCall(CONTRACT, input, dry!);
    const call = p.call;
    if (call.fn === "checkIn" && call.pay && call.pay.amount > 0n) {
      // Check in and pay for the cut in one signature: the contract hands the deposit back, and
      // the asset transfer pays the barber's own account, the one the chair was opened with.
      const transfer = this.chain.assetHub.tx.Assets.transfer_keep_alive({ id: CASH_ID, target: { type: "Id", value: accountSs58(call.pay.to) } as never, amount: call.pay.amount });
      const both = [(tx as { decodedCall: unknown }).decodedCall, transfer.decodedCall];
      tx = this.chain.assetHub.tx.Utility.batch_all({ calls: both as never });
    }
    const block = await watch(tx as Watchable, sign, (s) => { if (!(tok.approve && s === "signing")) onStatus?.(s); });
    void this.syncClock();
    onStatus?.("done");
    return { block };
  }

  private async ensureFees(address: string) {
    let units = 0n;
    try {
      const acct = await withTimeout(this.chain.assetHub.query.Assets.Account.getValue(PGAS, address, { at: "best" }), 10_000, "Paseo");
      units = BigInt(acct?.balance ?? 0n);
    } catch { return; }
    if (units >= 10_000_000_000n) return;
    await this.topUpFees?.();
  }

  async balance() {
    if (!this.signing) return null;
    try {
      const acct = await withTimeout(this.chain.assetHub.query.Assets.Account.getValue(CASH_ID, this.signing.address, { at: "best" }), 10_000, "Paseo");
      return BigInt(acct?.balance ?? 0n);
    } catch { return null; }
  }
}

const fmt = (u: bigint) => (Number(u) / 1e6).toFixed(2);

interface Watchable {
  createSubmitAndWatch(signer: unknown, options: Record<string, unknown>): {
    subscribe(h: { next(e: Record<string, unknown>): void; error(e: unknown): void; complete?(): void }): { unsubscribe(): void };
  };
}

function watch(tx: Watchable, sign: Signing, onStatus?: (s: SendStatus) => void): Promise<number> {
  return new Promise((resolve, reject) => {
    let settled = false;
    const done = (f: () => void) => { if (!settled) { settled = true; clearTimeout(timer); sub?.unsubscribe(); f(); } };
    const timer = setTimeout(() => done(() => reject(new ChainError("Paseo hasn't confirmed it yet. It may still go through: wait a minute, then reload before trying again.", "Timeout", false))), 150_000);
    const options: Record<string, unknown> = { mortality: { mortal: true, period: 256 } };
    if (sign.pgas) options.customSignedExtensions = { AsPgas: { value: undefined } };
    let sub: { unsubscribe(): void } | null = null;
    try {
      sub = tx.createSubmitAndWatch(sign.signer, options).subscribe({
        next: (e) => {
          if (e.type === "broadcasted") onStatus?.("broadcasting");
          if (e.type === "inBestBlock" || (e.type === "txBestBlocksState" && e.found === true)) {
            if (e.ok === false) { done(() => reject(new ChainError("Paseo rejected it, so nothing changed.", "Dispatch", false))); return; }
            onStatus?.("in-block");
            done(() => resolve((e.block as { number?: number } | undefined)?.number ?? 0));
          }
          if (e.type === "finalized") {
            if (e.ok === false) done(() => reject(new ChainError("Paseo rejected it, so nothing changed.", "Dispatch", false)));
            else done(() => resolve((e.block as { number?: number } | undefined)?.number ?? 0));
          }
        },
        error: (err) => {
          const msg = err instanceof Error ? err.message : String(err);
          const words = /reject|cancel|denied|declin/i.test(msg)
            ? "You didn't approve it in the Polkadot app, so nothing was sent."
            : /Payment|balance|funds/i.test(msg)
              ? "Your Open Chair account couldn't pay for this. It needs a little test PAS for Paseo's storage deposit."
              : "It wasn't sent: " + msg.slice(0, 140);
          done(() => reject(new ChainError(words, "Submit", true)));
        },
      });
    } catch (err) {
      done(() => reject(new ChainError("It wasn't sent: " + (err instanceof Error ? err.message : String(err)).slice(0, 140), "Submit", true)));
    }
  });
}
