// The real backend: the Reserved contract on Paseo Asset Hub through pallet-revive. Reads are dry
// runs (ReviveApi.call) from any account; writes are signed by the person's Reserved account in
// the Polkadot app (Revive.call) and pay their fee from the app's PGAS allowance (the AsPgas
// extension). A deposit, when a restaurant asks for one, is CASH, the pUSD asset (50000413): the
// booking allows the contract to take exactly that amount with Assets.approve_transfer and books
// in the same signature (one Utility.batch_all), and the contract pulls it through the asset's
// ERC20 address, whose allowance is that same approval. Adapted from Open Chair.

import { createChainClient } from "@parity/product-sdk-chain-client";
import { paseo_asset_hub } from "@parity/product-sdk-descriptors/paseo-asset-hub";
import { AccountId } from "polkadot-api";
import { encodeFunctionData, decodeFunctionResult, decodeErrorResult, bytesToHex, hexToBytes, type Abi } from "viem";
import artifact from "../../contracts/build/Reserved.json";
import book from "../../contracts/deployments.json";
import { STATES, type Booking, type Note, type Restaurant, type Rules } from "../domain/booking.ts";
import { decodeWeek } from "../domain/schedule.ts";
import { ChainError, ERROR_WORDS, NOT_SIGNED_IN, type Backend, type Call, type Hex, type Prepared, type SendStatus } from "./types.ts";
import { haveCredit } from "./credit.ts";
import { creditAnswer } from "./host.ts";

const ABI = artifact.abi as Abi;
export const CONTRACT = ((book.contracts as Record<string, { address: string }>).Reserved?.address ?? "0x0000000000000000000000000000000000000000").toLowerCase() as Hex;
/** The restaurant Paseo's test account opened when the contract was deployed: anyone can book it. */
export const TEST_KITCHEN = 0;
const SHORT = "Your free credit for the network's fee hasn't arrived. Try again in a minute.";
const PGAS = 2_000_000_000;
export const CASH_ID = 50_000_413;
const READER = "5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY"; // any mapped account can dry-run a read
const ss58 = AccountId(0);
/** The contract's own Asset Hub account: its address followed by twelve 0xEE bytes. */
const CONTRACT_ACCOUNT = ss58.dec(hexToBytes(`${CONTRACT}${"ee".repeat(12)}` as Hex));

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
const ZERO_ADDR = "0x0000000000000000000000000000000000000000";

const rulesArg = (r: Rules) => ({ slotMins: r.slotMins, tableMins: r.tableMins, cutoffMins: r.cutoffMins, maxParty: r.maxParty, depositFrom: r.depositFrom, depositPerGuest: r.depositPerGuest, peopleOnly: r.peopleOnly, paused: r.paused });

export function argsOf(c: Call): [string, unknown[]] {
  switch (c.fn) {
    case "openRestaurant": return ["openRestaurant", [c.name, c.place, c.timeZone, c.week, rulesArg(c.rules), c.tables, c.sealKey]];
    case "setRules": return ["setRules", [BigInt(c.restaurant), rulesArg(c.rules)]];
    case "setDetails": return ["setDetails", [BigInt(c.restaurant), c.name, c.place, c.week, c.sealKey]];
    case "addTables": return ["addTables", [BigInt(c.restaurant), c.tables]];
    case "book": return ["book", [BigInt(c.restaurant), BigInt(c.start), c.party, c.table, c.guestKey, c.details]];
    case "addBookings": return ["addBookings", [BigInt(c.restaurant), c.entries.map((e) => ({ start: BigInt(e.start), party: e.party, table: e.table, details: e.details }))]];
    case "change": return ["change", [BigInt(c.id), BigInt(c.start), c.party, c.table]];
    case "late": return ["late", [BigInt(c.id), c.mins]];
    case "coming": return ["coming", [BigInt(c.id)]];
    case "note": return ["note", [BigInt(c.id), c.fromRestaurant, c.body]];
    case "cancel": case "restaurantCancel": case "arrived": case "noShow": case "claim": return [c.fn, [BigInt(c.id)]];
    case "setBlocked": return ["setBlocked", [BigInt(c.id), c.on]];
    case "withdraw": return ["withdraw", []];
  }
}

