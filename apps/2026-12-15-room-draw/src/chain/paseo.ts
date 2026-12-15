// The real backend: the RoomDraw contract on Paseo Asset Hub through pallet-revive, signed
// by the person's product account in the Polkadot app. Loaded after first paint.

import { createChainClient } from "@parity/product-sdk-chain-client";
import { paseo_asset_hub } from "@parity/product-sdk-descriptors/paseo-asset-hub";
import { submitAndWatch } from "@parity/product-sdk-tx";
import type { SignerAccount } from "@parity/product-sdk-signer";
import { encodeFunctionData, decodeFunctionResult, decodeErrorResult, bytesToHex, hexToBytes, type Abi } from "viem";
import artifact from "../../contracts/build/RoomDraw.json";
import book from "../../contracts/deployments.json";
import { ChainError, ERROR_WORDS, PHASES, type Backend, type Call, type DrawView, type Hex, type MemberView, type Prepared, type SendStatus } from "./types.ts";

const ABI = artifact.abi as Abi;
export const CONTRACT = book.contracts.RoomDraw.address as Hex;
const READER = "5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY"; // any account can dry-run a read
const ZERO = "0x0000000000000000000000000000000000000000";

const openChain = () => createChainClient({ chains: { assetHub: paseo_asset_hub } });
type Chain = Awaited<ReturnType<typeof openChain>>;

function withTimeout<T>(p: Promise<T>, ms: number, what: string): Promise<T> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new ChainError(`${what} took too long. Check your connection and try again.`, "Timeout")), ms);
    p.then((v) => { clearTimeout(t); resolve(v); }, (e) => { clearTimeout(t); reject(e); });
  });
}

function revertWords(data: Hex): ChainError {
  try {
    const e = decodeErrorResult({ abi: ABI, data });
    return new ChainError(ERROR_WORDS[e.errorName] ?? "Paseo turned the request down.", e.errorName);
  } catch {
    return new ChainError("Paseo turned the request down.", "Revert");
  }
}

interface Dry { data: Hex; weight: { ref_time: bigint; proof_size: bigint }; deposit: bigint }

export class PaseoChain implements Backend {
  readonly kind = "paseo" as const;
  private account: SignerAccount | null = null;
  private skew = 0; // chain time minus local time, seconds

  private constructor(private chain: Chain) {}

  static async open(): Promise<PaseoChain> {
    const chain = await withTimeout(openChain(), 20_000, "Reaching Paseo");
    const c = new PaseoChain(chain);
    void c.syncClock();
    return c;
  }

  setAccount(a: SignerAccount | null) { this.account = a; }
  /** Inside the Polkadot app: asks for permission to send, right before the first signature. */
  askToSend: (() => Promise<boolean>) | null = null;
  private maysend = false;
  me() { return this.account?.h160Address.toLowerCase() ?? null; }
  now() { return Math.floor(Date.now() / 1000) + this.skew; }

  private async syncClock() {
    try {
      const ms = await this.chain.assetHub.query.Timestamp.Now.getValue({ at: "best" });
      this.skew = Math.round(Number(ms) / 1000 - Date.now() / 1000);
    } catch { /* keep the local clock */ }
  }

  private async dry(fn: string, args: readonly unknown[], origin?: string): Promise<Dry> {
    const input = encodeFunctionData({ abi: ABI, functionName: fn, args });
    const r = await withTimeout(
      this.chain.assetHub.apis.ReviveApi.call(origin ?? this.account?.address ?? READER, CONTRACT as never, 0n, undefined, undefined, hexToBytes(input) as never, { at: "best" }),
      20_000, "Paseo",
    );
    if (!r.result.success) throw new ChainError("Paseo couldn't run that just now. Try again in a moment.", "DryRun");
    const out = r.result.value as { flags: number; data: Uint8Array | { asHex(): string } };
    const data = (out.data instanceof Uint8Array ? bytesToHex(out.data) : out.data.asHex()) as Hex;
    if (out.flags & 1) throw revertWords(data);
    const dep = r.max_storage_deposit as { type: string; value: bigint };
    return { data, weight: r.weight_required as Dry["weight"], deposit: dep.type === "Charge" ? dep.value : 0n };
  }
  private async read<T>(fn: string, args: readonly unknown[] = []): Promise<T> {
    const { data } = await this.dry(fn, args);
    return decodeFunctionResult({ abi: ABI, functionName: fn, data }) as T;
  }

  async nextId() { return Number(await this.read<bigint>("nextId")); }

