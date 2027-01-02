// The real backend: the SignOff contract on Paseo Asset Hub through pallet-revive. Reads are dry
// runs (ReviveApi.call) from any account; writes are signed by the person's Sign Off account in
// the Polkadot app (Revive.call) and pay their fee from the app's PGAS allowance (the AsPgas
// extension, as Parity's host-playground does). Money is CASH, the pUSD asset (50000413) that the
// contract reaches through the asset's ERC20 address: a lock first approves the contract for the
// amount (skipped when an earlier approval still covers it), then calls lock, which pulls it in.
// Adapted from Fair Shake (this repo). Shared by the page and the chat worker.

import { createChainClient } from "@parity/product-sdk-chain-client";
import { paseo_asset_hub } from "@parity/product-sdk-descriptors/paseo-asset-hub";
import { encodeFunctionData, decodeFunctionResult, decodeErrorResult, bytesToHex, hexToBytes, type Abi } from "viem";
import artifact from "../../contracts/build/SignOff.json";
import book from "../../contracts/deployments.json";
import { PHASES, type Person } from "../domain/job.ts";
import { haveCredit } from "./credit.ts";
import { creditAnswer } from "./host.ts";
import { ChainError, ERROR_WORDS, NOT_SIGNED_IN, type Backend, type Call, type Hex, type Job, type Prepared, type SendStatus, type Stats, type Step } from "./types.ts";

const ABI = artifact.abi as Abi;
export const CONTRACT = book.contracts.SignOff.address as Hex;
const PERSONHOOD = "0x000000000000000000000000000000000a010000" as Hex;
const PERSON_ABI = [{ type: "function", name: "personhoodStatus", stateMutability: "view", inputs: [{ name: "who", type: "address" }, { name: "context", type: "bytes32" }], outputs: [{ name: "status", type: "uint8" }, { name: "contextAlias", type: "bytes32" }] }] as const;
const SHORT = "Your free credit for the network's fee hasn't arrived. Try again in a minute.";
const PGAS = 2_000_000_000; // the fee allowance asset on Paseo Asset Hub
export const CASH_ID = 50_000_413; // pUSD, the asset behind the Polkadot app's CASH (probe, 16 Dec 2026)
/** An asset's ERC20 address on Asset Hub: its id in the first four bytes, then 0x01200000 at the end. */
export const assetAddress = (id: number) => `0x${id.toString(16).padStart(8, "0")}${"0".repeat(24)}01200000` as Hex;
export const CASH = assetAddress(CASH_ID);
const ERC20 = [
  { type: "function", name: "approve", stateMutability: "nonpayable", inputs: [{ name: "spender", type: "address" }, { name: "amount", type: "uint256" }], outputs: [{ name: "", type: "bool" }] },
  { type: "function", name: "allowance", stateMutability: "view", inputs: [{ name: "owner", type: "address" }, { name: "spender", type: "address" }], outputs: [{ name: "", type: "uint256" }] },
] as const;
const READER = "5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY"; // any mapped account can dry-run a read

const openChain = () => createChainClient({ chains: { assetHub: paseo_asset_hub } });
type Chain = Awaited<ReturnType<typeof openChain>>;

/** What signs: a polkadot-api signer and the account's two addresses. */
export interface Signing {
  address: string; // SS58
  h160: string; // lower-case
  signer: unknown;
  /** Inside the Polkadot app: pay fees from the PGAS allowance. */
  pgas: boolean;
}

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

export function argsOf(c: Call): [string, unknown[], bigint] {
  switch (c.fn) {
    case "create": {
      const t = c.terms;
      return ["create", [{
        sealedTerms: t.sealedTerms, items: t.items, amount: t.amount, kickoffBps: t.kickoffBps, deliverBy: BigInt(t.deliverBy),
        rounds: t.rounds, reviewDays: t.reviewDays, turnaroundDays: t.turnaroundDays, peopleOnly: t.peopleOnly, inviteHash: t.inviteHash,
      }], 0n];
    }
    case "lock": return ["lock", [BigInt(c.id), c.invite, c.note], 0n]; // the CASH moves by approval, not as value
    case "deliver": return ["deliver", [BigInt(c.id), c.previewCid, c.filesCid, c.keyHash], 0n];
    case "flag": return ["flag", [BigInt(c.id), c.item], 0n];
    case "collect": return ["collect", [BigInt(c.id), c.secret], 0n];
    case "reshare": return ["reshare", [BigInt(c.id), c.filesCid], 0n];
    case "cancel": case "askChanges": case "giveBack": case "signOff": case "reclaim": return [c.fn, [BigInt(c.id)], 0n];
  }
}

