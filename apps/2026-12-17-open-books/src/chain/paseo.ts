// The real backend: an OpenBooks fund contract on Paseo Asset Hub through pallet-revive. Reads are
// dry runs (ReviveApi.call) from any account; writes are signed by the person's Open Books account
// in the Polkadot app (Revive.call) and pay their fee from the app's PGAS allowance (the AsPgas
// extension). Money is CASH, the pUSD asset (50000413), reached through its ERC20 address: a top-up
// first approves the fund for the amount, then calls topUp, which pulls it in. OpenGov is read
// straight from Asset Hub's Referenda, Preimage and Treasury storage. Adapted from Sign Off.

import { createChainClient } from "@parity/product-sdk-chain-client";
import { paseo_asset_hub } from "@parity/product-sdk-descriptors/paseo-asset-hub";
import { encodeFunctionData, decodeFunctionResult, decodeErrorResult, bytesToHex, hexToBytes, type Abi } from "viem";
import artifact from "../../contracts/build/OpenBooks.json";
import book from "../../contracts/deployments.json";
import { STATES, type Fund, type Line, type Person, type Request } from "../domain/fund.ts";
import { scanGovernance, type GovReader } from "./governance.ts";
import { ChainError, ERROR_WORDS, NOT_SIGNED_IN, type Backend, type Call, type Governance, type Hex, type Prepared, type SendStatus } from "./types.ts";
import { haveCredit } from "./credit.ts";
import { creditAnswer } from "./host.ts";

const ABI = artifact.abi as Abi;
/** The demo fund this site opens by default (deployed by the contracts workflow). */
export const DEMO_FUND = ((book.contracts as Record<string, { address: string }>).OpenBooks?.address ?? "0x0000000000000000000000000000000000000000").toLowerCase();
const PERSONHOOD = "0x000000000000000000000000000000000a010000" as Hex;
const PERSON_ABI = [{ type: "function", name: "personhoodStatus", stateMutability: "view", inputs: [{ name: "who", type: "address" }, { name: "context", type: "bytes32" }], outputs: [{ name: "status", type: "uint8" }, { name: "contextAlias", type: "bytes32" }] }] as const;
const SHORT = "Your free credit for the network's fee hasn't arrived. Try again in a minute.";
const PGAS = 2_000_000_000;
export const CASH_ID = 50_000_413;
export const assetAddress = (id: number) => `0x${id.toString(16).padStart(8, "0")}${"0".repeat(24)}01200000` as Hex;
export const CASH = assetAddress(CASH_ID);
const ERC20 = [
  { type: "function", name: "approve", stateMutability: "nonpayable", inputs: [{ name: "spender", type: "address" }, { name: "amount", type: "uint256" }], outputs: [{ name: "", type: "bool" }] },
  { type: "function", name: "allowance", stateMutability: "view", inputs: [{ name: "owner", type: "address" }, { name: "spender", type: "address" }], outputs: [{ name: "", type: "uint256" }] },
] as const;
const READER = "5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY"; // any mapped account can dry-run a read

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

export function argsOf(c: Call): [string, unknown[]] {
  switch (c.fn) {
    case "ask": return ["ask", [c.line, c.amount, c.purpose, c.link]];
    case "topUp": return ["topUp", [c.amount]];
    case "noteReferendum": return ["noteReferendum", [c.index]];
    case "sign": case "refuse": case "withdraw": case "expire": return [c.fn, [BigInt(c.id)]];
  }
}

export function decodeRequest(id: number, v: Record<string, unknown>): Request {
  return {
    id, line: num(v.line), payee: lower(v.payee), amount: v.amount as bigint, purpose: String(v.purpose), link: String(v.link),
    askedAt: num(v.askedAt), expiresAt: num(v.expiresAt), settledAt: num(v.settledAt), payeePerson: num(v.payeePerson) as Person,
    payeeIsCurator: Boolean(v.payeeIsCurator), needed: num(v.needed), signatures: num(v.signatures), refusals: num(v.refusals),
    signedMask: num(v.signedMask), refusedMask: num(v.refusedMask), state: STATES[num(v.state)] ?? "open",
  };
}

export class PaseoChain implements Backend {
  readonly kind = "paseo" as const;
  private signing: Signing | null = null;
  private skew = 0;
  private context: Hex | null = null;

  private constructor(private chain: Chain, private fund: Hex) {}

