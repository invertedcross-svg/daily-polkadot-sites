// The real backend: the FairShake contract on Paseo Asset Hub through pallet-revive. Reads are
// dry runs from any account; writes are signed by the person's Fair Shake account in the
// Polkadot app and, inside the app, pay their fee from the app's PGAS allowance (the AsPgas
// extension, as Parity's host-playground does), while an entry fee travels as the call's value.
// Loaded after first paint. The page and the chat worker share it.

import { createChainClient } from "@parity/product-sdk-chain-client";
import { paseo_asset_hub } from "@parity/product-sdk-descriptors/paseo-asset-hub";
import { encodeFunctionData, decodeFunctionResult, decodeErrorResult, bytesToHex, hexToBytes, type Abi } from "viem";
import artifact from "../../contracts/build/FairShake.json";
import book from "../../contracts/deployments.json";
import { toPlanck, toUnits } from "../domain/money.ts";
import { ChainError, ERROR_WORDS, PHASES, STATUSES, type Backend, type Call, type EntryView, type GameView, type Hex, type Prepared, type SendStatus, type SessionView } from "./types.ts";

const ABI = artifact.abi as Abi;
export const CONTRACT = book.contracts.FairShake.address as Hex;
const PGAS = 2_000_000_000; // the fee allowance asset on Paseo Next Asset Hub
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