/** The contract's Job struct, as the screens use it. */
export function decodeJob(id: number, v: Record<string, unknown>): Job {
  const client = lower(v.client);
  const key = String(v.key);
  return {
    id, freelancer: lower(v.freelancer), client: client === ZERO_ADDR ? null : client,
    amount: v.amount as bigint, kickoff: v.kickoffAmount as bigint,
    deliverBy: num(v.deliverBy), deliveredAt: num(v.deliveredAt), reviewEnds: num(v.reviewEnds), createdAt: num(v.createdAt),
    kickoffBps: num(v.kickoffBps), reviewDays: num(v.reviewDays), turnaroundDays: num(v.turnaroundDays), rounds: num(v.rounds),
    roundsUsed: num(v.roundsUsed), flaggedItem: num(v.flaggedItem), freelancerPerson: num(v.freelancerPerson) as Person,
    clientPerson: num(v.clientPerson) as Person, peopleOnly: Boolean(v.peopleOnly), isFix: Boolean(v.isFix),
    kickoffPaid: Boolean(v.kickoffPaid), refundTaken: Boolean(v.refundTaken), phase: PHASES[num(v.phase)] ?? "open",
    inviteHash: String(v.inviteHash), keyHash: String(v.keyHash), key: /^0x0+$/.test(key) ? null : key,
    items: num(v.items), sealedTerms: String(v.terms), clientNote: String(v.clientNote),
    previewCid: String(v.previewCid), filesCid: String(v.filesCid),
  };
}

export class PaseoChain implements Backend {
  readonly kind = "paseo" as const;
  private signing: Signing | null = null;
  private skew = 0; // chain time minus local time, seconds

  private constructor(private chain: Chain) {}

  static async open(): Promise<PaseoChain> {
    const chain = await withTimeout(openChain(), 20_000, "Reaching Paseo");
    const c = new PaseoChain(chain);
    await c.syncClock();
    return c;
  }

  setSigning(s: Signing | null) { this.signing = s; }
  /** Inside the Polkadot app: asks for permission to send, right before the first signature. */
  askToSend: (() => Promise<boolean>) | null = null;
  /** Inside the Polkadot app: asks it to top up the PGAS fee allowance. */
  topUpFees: (() => Promise<boolean>) | null = null;
  private maySend = false;
  /** The chat worker only: whose jobs to read when it can't sign (the page's account, read-only). */
  watching: string | null = null;
  me() { return this.signing?.h160 ?? this.watching; }
  address() { return this.signing?.address ?? null; }
  now() { return Math.floor(Date.now() / 1000) + this.skew; }

  async syncClock() {
    try {
      const ms = await this.chain.assetHub.query.Timestamp.Now.getValue({ at: "best" });
      this.skew = Math.round(Number(ms) / 1000 - Date.now() / 1000);
    } catch { /* keep the local clock */ }
  }

  async block(): Promise<number> {
    const b = await withTimeout(this.chain.assetHub.query.System.Number.getValue({ at: "best" }), 15_000, "Paseo");
    return Number(b);
  }

  /**
   * `unpaid`: the account has no credit yet. The app may hand it out with the first transaction, so
   * a call that fails only for want of its deposit counts as checked.
   */
  private async dryRaw(dest: Hex, input: Hex, value: bigint, origin: string, unpaid = false): Promise<Dry> {
    const r = await withTimeout(
      this.chain.assetHub.apis.ReviveApi.call(origin, dest as never, value, undefined, undefined, hexToBytes(input) as never, { at: "best" }),
      20_000, "Paseo",
    );
    if (!r.result.success) {
      const why = JSON.stringify(r.result.value ?? "", (_k, v) => (typeof v === "bigint" ? v.toString() : v));
      if (/Balance|Funds|NotEnough/i.test(why)) {
        const most = r.max_storage_deposit as { type: string; value: bigint };
        if (unpaid && most.type === "Charge") return { data: "0x", weight: r.weight_required as Dry["weight"], deposit: most.value };
        throw new ChainError(`${SHORT} The app said: ${creditAnswer}. ${why.slice(0, 120)}`, "Funds");
      }
      throw new ChainError("Paseo couldn't run that just now. Try again in a moment.", "DryRun");
    }
    const out = r.result.value as { flags: number; data: Uint8Array | { asHex(): string } };
    const data = (out.data instanceof Uint8Array ? bytesToHex(out.data) : out.data.asHex()) as Hex;
    if (out.flags & 1) throw revertWords(data);
    const dep = r.max_storage_deposit as { type: string; value: bigint };
    return { data, weight: r.weight_required as Dry["weight"], deposit: dep.type === "Charge" ? dep.value : 0n };
  }

  private dry(fn: string, args: readonly unknown[], value = 0n, origin?: string, unpaid = false): Promise<Dry> {
    return this.dryRaw(CONTRACT, encodeFunctionData({ abi: ABI, functionName: fn, args }), value, origin ?? this.signing?.address ?? READER, unpaid);
  }

  private async read<T>(fn: string, args: readonly unknown[] = []): Promise<T> {
    const { data } = await this.dry(fn, args, 0n, READER);
    return decodeFunctionResult({ abi: ABI, functionName: fn, data }) as T;
  }

  async nextId() { return Number(await this.read<bigint>("nextId")); }