  static async open(fund: string = DEMO_FUND): Promise<PaseoChain> {
    const chain = await withTimeout(openChain(), 20_000, "Reaching Paseo");
    const c = new PaseoChain(chain, fund.toLowerCase() as Hex);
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
  /** The chat worker only: whose view to take when it can't sign (the page's account, read-only). */
  watching: string | null = null;
  me() { return this.signing?.h160 ?? this.watching; }
  address() { return this.signing?.address ?? null; }
  now() { return Math.floor(Date.now() / 1000) + this.skew; }
  fundAddress() { return this.fund; }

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
      if (/CodeNotFound|ContractNotFound/i.test(why)) throw new ChainError("There's no Open Books fund at this address on Paseo. Check the link.", "NoFund");
      throw new ChainError("Paseo couldn't run that just now. Try again in a moment.", "DryRun");
    }
    const out = r.result.value as { flags: number; data: Uint8Array | { asHex(): string } };
    const data = (out.data instanceof Uint8Array ? bytesToHex(out.data) : out.data.asHex()) as Hex;
    if (out.flags & 1) throw revertWords(data);
    const dep = r.max_storage_deposit as { type: string; value: bigint };
    return { data, weight: r.weight_required as Dry["weight"], deposit: dep.type === "Charge" ? dep.value : 0n };
  }

  private dry(fn: string, args: readonly unknown[], origin?: string): Promise<Dry> {
    return this.dryRaw(this.fund, encodeFunctionData({ abi: ABI, functionName: fn, args }), origin ?? this.signing?.address ?? READER);
  }

  private async read<T>(fn: string, args: readonly unknown[] = []): Promise<T> {
    const { data } = await this.dry(fn, args, READER);
    return decodeFunctionResult({ abi: ABI, functionName: fn, data }) as T;
  }

  async load(): Promise<Fund> {
    const [i, ls, cs] = await Promise.all([
      this.read<Record<string, unknown>>("info"),
      this.read<readonly Record<string, unknown>[]>("lines"),
      this.read<readonly string[]>("curators"),
    ]);
    const count = num(i.requestCount);
    const from = Math.max(0, count - 60); // the newest 60 requests
    const rs = count ? await this.read<readonly Record<string, unknown>[]>("requestsFrom", [BigInt(from), 60n]) : [];
    const lines: Line[] = ls.map((l) => ({ name: String(l.name), approved: l.approved as bigint, spent: l.spent as bigint, held: l.held as bigint }));
    return {
      info: {
        address: this.fund, name: String(i.name), purpose: String(i.purpose), threshold: num(i.threshold), curators: cs.map(lower),
        curatorLine: num(i.curatorLine), peopleOnly: Boolean(i.peopleOnly), createdAt: num(i.createdAt), createdBlock: num(i.createdBlock),
        referendum: i.referendumNoted ? num(i.referendum) : null, approvedTotal: i.approvedTotal as bigint, spentTotal: i.spentTotal as bigint,
        heldTotal: i.heldTotal as bigint, toppedUp: i.toppedUp as bigint, balance: i.balance as bigint, requestCount: count,
      },
      lines,
      requests: rs.map((r, k) => decodeRequest(from + k, r)),
    };
  }

  /** Asks the personhood precompile directly, as the contract does when someone asks or signs. */
  async personOf(who: string): Promise<Person> {
    try {
      this.context ??= await this.read<Hex>("personhoodContext");
      const input = encodeFunctionData({ abi: PERSON_ABI, functionName: "personhoodStatus", args: [who as Hex, this.context] });
      const { data } = await this.dryRaw(PERSONHOOD, input, READER);
      const [status] = decodeFunctionResult({ abi: PERSON_ABI, functionName: "personhoodStatus", data }) as readonly [number, Hex];
      return status === 0 || status === 1 || status === 2 ? (status as Person) : 255;
    } catch { return 255; }
  }

  /** What OpenGov on Asset Hub says about money for this fund. */
  async governance(f: Fund): Promise<Governance> {
    const q = this.chain.assetHub.query as unknown as GovReader["query"];
    const reader: GovReader = { query: q, decode: (bytes) => this.decodeCall(bytes) };
    return scanGovernance(reader, f.info.address, f.info.createdBlock, f.info.referendum, f.info.createdAt);
  }

  private async decodeCall(bytes: Uint8Array): Promise<unknown> {
    const api = this.chain.assetHub as unknown as { txFromCallData?(b: unknown): Promise<{ decodedCall: unknown }> };
    if (!api.txFromCallData) return null;
    // polkadot-api 3 takes call data as plain bytes.
    const tx = await api.txFromCallData(bytes);
    return tx.decodedCall;
  }

  private async allowance(): Promise<bigint> {
    const s = this.signing!;
    const input = encodeFunctionData({ abi: ERC20, functionName: "allowance", args: [s.h160 as Hex, this.fund] });
    const { data } = await this.dryRaw(CASH, input, READER);
    return decodeFunctionResult({ abi: ERC20, functionName: "allowance", data }) as bigint;
  }

  async prepare(call: Call): Promise<Prepared> {
    if (!this.signing) await this.askAccount?.();
    const sign = this.signing;
    if (!sign) throw new ChainError(NOT_SIGNED_IN, "NoAccount");
    this.unpaid = !(await this.paid(sign));
    const [fn, args] = argsOf(call);
    if (call.fn === "topUp") {
      const held = await this.balance();
      if (held !== null && held < call.amount) throw new ChainError(ERROR_WORDS.NoCash, "NoCash");
      if ((await this.allowance()) < call.amount) {
        const approve = encodeFunctionData({ abi: ERC20, functionName: "approve", args: [this.fund, call.amount] });
        const dryApprove = await this.dryRaw(CASH, approve, sign.address);
        return { call, value: call.amount, deposit: dryApprove.deposit, token: { fn, args, dry: null, approve: { input: approve, dry: dryApprove } } };
      }
    }
    const dry = await this.dry(fn, args, sign.address);
    return { call, value: call.fn === "topUp" ? call.amount : 0n, deposit: dry.deposit, token: { fn, args, dry } };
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
      if (!(await this.askToSend())) throw new ChainError("Open Books wasn't allowed to send in the Polkadot app, so nothing was sent.", "Denied", true);
      this.maySend = true;
    }
    let dry = tok.dry;
    if (tok.approve) {
      onStatus?.("approving");
      await watch(reviveCall(CASH, tok.approve.input, tok.approve.dry) as unknown as Watchable, sign, (s) => { if (s !== "signing") onStatus?.(s); });
      dry = await this.dry(tok.fn, tok.args, sign.address);
      onStatus?.("approved");
    }
    const input = encodeFunctionData({ abi: ABI, functionName: tok.fn, args: tok.args }) as Hex;
    if (!tok.approve) onStatus?.("signing");
    const block = await watch(reviveCall(this.fund, input, dry!) as unknown as Watchable, sign, (s) => { if (!(tok.approve && s === "signing")) onStatus?.(s); });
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