export function decodeBooking(id: number, v: Record<string, unknown>): Booking {
  const guest = lower(v.guest);
  return {
    id, restaurant: num(v.restaurant), guest: guest === ZERO_ADDR ? "" : guest, start: num(v.start), party: num(v.party), table: num(v.table),
    state: STATES[num(v.state)] ?? "booked", late: num(v.late), coming: Boolean(v.coming), tableMins: num(v.tableMins), cutoffMins: num(v.cutoffMins),
    deposit: BigInt(v.deposit as bigint), bookedAt: num(v.bookedAt), settledAt: num(v.settledAt), alias: lower(v.alias_), guestKey: lower(v.guestKey), details: lower(v.details),
  };
}

export function decodeRestaurant(id: number, v: Record<string, unknown>): Restaurant {
  const r = v.rules as Record<string, unknown>;
  return {
    id, owner: lower(v.owner), sealKey: lower(v.sealKey), name: String(v.name), place: String(v.place), timeZone: String(v.timeZone),
    week: decodeWeek(BigInt(v.week as bigint)),
    rules: { slotMins: num(r.slotMins), tableMins: num(r.tableMins), cutoffMins: num(r.cutoffMins), maxParty: num(r.maxParty), depositFrom: num(r.depositFrom), depositPerGuest: BigInt(r.depositPerGuest as bigint), peopleOnly: Boolean(r.peopleOnly), paused: Boolean(r.paused) },
    tables: (v.tables as readonly unknown[]).map(num), createdAt: num(v.createdAt),
  };
}

type Pair = readonly [readonly number[], readonly Record<string, unknown>[]];
const pairs = (p: Pair) => p[0].map((b, j) => decodeBooking(num(b), p[1][j]));

export class PaseoChain implements Backend {
  readonly kind = "paseo" as const;
  private signing: Signing | null = null;
  private skew = 0;
  private cache = new Map<number, { at: number; r: Restaurant }>();

  private constructor(private chain: Chain) {}

  static async open(): Promise<PaseoChain> {
    const chain = await withTimeout(openChain(), 20_000, "Reaching Paseo");
    const c = new PaseoChain(chain);
    await c.syncClock();
    return c;
  }

  setSigning(s: Signing | null) { this.signing = s; }
  askToSend: (() => Promise<boolean>) | null = null;
  topUpFees: (() => Promise<boolean>) | null = null;
  /** Waits while the app asks the person for the account. */
  askAccount: (() => Promise<unknown>) | null = null;
  /** The account has no credit yet. The app may hand it out with the first transaction, so a check that fails only for want of the deposit passes. */
  private unpaid = false;
  private maySend = false;
  /** The chat worker only: whose view to take when it can't sign. */
  watching: string | null = null;
  me() { return this.signing?.h160 ?? this.watching; }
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
      if (/Balance|Funds|NotEnough/i.test(why)) {
        const most = r.max_storage_deposit as { type: string; value: bigint };
        if (this.unpaid && origin === this.signing?.address && most.type === "Charge") return { data: "0x", weight: r.weight_required as Dry["weight"], deposit: most.value };
        throw new ChainError(`${SHORT} The app said: ${creditAnswer}. ${why.slice(0, 120)}`, "Funds");
      }
      if (/CodeNotFound|ContractNotFound/i.test(why)) throw new ChainError("Reserved's contract isn't answering on Paseo. Try again later.", "NoContract");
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

  async restaurantCount() { return num(await this.read<bigint>("restaurantCount")); }

  async restaurant(id: number): Promise<Restaurant> {
    const hit = this.cache.get(id);
    if (hit && Date.now() - hit.at < 15_000) return structuredClone(hit.r);
    const r = decodeRestaurant(id, await this.read<Record<string, unknown>>("restaurant", [BigInt(id)]));
    this.cache.set(id, { at: Date.now(), r });
    return structuredClone(r);
  }

