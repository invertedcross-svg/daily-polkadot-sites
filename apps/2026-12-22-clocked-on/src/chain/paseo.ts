// The real contract, on Paseo Asset Hub through pallet-revive.
//
// Reads are dry runs from a public account, so they work before anyone signs in. Writes are signed by
// the product's account in the app. The app's free credit (PGAS) pays the fee and the storage deposit, so
// a check before it has landed fails: paid() waits for it.
//
// CASH is the pUSD asset. The contract pulls it through the asset's ERC20 address, whose allowance is
// the asset's own approval. So an approval and the call go out as one batch with one signature.
//
// open() connects a read-only client that prompts for nothing. The signer arrives later (setSigning).

import { createChainClient } from "@parity/product-sdk-chain-client";
import { paseo_asset_hub } from "@parity/product-sdk-descriptors/paseo-asset-hub";
import { AccountId } from "polkadot-api";
import { encodeFunctionData, decodeFunctionResult, bytesToHex, hexToBytes } from "viem";
import { ABI, ADDRESS, DEPLOYED, eventsOf, revertOf } from "./contract.ts";
import { ChainError, detailOf } from "./errors.ts";
import { haveCredit } from "./credit.ts";
import { askToSend, creditAnswer, insideHost, productName, rawHost, topUpFees } from "./host.ts";
import type { Call, Contract, Hex, Landed, Prepared, Step } from "./ports.ts";
import { SWITCHES } from "./switches.ts";
import { sendTracked } from "./tracked.ts";
import { watch, type Watchable } from "./watch.ts";

/** CASH on Asset Hub, 6 decimals. */
export const CASH_ID = 50_000_413;
/** The free credit for fees and storage deposits, as an asset. */
const PGAS_ID = 2_000_000_000;
/** PAS that covers a deposit by itself, for an account somebody funded: 1 PAS. */
const PAS_ENOUGH = 10_000_000_000n;
/** Any mapped account can dry-run a read. This is the public dev account Alice. */
const READER = "5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY";
/** The contract's own Asset Hub account: its address followed by twelve 0xEE bytes. */
const CONTRACT_ACCOUNT = AccountId(0).dec(hexToBytes(`${ADDRESS}${"ee".repeat(12)}`));
/** Limits for a call that could not be dry-run. The unused part is not charged. */
const NO_DRY_RUN = { weight: { ref_time: 40_000_000_000n, proof_size: 2_000_000n }, deposit: 20_000_000_000_000n };

const openChain = () => createChainClient({ chains: { assetHub: paseo_asset_hub } });
type Chain = Awaited<ReturnType<typeof openChain>>;

/** The connected account, from host.ts connect(). */
export interface Signing { address: string; h160: string; key: Uint8Array; signer: unknown; pgas: boolean }

interface Dry { data: Hex; weight: { ref_time: bigint; proof_size: bigint }; deposit: bigint }
interface Token { input: Hex; dry: Dry | null; approve: bigint }

function within<T>(p: Promise<T>, ms: number, during: string): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new ChainError({ code: "timeout", during })), ms);
    p.then((v) => { clearTimeout(timer); resolve(v); }, (e: unknown) => { clearTimeout(timer); reject(e); });
  });
}

/** The dry run's figure plus 30%, because state can move before the call lands. */
const pad = (n: bigint) => (n * 13n) / 10n + 1n;

export class PaseoContract implements Contract {
  readonly kind = "paseo" as const;
  /** Whose view to take when nobody can sign here (the worker reads the account the page last used). */
  watching: string | null = null;
  private chain: Chain;
  private signing: Signing | null = null;
  private skew = 0;
  private maySend = false;
  private reading = new Map<string, Promise<unknown>>();

  private constructor(chain: Chain) { this.chain = chain; }

  /** Connects for reading, inside the app or dot.li only. Call it after first paint. */
  static async open(): Promise<PaseoContract> {
    // The chain client goes through the host and has no address of its own to fall back on.
    if (!(await insideHost())) throw new ChainError({ code: "no-host" });
    const c = new PaseoContract(await within(openChain(), 20_000, "connect"));
    await c.syncClock();
    return c;
  }