  async getJob(id: number): Promise<Job | null> {
    try { return decodeJob(id, await this.read("getJob", [BigInt(id)])); }
    catch (e) { if (e instanceof ChainError && e.code === "NotFound") return null; throw e; }
  }

  async trail(id: number): Promise<Step[]> {
    const list = await this.read<readonly Record<string, unknown>[]>("trailOf", [BigInt(id)]);
    return list.map((s) => ({ kind: num(s.kind) as Step["kind"], detail: num(s.detail), at: num(s.at), block: num(s.blockNumber) }));
  }

  async jobsOf(who: string) { return (await this.read<readonly bigint[]>("jobsOf", [who])).map(Number); }

  async statsOf(who: string): Promise<Stats> {
    const s = await this.read<Record<string, unknown>>("statsOf", [who]);
    return { paidJobs: num(s.paidJobs), refundedJobs: num(s.refundedJobs), paidTotal: s.paidTotal as bigint };
  }

  /** Asks the personhood precompile directly, as the contract does at create and lock. */
  async personOf(who: string): Promise<Person> {
    try {
      const context = (await this.read<Hex>("personhoodContext")) as Hex;
      const input = encodeFunctionData({ abi: PERSON_ABI, functionName: "personhoodStatus", args: [who as Hex, context] });
      const { data } = await this.dryRaw(PERSONHOOD, input, 0n, READER);
      const [status] = decodeFunctionResult({ abi: PERSON_ABI, functionName: "personhoodStatus", data }) as readonly [number, Hex];
      return status === 1 || status === 2 || status === 0 ? (status as Person) : 255;
    } catch { return 255; }
  }

  /** How much CASH the signer has already allowed the contract to take. */
  private async allowance(): Promise<bigint> {
    const s = this.signing!;
    const input = encodeFunctionData({ abi: ERC20, functionName: "allowance", args: [s.h160 as Hex, CONTRACT] });
    const { data } = await this.dryRaw(CASH, input, 0n, s.address);
    return decodeFunctionResult({ abi: ERC20, functionName: "allowance", data }) as bigint;
  }

  async prepare(call: Call): Promise<Prepared> {
    if (!this.signing) throw new ChainError(NOT_SIGNED_IN, "NoAccount");
    const unpaid = !(await this.paid(this.signing));
    const [fn, args, value] = argsOf(call);
    if (call.fn === "lock") {
      const held = await this.balance();
      if (held !== null && held < call.value) throw new ChainError(ERROR_WORDS.NoCash, "NoCash");
      if ((await this.allowance()) < call.value) {
        // lock can't be dry-run until the approval is on chain, so send checks it after step 1.
        const approve = encodeFunctionData({ abi: ERC20, functionName: "approve", args: [CONTRACT, call.value] });
        const dryApprove = await this.dryRaw(CASH, approve, 0n, this.signing.address, unpaid);
        return { call, value: call.value, deposit: dryApprove.deposit, token: { fn, args, dry: null, approve: { input: approve, dry: dryApprove } } };
      }
    }
    const dry = await this.dry(fn, args, value, this.signing.address, unpaid);
    return { call, value: call.fn === "lock" ? call.value : value, deposit: dry.deposit, token: { fn, args, dry } };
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
      if (!(await this.askToSend())) throw new ChainError("Sign Off wasn't allowed to send in the Polkadot app, so nothing was sent.", "Denied", true);
      this.maySend = true;
    }
    let dry = tok.dry;
    if (tok.approve) {
      // Step 1 of 2: let the contract take this job's CASH. Nothing is locked yet.
      onStatus?.("approving");
      await watch(reviveCall(CASH, tok.approve.input, tok.approve.dry) as unknown as Watchable, sign, (s) => { if (s !== "signing") onStatus?.(s); });
      dry = (await this.dry(tok.fn, tok.args, 0n, sign.address));
      onStatus?.("approved");
    }
    const input = encodeFunctionData({ abi: ABI, functionName: tok.fn, args: tok.args }) as Hex;
    if (!tok.approve) onStatus?.("signing");
    const block = await watch(reviveCall(CONTRACT, input, dry!) as unknown as Watchable, sign, (s) => { if (!(tok.approve && s === "signing")) onStatus?.(s); });
    void this.syncClock();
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

  /** The signer's CASH (pUSD on Asset Hub), in base units. */
  async balance() {
    if (!this.signing) return null;
    try {
      const q = this.chain.assetHub.query as unknown as { Assets: { Account: { getValue(id: number, who: string, o: object): Promise<{ balance: bigint } | undefined> } } };
      const acct = await withTimeout(q.Assets.Account.getValue(CASH_ID, this.signing.address, { at: "best" }), 10_000, "Paseo");
      return BigInt(acct?.balance ?? 0n);
    } catch { return null; }
  }
}

interface Watchable {
  createSubmitAndWatch(signer: unknown, options: Record<string, unknown>): {
    subscribe(h: { next(e: Record<string, unknown>): void; error(e: unknown): void; complete?(): void }): { unsubscribe(): void };
  };
}

/** Sign, submit and wait for the best block, with the PGAS fee route inside the app. */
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