  async getDraw(id: number): Promise<DrawView | null> {
    let v: Record<string, unknown>;
    try { v = await this.read("getDraw", [BigInt(id)]); }
    catch (e) { if (e instanceof ChainError && e.code === "NoDraw") return null; throw e; }
    const n = (k: string) => Number(v[k] as bigint | number);
    return {
      id, host: String(v.host).toLowerCase(), gate: String(v.gate).toLowerCase(), createdAt: n("createdAt"), sealBy: n("sealBy"),
      revealBy: n("revealBy"), revealWindow: n("revealWindow"), round: n("round"), rooms: n("rooms"), count: n("count"),
      sealedCount: n("sealedCount"), revealedCount: n("revealedCount"), agreedCount: n("agreedCount"),
      phase: PHASES[n("phase")] ?? "none", resultHash: v.resultHash as Hex, meta: hexToBytes(v.meta as Hex),
    };
  }

  async getMembers(id: number): Promise<MemberView[]> {
    const list = await this.read<readonly Record<string, unknown>[]>("getMembers", [BigInt(id)]);
    return list.map((m) => ({
      who: String(m.who).toLowerCase(), name: hexToBytes(m.name as Hex), hasSealed: Boolean(m.hasSealed), revealed: Boolean(m.revealed),
      bid: hexToBytes(m.bid as Hex), agreed: m.agreed as Hex, joinedAt: Number(m.joinedAt as bigint),
    }));
  }

  async drawsOf(who: string) {
    return (await this.read<readonly bigint[]>("drawsOf", [who])).map(Number);
  }

  async inviteHash(id: number, who: string) { return this.read<Hex>("inviteHash", [BigInt(id), who]); }

  private args(c: Call): [string, unknown[]] {
    switch (c.fn) {
      case "create": return ["create", [c.gate, c.rooms, BigInt(c.sealBy), c.revealWindow, bytesToHex(c.meta), bytesToHex(c.name)]];
      case "join": return ["join", [BigInt(c.id), bytesToHex(c.name), c.v, c.r, c.s]];
      case "leave": return ["leave", [BigInt(c.id)]];
      case "remove": return ["remove", [BigInt(c.id), c.who]];
      case "rename": return ["rename", [BigInt(c.id), bytesToHex(c.name)]];
      case "extend": return ["extend", [BigInt(c.id), BigInt(c.sealBy)]];
      case "seal": return ["seal", [BigInt(c.id), c.commitment]];
      case "reveal": return ["reveal", [BigInt(c.id), bytesToHex(c.bid)]];
      case "agree": return ["agree", [BigInt(c.id), c.resultHash]];
      case "object": return ["object", [BigInt(c.id)]];
      case "reopen": return ["reopen", [BigInt(c.id), BigInt(c.sealBy)]];
    }
  }

  async prepare(call: Call): Promise<Prepared> {
    if (!this.account) throw new ChainError("Sign in to the Polkadot app to take part.", "NoAccount");
    const [fn, args] = this.args(call);
    const dry = await this.dry(fn, args, this.account.address);
    return { call, deposit: dry.deposit, token: { fn, args, dry } };
  }

  async send(p: Prepared, onStatus?: (s: SendStatus) => void) {
    const acct = this.account;
    if (!acct) throw new ChainError("Sign in to the Polkadot app to take part.", "NoAccount");
    const { fn, args, dry } = p.token as { fn: string; args: unknown[]; dry: Dry };
    const pad = (n: bigint) => (n * 13n) / 10n + 1n;
    const tx = this.chain.assetHub.tx.Revive.call({
      dest: CONTRACT as never,
      value: 0n,
      data: hexToBytes(encodeFunctionData({ abi: ABI, functionName: fn, args })) as never,
      weight_limit: { ref_time: pad(dry.weight.ref_time), proof_size: pad(dry.weight.proof_size) },
      storage_deposit_limit: pad(dry.deposit),
    });
    if (this.askToSend && !this.maysend) {
      onStatus?.("permission");
      if (!(await this.askToSend())) throw new ChainError("Room Draw wasn't allowed to send in the Polkadot app, so nothing was sent.", "Denied", true);
      this.maysend = true;
    }
    onStatus?.("signing");
    const res = await submitAndWatch(tx, acct.getSigner(), {
      waitFor: "best-block",
      timeoutMs: 120_000,
      onStatus: (s) => {
        if (s === "broadcasting") onStatus?.("broadcasting");
        if (s === "in-block") onStatus?.("in-block");
      },
    });
    if (!res.ok) throw new ChainError(res.error.message || "It wasn't sent.", "Submit", true);
    if (!res.value.ok) throw new ChainError("Paseo rejected it, so nothing changed.", "Dispatch", false);
    onStatus?.("done");
    return { block: res.value.block.number };
  }

  async balance() {
    if (!this.account) return null;
    try {
      const info = await this.chain.assetHub.query.System.Account.getValue(this.account.address, { at: "best" });
      return info.data.free;
    } catch { return null; }
  }

  /** Read an Arrivals trip board's title, place and people (another daily site's contract). */
  async arrivalsBoard(id: number): Promise<{ title: string; place: string; people: string[]; firstArrival: number | null } | null> {
    const { readArrivals } = await import("./arrivals.ts");
    return readArrivals(this.chain, id);
  }

  zero() { return ZERO; }
}