  async restaurants(n: number): Promise<Restaurant[]> {
    const count = await this.restaurantCount();
    const ids = Array.from({ length: Math.min(n, count) }, (_, i) => count - 1 - i);
    const all = await Promise.all(ids.map((id) => this.restaurant(id).catch(() => null)));
    return all.filter((r): r is Restaurant => r !== null);
  }

  async myRestaurants(who: string): Promise<Restaurant[]> {
    return (await this.restaurants(200)).filter((r) => r.owner === who.toLowerCase());
  }

  async plan(restaurant: number, from: number, span: number): Promise<Booking[]> {
    return pairs(await this.read<Pair>("bookingsBetween", [BigInt(restaurant), BigInt(from), BigInt(span)]));
  }

  async restaurantBookings(restaurant: number, n: number): Promise<Booking[]> {
    return pairs(await this.read<Pair>("restaurantBookingsTail", [BigInt(restaurant), BigInt(n)]));
  }

  async myBookings(who: string): Promise<Booking[]> {
    return pairs(await this.read<Pair>("guestBookingsTail", [who as Hex, 30n]));
  }

  async booking(id: number): Promise<Booking> {
    return decodeBooking(id, await this.read<Record<string, unknown>>("booking", [BigInt(id)]));
  }

  async notes(id: number): Promise<Note[]> {
    const list = await this.read<readonly Record<string, unknown>[]>("notes", [BigInt(id)]);
    return list.map((n) => ({ fromRestaurant: Boolean(n.fromRestaurant), at: num(n.at), body: lower(n.body) }));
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

  /** What the contract may already take from this account (the asset's own approval). */
  private async allowance(): Promise<bigint> {
    try {
      const a = await withTimeout(this.chain.assetHub.query.Assets.Approvals.getValue(CASH_ID, this.signing!.address, CONTRACT_ACCOUNT, { at: "best" }), 10_000, "Paseo");
      return BigInt(a?.amount ?? 0n);
    } catch { return 0n; }
  }

  async prepare(call: Call): Promise<Prepared> {
    if (!this.signing) await this.askAccount?.();
    const sign = this.signing;
    if (!sign) throw new ChainError(NOT_SIGNED_IN, "NoAccount");
    this.unpaid = !(await this.paid(sign));
    const [fn, args] = argsOf(call);
    const pulls = call.fn === "book" ? call.deposit : call.fn === "change" ? call.extra : 0n;
    let approve = 0n;
    if (pulls > 0n) {
      const held = await this.balance();
      if (held !== null && held < pulls) throw new ChainError(ERROR_WORDS.NoCash, "NoCash");
      if ((await this.allowance()) < pulls) approve = pulls;
    }
    // With an approval still to send, the dry run of the booking itself would fail for want of it;
    // the contract checks the same rules again when the batch lands.
    const dry = approve ? null : await this.dry(fn, args, sign.address);
    return { call, value: pulls, deposit: dry?.deposit ?? 0n, token: { fn, args, dry, approve } };
  }

  async send(p: Prepared, onStatus?: (s: SendStatus) => void) {
    const sign = this.signing;
    if (!sign) throw new ChainError(NOT_SIGNED_IN, "NoAccount");
    const tok = p.token as { fn: string; args: unknown[]; dry: Dry | null; approve: bigint };
    const pad = (n: bigint) => (n * 15n) / 10n + 1n;
    if (this.askToSend && !this.maySend) {
      onStatus?.("permission");
      if (!(await this.askToSend())) throw new ChainError("Reserved wasn't allowed to send in the Polkadot app, so nothing was sent.", "Denied", true);
      this.maySend = true;
    }
    const input = encodeFunctionData({ abi: ABI, functionName: tok.fn, args: tok.args }) as Hex;
    // Without a dry run (an approval goes first), allow generous limits: the unused part isn't charged.
    const weight = tok.dry ? { ref_time: pad(tok.dry.weight.ref_time), proof_size: pad(tok.dry.weight.proof_size) } : { ref_time: 40_000_000_000n, proof_size: 2_000_000n };
    const reviveCall = this.chain.assetHub.tx.Revive.call({
      dest: CONTRACT as never, value: 0n, data: hexToBytes(input) as never,
      weight_limit: weight, storage_deposit_limit: tok.dry ? pad(tok.dry.deposit) : 20_000_000_000_000n,
    });
    let tx: unknown = reviveCall;
    if (tok.approve > 0n) {
      // Allow the deposit and book in one signature.
      const approve = this.chain.assetHub.tx.Assets.approve_transfer({ id: CASH_ID, delegate: { type: "Id", value: CONTRACT_ACCOUNT } as never, amount: tok.approve });
      tx = this.chain.assetHub.tx.Utility.batch_all({ calls: [approve.decodedCall, (reviveCall as unknown as { decodedCall: unknown }).decodedCall] as never });
    }
    onStatus?.("signing");
    const block = await watch(tx as Watchable, sign, (s) => onStatus?.(s));
    void this.syncClock();
    this.cache.clear();
    onStatus?.("done");
    return { block };
  }

  /**
   * Fees and storage deposits inside the app come from its free credit (PGAS), which lands some
   * seconds after the account. Waits for it. False when there is none yet.
   */
  private async paid({ address, pgas }: Signing): Promise<boolean> {
    const ask = this.topUpFees;
    if (!pgas || !ask) return true;
    const q = this.chain.assetHub.query as unknown as { Assets: { Account: { getValue(id: number, who: string, o: object): Promise<{ balance: bigint } | undefined> } }; System: { Account: { getValue(who: string, o: object): Promise<{ data: { free: bigint } }> } } };
    const balance = async () => {
      try { return BigInt((await withTimeout(q.Assets.Account.getValue(PGAS, address, { at: "best" }), 10_000, "Paseo"))?.balance ?? 0n); } catch { return null; }
    };
    if (await haveCredit({ balance, ask, pause: (ms) => new Promise((r) => setTimeout(r, ms)) })) return true;
    // An account somebody funded with 1 PAS pays its own way.
    const own = await withTimeout(q.System.Account.getValue(address, { at: "best" }), 10_000, "Paseo").catch(() => null);
    return (own?.data.free ?? 0n) >= 10_000_000_000n;
  }

  async balance() {
    if (!this.signing) return null;
    try {
      const acct = await withTimeout(this.chain.assetHub.query.Assets.Account.getValue(CASH_ID, this.signing.address, { at: "best" }), 10_000, "Paseo");
      return BigInt(acct?.balance ?? 0n);
    } catch { return null; }
  }
}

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
            if (e.ok === false) { done(() => reject(new ChainError("Paseo turned it down, so nothing changed. The page has refreshed what it shows.", "Dispatch", false))); return; }
            onStatus?.("in-block");
            done(() => resolve((e.block as { number?: number } | undefined)?.number ?? 0));
          }
          if (e.type === "finalized") {
            if (e.ok === false) done(() => reject(new ChainError("Paseo turned it down, so nothing changed. The page has refreshed what it shows.", "Dispatch", false)));
            else done(() => resolve((e.block as { number?: number } | undefined)?.number ?? 0));
          }
        },
        error: (err) => {
          const msg = err instanceof Error ? err.message : String(err);
          const words = /reject|cancel|denied|declin/i.test(msg)
            ? "You didn't approve it in the Polkadot app, so nothing was sent."
            : /Payment|balance|funds/i.test(msg)
              ? `${SHORT} The app said: ${creditAnswer}. ${msg.slice(0, 120)}`
              : "It wasn't sent: " + msg.slice(0, 140);
          done(() => reject(new ChainError(words, "Submit", true)));
        },
      });
    } catch (err) {
      done(() => reject(new ChainError("It wasn't sent: " + (err instanceof Error ? err.message : String(err)).slice(0, 140), "Submit", true)));
    }
  });
}