  setSigning(s: Signing | null) { this.signing = s; }
  me() { return this.signing?.h160 ?? this.watching; }
  now() { return Math.floor(Date.now() / 1000) + this.skew; }

  private async syncClock() {
    try {
      const ms = await within(this.chain.assetHub.query.Timestamp.Now.getValue({ at: "best" }), 10_000, "clock");
      this.skew = Math.round(Number(ms) / 1000 - Date.now() / 1000);
    } catch { /* keep the device's clock */ }
  }

  /**
   * `unpaid`: the account has no credit yet. The app may hand it out with the first transaction, so
   * a call that fails only for want of its deposit counts as checked.
   */
  private async dryRun(input: Hex, origin: string, unpaid = false): Promise<Dry> {
    if (!DEPLOYED) throw new ChainError({ code: "not-deployed" });
    const r = await within(
      this.chain.assetHub.apis.ReviveApi.call(origin, ADDRESS as never, 0n, undefined, undefined, hexToBytes(input) as never, { at: "best" }),
      20_000, "read",
    );
    if (!r.result.success) {
      const why = JSON.stringify(r.result.value ?? "", (_k, v: unknown) => (typeof v === "bigint" ? v.toString() : v));
      if (/Balance|Funds|NotEnough/i.test(why)) {
        const most = r.max_storage_deposit as { type: string; value: bigint };
        if (unpaid && most.type === "Charge") return { data: "0x", weight: r.weight_required, deposit: most.value };
        throw new ChainError({ code: "fees-short", detail: why.slice(0, 120) });
      }
      if (/CodeNotFound|ContractNotFound/i.test(why)) throw new ChainError({ code: "no-contract" });
      throw new ChainError({ code: "dry-run", detail: why.slice(0, 200) });
    }
    const out = r.result.value as unknown as { flags: number; data: Uint8Array | { asHex(): string } };
    const data = (out.data instanceof Uint8Array ? bytesToHex(out.data) : out.data.asHex()) as Hex;
    if (out.flags & 1) throw revertOf(data);
    // max_storage_deposit, not storage_deposit: the second is the net figure and can be too low to run with.
    const deposit = r.max_storage_deposit as { type: string; value: bigint };
    return { data, weight: r.weight_required, deposit: deposit.type === "Charge" ? deposit.value : 0n };
  }

  read<T>(fn: string, args: readonly unknown[] = []): Promise<T> {
    const input = encodeFunctionData({ abi: ABI, functionName: fn, args });
    // Screens poll. Callers that ask the same thing at the same moment share one read.
    const going = this.reading.get(input);
    if (going) return going as Promise<T>;
    const p = this.dryRun(input, READER)
      .then(({ data }) => decodeFunctionResult({ abi: ABI, functionName: fn, data }) as T)
      .finally(() => { if (this.reading.get(input) === p) this.reading.delete(input); });
    this.reading.set(input, p);
    return p;
  }

  private async asset(id: number, address: string): Promise<bigint | null> {
    try {
      const a = await within(this.chain.assetHub.query.Assets.Account.getValue(id, address, { at: "best" }), 10_000, "balance");
      return a?.balance ?? 0n;
    } catch { return null; }
  }

  async cash() { return this.signing ? this.asset(CASH_ID, this.signing.address) : null; }

  /** What the contract may already pull from this account. */
  private async allowed(address: string): Promise<bigint> {
    try {
      const a = await within(this.chain.assetHub.query.Assets.Approvals.getValue(CASH_ID, address, CONTRACT_ACCOUNT, { at: "best" }), 10_000, "allowance");
      return a?.amount ?? 0n;
    } catch { return 0n; }
  }