export function argsOf(c: Call): [string, unknown[], bigint] {
  switch (c.fn) {
    case "createGame": return ["createGame", [c.title, c.place, c.capacity, c.teams, toUnits(c.fee), c.personOnly], 0n];
    case "openSession": return ["openSession", [BigInt(c.gameId), BigInt(c.closesAt), BigInt(c.cutoff), BigInt(c.startsAt)], 0n];
    case "enter": return ["enter", [BigInt(c.sid), c.nick, c.level], c.fee];
    case "enterAsPerson": return ["enterAsPerson", [BigInt(c.sid), c.nick, c.level, c.proof], c.fee];
    case "leave": return ["leave", [BigInt(c.sid)], 0n];
    case "close": return ["close", [BigInt(c.sid)], 0n];
    case "draw": return ["draw", [BigInt(c.sid)], 0n];
    case "settle": return ["settle", [BigInt(c.sid)], 0n];
    case "cancel": return ["cancel", [BigInt(c.sid)], 0n];
    case "withdraw": return ["withdraw", [], 0n];
  }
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
  topUpFees: (() => Promise<void>) | null = null;
  private maySend = false;
  me() { return this.signing?.h160 ?? null; }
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

  private async dry(fn: string, args: readonly unknown[], value = 0n, origin?: string): Promise<Dry> {
    const input = encodeFunctionData({ abi: ABI, functionName: fn, args });
    const r = await withTimeout(
      this.chain.assetHub.apis.ReviveApi.call(origin ?? this.signing?.address ?? READER, CONTRACT as never, value, undefined, undefined, hexToBytes(input) as never, { at: "best" }),
      20_000, "Paseo",
    );
    if (!r.result.success) {
      const why = JSON.stringify(r.result.value ?? "", (_k, v) => (typeof v === "bigint" ? v.toString() : v));
      if (/Balance|Funds|NotEnough/i.test(why)) throw new ChainError("Your Fair Shake account doesn't hold enough PAS for this.", "Funds");
      throw new ChainError("Paseo couldn't run that just now. Try again in a moment.", "DryRun");
    }
    const out = r.result.value as { flags: number; data: Uint8Array | { asHex(): string } };
    const data = (out.data instanceof Uint8Array ? bytesToHex(out.data) : out.data.asHex()) as Hex;
    if (out.flags & 1) throw revertWords(data);
    const dep = r.max_storage_deposit as { type: string; value: bigint };
    return { data, weight: r.weight_required as Dry["weight"], deposit: dep.type === "Charge" ? dep.value : 0n };
  }

  private async read<T>(fn: string, args: readonly unknown[] = []): Promise<T> {
    const { data } = await this.dry(fn, args, 0n, READER);
    return decodeFunctionResult({ abi: ABI, functionName: fn, data }) as T;
  }

  async getGame(id: number): Promise<GameView | null> {
    let v: Record<string, unknown>;
    try { v = await this.read("getGame", [BigInt(id)]); }
    catch (e) { if (e instanceof ChainError && e.code === "NoGame") return null; throw e; }
    return {
      id, organiser: lower(v.organiser), fee: toPlanck(v.fee as bigint), capacity: num(v.capacity), teams: num(v.teams),
      personOnly: Boolean(v.personOnly), live: num(v.live), title: String(v.title), place: String(v.place),
    };
  }

  async getSession(id: number): Promise<SessionView | null> {
    let v: Record<string, unknown>;
    try { v = await this.read("getSession", [BigInt(id)]); }
    catch (e) { if (e instanceof ChainError && e.code === "NoSession") return null; throw e; }
    return {
      id, gameId: num(v.gameId), closesAt: num(v.closesAt), cutoff: num(v.cutoff), startsAt: num(v.startsAt),
      drawBlock: num(v.drawBlock), phase: PHASES[num(v.phase)] ?? "none", inCount: num(v.inCount),
      fromBlockhash: Boolean(v.fromBlockhash), acc: v.acc as Hex, seed: v.seed as Hex,
    };
  }

  async getEntries(sid: number): Promise<EntryView[]> {
    const list = await this.read<readonly Record<string, unknown>[]>("getEntries", [BigInt(sid)]);
    return list.map((e, index) => ({
      index, account: lower(e.account), key: e.key as Hex, paid: toPlanck(e.paid as bigint), missesBefore: num(e.missesBefore),
      level: num(e.level), status: STATUSES[num(e.status)] ?? "none", rank: num(e.rank), ticket: e.ticket as Hex, nick: String(e.nick),
    }));
  }

  async blockHash(n: number): Promise<Hex | null> {
    try {
      const v = await withTimeout(this.chain.assetHub.query.System.BlockHash.getValue(n, { at: "best" }), 15_000, "Paseo");
      const hex = (typeof v === "string" ? v : (v as { asHex(): string }).asHex()) as Hex;
      return /^0x0+$/.test(hex) ? null : hex; // pruned: the chain keeps only recent hashes
    } catch { return null; }
  }
  async sessionsOf(gameId: number) { return (await this.read<readonly bigint[]>("sessionsOf", [BigInt(gameId)])).map(Number); }
  async gamesOf(who: string) { return (await this.read<readonly bigint[]>("gamesOf", [who])).map(Number); }
  async credit(who: string) { return toPlanck(await this.read<bigint>("credit", [who])); }

  async prepare(call: Call): Promise<Prepared> {
    if (!this.signing) throw new ChainError("Sign in to the Polkadot app to take part.", "NoAccount");
    const [fn, args, value] = argsOf(call);
    const dry = await this.dry(fn, args, value, this.signing.address);
    return { call, value, deposit: dry.deposit, token: { fn, args, dry } };
  }

  async send(p: Prepared, onStatus?: (s: SendStatus) => void) {
    const sign = this.signing;
    if (!sign) throw new ChainError("Sign in to the Polkadot app to take part.", "NoAccount");
    const { fn, args, dry } = p.token as { fn: string; args: unknown[]; dry: Dry };
    const pad = (n: bigint) => (n * 15n) / 10n + 1n;
    const tx = this.chain.assetHub.tx.Revive.call({
      dest: CONTRACT as never,
      value: p.value,
      data: hexToBytes(encodeFunctionData({ abi: ABI, functionName: fn, args })) as never,
      weight_limit: { ref_time: pad(dry.weight.ref_time), proof_size: pad(dry.weight.proof_size) },
      storage_deposit_limit: pad(dry.deposit),
    });
    if (this.askToSend && !this.maySend) {
      onStatus?.("permission");
      if (!(await this.askToSend())) throw new ChainError("Fair Shake wasn't allowed to send in the Polkadot app, so nothing was sent.", "Denied", true);
      this.maySend = true;
    }
    if (sign.pgas && this.topUpFees) await this.ensureFees(sign.address);
    onStatus?.("signing");
    const block = await watch(tx as unknown as Watchable, sign, onStatus);
    void this.syncClock();
    onStatus?.("done");
    return { block };
  }

  /**
   * Fees inside the app come from the account's PGAS, an allowance the app tops up. Ask only
   * when it's low, right before a send, so opening Fair Shake never prompts (Parity's
   * host-playground and Mandate both do this).
   */
  private async ensureFees(address: string) {
    let units = 0n;
    try {
      const q = this.chain.assetHub.query as unknown as { Assets: { Account: { getValue(id: number, who: string, o: object): Promise<{ balance: bigint } | undefined> } } };
      const acct = await withTimeout(q.Assets.Account.getValue(PGAS, address, { at: "best" }), 10_000, "Paseo");
      units = BigInt(acct?.balance ?? 0n);
    } catch { return; } // can't tell; let the transaction say
    if (units >= 10_000_000_000n) return;
    await this.topUpFees?.();
  }

  async balance() {
    if (!this.signing) return null;
    try {
      const info = await this.chain.assetHub.query.System.Account.getValue(this.signing.address, { at: "best" });
      return info.data.free;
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
          if (e.type === "inBestBlock" || e.type === "txBestBlocksState" && e.found === true) {
            if (e.ok === false) {
              done(() => reject(new ChainError("Paseo rejected it, so nothing changed.", "Dispatch", false)));
              return;
            }
            onStatus?.("in-block");
            const block = (e.block as { number?: number } | undefined)?.number ?? 0;
            done(() => resolve(block));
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
              ? "Your Fair Shake account couldn't pay for this. If it's a paid game, top up the account with PAS."
              : "It wasn't sent: " + msg.slice(0, 140);
          done(() => reject(new ChainError(words, "Submit", true)));
        },
      });
    } catch (err) {
      done(() => reject(new ChainError("It wasn't sent: " + (err instanceof Error ? err.message : String(err)).slice(0, 140), "Submit", true)));
    }
  });
}