  /** Waits for the credit that covers this account's fee and storage deposit. False when it has none yet. */
  private async paid({ address, pgas }: Signing): Promise<boolean> {
    if (!pgas) return true;
    const pause = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
    if (await haveCredit({ balance: () => this.asset(PGAS_ID, address), ask: topUpFees, pause })) return true;
    const own = await within(this.chain.assetHub.query.System.Account.getValue(address, { at: "best" }), 10_000, "balance").catch(() => null);
    return (own?.data.free ?? 0n) >= PAS_ENOUGH;
  }

  async prepare(call: Call): Promise<Prepared> {
    if (!DEPLOYED) throw new ChainError({ code: "not-deployed" });
    const sign = this.signing;
    if (!sign) throw new ChainError({ code: "no-account" });
    const paid = await this.paid(sign);
    const takes = call.takes ?? 0n;
    let approve = 0n;
    if (takes > 0n) {
      const have = await this.cash();
      if (have !== null && have < takes) throw new ChainError({ code: "cash-short", need: takes, have });
      const already = await this.allowed(sign.address);
      // approve_transfer adds to an approval that is there, so allow only what is missing.
      if (already < takes) approve = takes - already;
    }
    const input = encodeFunctionData({ abi: ABI, functionName: call.fn, args: call.args });
    if (approve > 0n) await call.precheck?.();
    const dry = approve > 0n ? null : await this.dryRun(input, sign.address, !paid);
    return { call, takes, deposit: dry?.deposit ?? 0n, checked: dry !== null, token: { input, dry, approve } satisfies Token };
  }

  async send(prepared: Prepared, onStep: (step: Step) => void = () => undefined): Promise<Landed> {
    const sign = this.signing;
    if (!sign) throw new ChainError({ code: "no-account" });
    const { input, dry, approve } = prepared.token as Token;
    if (!this.maySend) {
      onStep({ at: "permission" });
      if (!(await askToSend())) throw new ChainError({ code: "not-allowed" });
      this.maySend = true;
    }
    const { tx } = this.chain.assetHub;
    const pull = tx.Revive.call({
      dest: ADDRESS as never, value: 0n, data: hexToBytes(input) as never,
      weight_limit: dry ? { ref_time: pad(dry.weight.ref_time), proof_size: pad(dry.weight.proof_size) } : NO_DRY_RUN.weight,
      storage_deposit_limit: dry ? pad(dry.deposit) : NO_DRY_RUN.deposit,
    });
    const whole = approve === 0n ? pull : tx.Utility.batch_all({
      calls: [
        tx.Assets.approve_transfer({ id: CASH_ID, delegate: { type: "Id", value: CONTRACT_ACCOUNT }, amount: approve }).decodedCall,
        pull.decodedCall,
      ],
    });
    onStep({ at: "approval" });
    const landed = (SWITCHES.trackedSend ? await this.tracked(prepared.call, whole, onStep) : null)
      ?? (await this.signed(whole, sign, onStep));
    this.reading.clear();
    void this.syncClock();
    return landed;
  }

  private async signed(tx: { createSubmitAndWatch: unknown }, sign: Signing, onStep: (step: Step) => void): Promise<Landed> {
    const options = { mortality: { mortal: true, period: 256 }, ...(sign.pgas ? { customSignedExtensions: { AsPgas: { value: undefined } } } : {}) };
    return watch(() => (tx as Watchable).createSubmitAndWatch(sign.signer, options), onStep, (events) => eventsOf(events));
  }

  private async tracked(call: Call, tx: { getEncodedData(): Promise<Uint8Array> }, onStep: (step: Step) => void): Promise<Landed | null> {
    const host = await rawHost();
    if (!host) return null;
    try {
      const callData = bytesToHex(await tx.getEncodedData());
      const key = call.key ?? crypto.randomUUID();
      return await sendTracked(host.signing, { key, genesis: paseo_asset_hub.genesis as Hex, callData, product: await productName() }, () => onStep({ at: "sending" }));
    } catch (e) {
      throw e instanceof ChainError ? e : new ChainError({ code: "submit", detail: detailOf(e) }, "unknown");
    }
  }
}
