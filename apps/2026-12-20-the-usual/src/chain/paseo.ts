// The real backend: the TheUsual contract on Paseo Asset Hub through pallet-revive. Reads are dry
// runs (ReviveApi.call) from a public reader account; writes are signed by the person's The Usual
// account in the Polkadot app (Revive.call) and pay their fee from the app's PGAS allowance (the
// AsPgas extension). Loaves are paid in CASH, the pUSD asset (50000413): a standing order's
// allowance is an Assets.approve_transfer to the contract, sent in the same signature as joining
// (one Utility.batch_all), and the contract pulls each week's payment through the asset's ERC20
// address, whose allowance is that same approval. Porch signals go over the statement store.
// Adapted from Pens Down and Reserved.
//
// Open it after first paint (PaseoChain.open()): it connects a read-only client and nothing that
// signs. The signer arrives later through setSigning, when a screen needs it (host.ts connect()).

import { createChainClient } from "@parity/product-sdk-chain-client";
import { paseo_asset_hub } from "@parity/product-sdk-descriptors/paseo-asset-hub";
import { AccountId } from "polkadot-api";
import { encodeFunctionData, decodeFunctionResult, decodeErrorResult, decodeEventLog, bytesToHex, hexToBytes, type Abi } from "viem";
import artifact from "../../contracts/build/TheUsual.json";
import book from "../../contracts/deployments.json";
import { RESULTS, costOf, type Bakery, type Result, type Usual, type WeekView } from "../domain/club.ts";
import { nameToBytes32, bytes32ToName } from "../domain/names.ts";
import { LiveChannel } from "./statements.ts";
import { ChainError, ERROR_WORDS, NOT_SIGNED_IN, type Backend, type Call, type Hex, type Prepared, type SendStatus, type Signal } from "./types.ts";
import { haveCredit } from "./credit.ts";
import { creditAnswer } from "./host.ts";

const ABI = artifact.abi as unknown as Abi;
const ZERO_ADDR = "0x0000000000000000000000000000000000000000";
export const CONTRACT = (((book as unknown as { contracts?: Record<string, { address?: string }> }).contracts?.TheUsual?.address) ?? ZERO_ADDR).toLowerCase() as Hex;
/** False until the deploy workflow has written the real address. */
export const DEPLOYED = CONTRACT !== ZERO_ADDR;
const SHORT = "Your free credit for the network's fee hasn't arrived. Try again in a minute.";
const PGAS = 2_000_000_000;
export const CASH_ID = 50_000_413;
const READER = "5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY"; // any mapped account can dry-run a read
const ss58 = AccountId(0);
/** The contract's own Asset Hub account: its address followed by twelve 0xEE bytes. */
export const CONTRACT_ACCOUNT = ss58.dec(hexToBytes(`${CONTRACT}${"ee".repeat(12)}` as Hex));
/** How many of the newest bakeries bakeriesOf looks through. */
export const BAKERY_SCAN = 40;
const PAGE = 100;

const openChain = () => createChainClient({ chains: { assetHub: paseo_asset_hub } });
type Chain = Awaited<ReturnType<typeof openChain>>;

export interface Signing { address: string; h160: string; signer: unknown; pgas: boolean }

function withTimeout<T>(p: Promise<T>, ms: number, what: string): Promise<T> {
  return new Promise((resolve, reject) => {
    let done = false;
    const t = setTimeout(() => { if (!done) { done = true; reject(new ChainError(`${what} took too long. Check your connection and try again.`, "Timeout")); } }, ms);
    p.then(
      (v) => { if (!done) { done = true; clearTimeout(t); resolve(v); } },
      (e: unknown) => { if (!done) { done = true; clearTimeout(t); reject(e); } },
    );
  });
}

/** A contract revert's data in plain words, with the contract error's name as the code. */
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
const qty6 = (q: readonly number[]) => Array.from({ length: 6 }, (_, i) => q[i] ?? 0);

/** The contract function and its arguments for a call (topUp has none: it is only an approval). */
export function argsOf(c: Call): [string, unknown[]] | null {
  switch (c.fn) {
    case "openBakery":
      return ["openBakery", [nameToBytes32(c.name), c.items.map((it) => nameToBytes32(it.name)), c.items.map((it) => it.price), c.items.map((it) => it.spares), BigInt(c.firstPickup), c.pickupLength, c.cutoffBefore]];
    case "setItem": return ["setItem", [c.bakery, c.item, nameToBytes32(c.name), c.price, c.spares]];
    case "join": return ["join", [c.bakery, c.qty, c.every, c.weeklyCap]];
    case "change": return ["change", [c.usual, c.qty, c.every, c.weeklyCap]];
    case "topUp": return null;
    case "leave": return ["leave", [c.usual]];
    case "skip": return ["skip", [c.usual, c.week, c.on]];
    case "buyUsuals": return ["buyUsuals", [c.bakery, c.week, c.ids]];
    case "buySpares": return ["buySpares", [c.bakery, c.week, c.qty]];
    case "markBaked": case "cancelWeek": case "collect": case "refund": return [c.fn, [c.bakery, c.week]];
    case "handOver": return ["handOver", [c.bakery, c.week, c.who as Hex[]]];
  }
}

export function decodeBakery(id: number, v: Record<string, unknown>, menu: readonly Record<string, unknown>[]): Bakery {
  return {
    id, baker: lower(v.baker), name: bytes32ToName(String(v.name)), firstPickup: num(v.firstPickup), pickupLength: num(v.pickupLength),
    cutoffBefore: num(v.cutoffBefore), usualCount: num(v.usualCount),
    items: menu.map((m) => ({ name: bytes32ToName(String(m.name)), price: BigInt(m.price as bigint), spares: num(m.spares) })),
  };
}

export function decodeUsual(id: number, v: Record<string, unknown>, items: number): Usual {
  return {
    id, regular: lower(v.regular), bakery: num(v.bakery), qty: (v.qty as readonly unknown[]).slice(0, items).map(num),
    every: num(v.every) === 2 ? 2 : 1, startWeek: num(v.startWeek), weeklyCap: BigInt(v.weeklyCap as bigint), active: Boolean(v.active),
  };
}

const resultOf = (v: unknown): Result => RESULTS[num(v)] ?? "none";

/** Bytes as a 0x string from whatever the chain client hands over (string, bytes or a Binary). */
function hexOf(v: unknown): Hex | null {
  if (typeof v === "string") return v.startsWith("0x") ? (v.toLowerCase() as Hex) : null;
  if (v instanceof Uint8Array) return bytesToHex(v);
  if (typeof v === "object" && v !== null && typeof (v as { asHex?: unknown }).asHex === "function") return lower((v as { asHex(): string }).asHex()) as Hex;
  return null;
}

/** The id in this contract's BakeryOpened or UsualStarted event for `me`, among a transaction's events. */
export function newIdFrom(events: unknown, me: string, event: "BakeryOpened" | "UsualStarted"): number | undefined {
  if (!Array.isArray(events)) return undefined;
  for (const e of events as unknown[]) {
    const ev = e as { type?: unknown; value?: { type?: unknown; value?: unknown } } | null;
    if (!ev || ev.type !== "Revive" || ev.value?.type !== "ContractEmitted") continue;
    const body = (ev.value.value ?? {}) as { contract?: unknown; data?: unknown; topics?: unknown };
    if (hexOf(body.contract) !== CONTRACT) continue;
    const data = hexOf(body.data);
    const topics = Array.isArray(body.topics) ? (body.topics as unknown[]).map(hexOf) : [];
    if (!data || topics.length === 0 || topics.some((x) => x === null)) continue;
    try {
      const d = decodeEventLog({ abi: ABI, data, topics: topics as [Hex, ...Hex[]] });
      if (d.eventName !== event) continue;
      const a = d.args as unknown as { bakery?: number; usual?: number; baker?: string; regular?: string };
      if (event === "BakeryOpened" && lower(a.baker) === me) return Number(a.bakery);
      if (event === "UsualStarted" && lower(a.regular) === me) return Number(a.usual);
    } catch { /* another event */ }
  }
  return undefined;
}

export class PaseoChain implements Backend {
  readonly kind = "paseo" as const;
  private signing: Signing | null = null;
  private skew = 0;
  private bakeryCache = new Map<number, { at: number; b: Promise<Bakery> }>();
  private channel: LiveChannel;

  private constructor(private chain: Chain) {
    this.channel = new LiveChannel(() => this.me(), () => this.now());
  }

  /** Connects the read-only client. Call it after first paint; it signs nothing and asks nothing. */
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
  /** The connected account's SS58 address (for its CASH and its allowance). */
  address() { return this.signing?.address ?? null; }
  now() { return Math.floor(Date.now() / 1000) + this.skew; }

  async syncClock() {
    try {
      const ms = await withTimeout(this.chain.assetHub.query.Timestamp.Now.getValue({ at: "best" }), 10_000, "Paseo");
      this.skew = Math.round(Number(ms) / 1000 - Date.now() / 1000);
    } catch { /* keep the local clock */ }
  }

  private async dryRaw(input: Hex, origin: string): Promise<Dry> {
    const r = await withTimeout(
      this.chain.assetHub.apis.ReviveApi.call(origin, CONTRACT as never, 0n, undefined, undefined, hexToBytes(input) as never, { at: "best" }),
      20_000, "Paseo",
    );
    if (!r.result.success) {
      const why = JSON.stringify(r.result.value ?? "", (_k, v: unknown) => (typeof v === "bigint" ? v.toString() : v));
      if (/Balance|Funds|NotEnough/i.test(why)) {
        const most = r.max_storage_deposit as { type: string; value: bigint };
        if (this.unpaid && origin === this.signing?.address && most.type === "Charge") return { data: "0x", weight: r.weight_required as Dry["weight"], deposit: most.value };
        throw new ChainError(`${SHORT} The app said: ${creditAnswer}. ${why.slice(0, 120)}`, "Funds");
      }
      if (/CodeNotFound|ContractNotFound/i.test(why)) throw new ChainError("The Usual's contract isn't answering on Paseo. Try again later.", "NoContract");
      throw new ChainError("Paseo couldn't run that just now. Try again in a moment.", "DryRun");
    }
    const out = r.result.value as { flags: number; data: Uint8Array | { asHex(): string } };
    const data = (out.data instanceof Uint8Array ? bytesToHex(out.data) : out.data.asHex()) as Hex;
    if (out.flags & 1) throw revertWords(data);
    const dep = r.max_storage_deposit as { type: string; value: bigint };
    return { data, weight: r.weight_required as Dry["weight"], deposit: dep.type === "Charge" ? dep.value : 0n };
  }

  private dry(fn: string, args: readonly unknown[], origin?: string): Promise<Dry> {
    return this.dryRaw(encodeFunctionData({ abi: ABI, functionName: fn, args }), origin ?? this.signing?.address ?? READER);
  }

  private async read<T>(fn: string, args: readonly unknown[] = []): Promise<T> {
    const { data } = await this.dry(fn, args, READER);
    return decodeFunctionResult({ abi: ABI, functionName: fn, data }) as T;
  }

  async bakeryCount() { return num(await this.read<number>("bakeryCount")); }

  bakery(id: number): Promise<Bakery> {
    // Screens poll; share one read for a few seconds.
    const hit = this.bakeryCache.get(id);
    if (hit && Date.now() - hit.at < 5000) return hit.b;
    const b = Promise.all([
      this.read<Record<string, unknown>>("getBakery", [id]),
      this.read<readonly Record<string, unknown>[]>("getMenu", [id]),
    ]).then(([v, menu]) => {
      if (lower(v.baker) === ZERO_ADDR) throw new ChainError(ERROR_WORDS.NoBakery, "NoBakery");
      return decodeBakery(id, v, menu);
    });
    this.bakeryCache.set(id, { at: Date.now(), b });
    b.catch(() => this.bakeryCache.delete(id));
    return b;
  }

  async week(bakery: number, week: number): Promise<WeekView> {
    const b = await this.bakery(bakery);
    const [w, spares] = await Promise.all([
      this.read<Record<string, unknown>>("getWeek", [bakery, week]),
      this.read<readonly Record<string, unknown>[]>("spareLines", [bakery, week]),
    ]);
    const lines: Record<string, unknown>[] = [];
    for (let start = 0; start < Math.max(1, b.usualCount); start += PAGE) {
      const page = await this.read<readonly Record<string, unknown>[]>("weekLines", [bakery, week, BigInt(start), BigInt(PAGE)]);
      lines.push(...page);
      if (page.length < PAGE) break;
    }
    const n = b.items.length;
    const handed = new Set<string>();
    const usuals = lines.map((l) => {
      if (l.handedOver) handed.add(lower(l.regular));
      return { usual: decodeUsual(num(l.id), { ...l, bakery }, n), skipped: Boolean(l.skipped), result: resultOf(l.result), paid: BigInt(l.paid as bigint) };
    });
    for (const s of spares) if (s.handedOver) handed.add(lower(s.buyer));
    return {
      bakery: b,
      week: {
        index: week, cancelled: Boolean(w.cancelled), baked: Boolean(w.baked), paidOut: Boolean(w.paidOut), bought: num(w.bought),
        held: BigInt(w.held as bigint), refunded: BigInt(w.refunded as bigint),
        spares: (w.spares as readonly unknown[]).slice(0, n).map(num), sparesSold: (w.sparesSold as readonly unknown[]).slice(0, n).map(num),
      },
      usuals,
      spares: spares.map((s) => ({ buyer: lower(s.buyer), qty: (s.qty as readonly unknown[]).slice(0, n).map(num), paid: BigInt(s.paid as bigint) })),
      handedOver: [...handed],
    };
  }

  async usualsOf(who: string): Promise<Usual[]> {
    const ids = await this.read<readonly number[]>("usualsOf", [who.toLowerCase() as Hex]);
    return Promise.all(ids.map(async (id) => {
      const v = await this.read<Record<string, unknown>>("getUsual", [id]);
      const items = (await this.bakery(num(v.bakery))).items.length;
      return decodeUsual(num(id), v, items);
    }));
  }

  async history(usual: number, weeks: number[]) {
    const rows = await Promise.all(weeks.map(async (w) => {
      const [skipped, result, paid] = await Promise.all([
        this.read<boolean>("skipped", [usual, w]),
        this.read<number>("results", [usual, w]),
        this.read<bigint>("paidBy", [usual, w]),
      ]);
      return [w, { skipped: Boolean(skipped), result: resultOf(result), paid: BigInt(paid) }] as const;
    }));
    return new Map(rows);
  }

  async bakeriesOf(who: string, scan = BAKERY_SCAN): Promise<Bakery[]> {
    const me = who.toLowerCase();
    const count = await this.bakeryCount();
    const ids = Array.from({ length: Math.min(scan, count) }, (_, i) => count - i);
    const all = await Promise.all(ids.map((id) => this.bakery(id).catch(() => null)));
    return all.filter((b): b is Bakery => b !== null && b.baker === me);
  }

  /** What the contract may still take from the connected account (the asset's own approval). */
  async allowance(_who: string): Promise<bigint> {
    if (!this.signing) return 0n;
    try {
      const a = await withTimeout(this.chain.assetHub.query.Assets.Approvals.getValue(CASH_ID, this.signing.address, CONTRACT_ACCOUNT, { at: "best" }), 10_000, "Paseo");
      return BigInt(a?.amount ?? 0n);
    } catch { return 0n; }
  }

  async balance() {
    if (!this.signing) return null;
    try {
      const acct = await withTimeout(this.chain.assetHub.query.Assets.Account.getValue(CASH_ID, this.signing.address, { at: "best" }), 10_000, "Paseo");
      return BigInt(acct?.balance ?? 0n);
    } catch { return null; }
  }

  /**
   * The contract's own checks for join and change, for when the dry run can't run because an
   * approval goes first in the same batch (the contract checks them all again when it lands).
   */
  private async precheck(call: Extract<Call, { fn: "join" | "change" }>) {
    const fail = (name: string): never => { throw new ChainError(ERROR_WORDS[name] ?? name, name); };
    const bakeryId = call.fn === "join" ? call.bakery : (await this.read<Record<string, unknown>>("getUsual", [call.usual])).bakery as number;
    const b = await this.bakery(num(bakeryId)).catch(() => fail("NoBakery"));
    if (call.qty.length === 0 || call.qty.length > b.items.length || (call.every !== 1 && call.every !== 2)) fail("BadOrder");
    if (call.qty.some((q) => q < 0 || q > 12) || call.qty.every((q) => q === 0)) fail("BadOrder");
    if (costOf(b.items, call.qty) > call.weeklyCap) fail("OverCap");
  }

  async prepare(call: Call): Promise<Prepared> {
    if (!this.signing) await this.askAccount?.();
    const sign = this.signing;
    if (!sign) throw new ChainError(NOT_SIGNED_IN, "NoAccount");
    this.unpaid = !(await this.paid(sign));
    const fa = argsOf(call);
    let value = 0n;
    const allows = call.fn === "join" || call.fn === "change" || call.fn === "topUp" ? call.allowance : 0n;
    if (call.fn === "buySpares") {
      const b = await this.bakery(call.bakery);
      value = costOf(b.items, call.qty);
      const held = await this.balance();
      if (held !== null && held < value) throw new ChainError(ERROR_WORDS.NoCash, "NoCash");
    }
    // Spares are paid now: allow exactly what's missing in the same batch.
    let approve = allows;
    if (call.fn === "buySpares") {
      const allowed = await this.allowance(sign.h160);
      approve = allowed < value ? value - allowed : 0n;
    }
    if (approve > 0n && (call.fn === "join" || call.fn === "change")) await this.precheck(call);
    // With an approval still to send, a dry run of the call itself could fail for want of it.
    const dry = fa && approve === 0n ? await this.dry(fa[0], fa[1], sign.address) : null;
    return { call, value, allows, deposit: dry?.deposit ?? 0n, token: { fa, dry, approve } };
  }

  async send(p: Prepared, onStatus?: (s: SendStatus) => void): Promise<{ block: number; id?: number }> {
    const sign = this.signing;
    if (!sign) throw new ChainError(NOT_SIGNED_IN, "NoAccount");
    const tok = p.token as { fa: [string, unknown[]] | null; dry: Dry | null; approve: bigint };
    const pad = (n: bigint) => (n * 13n) / 10n + 1n; // the dry run's figures plus 30%
    if (this.askToSend && !this.maySend) {
      onStatus?.("permission");
      if (!(await this.askToSend())) throw new ChainError("The Usual wasn't allowed to send in the Polkadot app, so nothing was sent.", "Denied", true);
      this.maySend = true;
    }
    const calls: unknown[] = [];
    if (tok.approve > 0n) {
      onStatus?.("approving");
      calls.push(this.chain.assetHub.tx.Assets.approve_transfer({ id: CASH_ID, delegate: { type: "Id", value: CONTRACT_ACCOUNT } as never, amount: tok.approve }));
    }
    if (tok.fa) {
      const input = encodeFunctionData({ abi: ABI, functionName: tok.fa[0], args: tok.fa[1] });
      // Without a dry run (an approval goes first), allow generous limits: the unused part isn't charged.
      const weight = tok.dry ? { ref_time: pad(tok.dry.weight.ref_time), proof_size: pad(tok.dry.weight.proof_size) } : { ref_time: 40_000_000_000n, proof_size: 2_000_000n };
      calls.push(this.chain.assetHub.tx.Revive.call({
        dest: CONTRACT as never, value: 0n, data: hexToBytes(input) as never,
        weight_limit: weight, storage_deposit_limit: tok.dry ? pad(tok.dry.deposit) : 20_000_000_000_000n,
      }));
    }
    const tx = calls.length === 1 ? calls[0] : this.chain.assetHub.tx.Utility.batch_all({ calls: calls.map((c) => (c as { decodedCall: unknown }).decodedCall) as never });
    onStatus?.("signing");
    const { block, events } = await watch(tx as Watchable, sign, (s) => onStatus?.(s));
    void this.syncClock();
    this.bakeryCache.clear();
    let id: number | undefined;
    if (p.call.fn === "openBakery") id = newIdFrom(events, sign.h160, "BakeryOpened") ?? (await this.bakeriesOf(sign.h160, 12))[0]?.id;
    if (p.call.fn === "join") id = newIdFrom(events, sign.h160, "UsualStarted") ?? (await this.read<readonly number[]>("usualsOf", [sign.h160 as Hex])).slice(-1).map(num)[0];
    onStatus?.("done");
    return id === undefined ? { block } : { block, id };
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

  // ---------------------------------------------------------------- the porch (statement store)

  listen(bakery: number, week: number, on: (s: Signal, at: number) => void): () => void { return this.channel.subscribe(bakery, week, on); }
  signal(s: Signal): Promise<boolean> { return this.channel.publish(s); }
  live(): boolean { return this.channel.live(); }
}

interface Watchable {
  createSubmitAndWatch(signer: unknown, options: Record<string, unknown>): {
    subscribe(h: { next(e: Record<string, unknown>): void; error(e: unknown): void; complete?(): void }): { unsubscribe(): void };
  };
}

function watch(tx: Watchable, sign: Signing, onStatus?: (s: SendStatus) => void): Promise<{ block: number; events: unknown }> {
  return new Promise((resolve, reject) => {
    let settled = false;
    let sub: { unsubscribe(): void } | null = null;
    const done = (f: () => void) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try { sub?.unsubscribe(); } catch { /* gone */ }
      f();
    };
    const timer = setTimeout(() => done(() => reject(new ChainError("Paseo hasn't confirmed it yet. It may still go through: wait a minute, then reload before trying again.", "Timeout", false))), 150_000);
    const options: Record<string, unknown> = { mortality: { mortal: true, period: 256 } };
    if (sign.pgas) options.customSignedExtensions = { AsPgas: { value: undefined } };
    const turnedDown = () => new ChainError("Paseo turned it down, so nothing changed. The page has refreshed what it shows.", "Dispatch", false);
    const landed = (e: Record<string, unknown>) => ({ block: (e.block as { number?: number } | undefined)?.number ?? 0, events: e.events });
    try {
      sub = tx.createSubmitAndWatch(sign.signer, options).subscribe({
        next: (e) => {
          if (e.type === "broadcasted") onStatus?.("broadcasting");
          if (e.type === "inBestBlock" || (e.type === "txBestBlocksState" && e.found === true)) {
            if (e.ok === false) { done(() => reject(turnedDown())); return; }
            onStatus?.("in-block");
            done(() => resolve(landed(e)));
          }
          if (e.type === "finalized") {
            if (e.ok === false) done(() => reject(turnedDown()));
            else done(() => resolve(landed(e)));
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
      if (settled) { try { sub.unsubscribe(); } catch { /* gone */ } }
    } catch (err) {
      done(() => reject(new ChainError("It wasn't sent: " + (err instanceof Error ? err.message : String(err)).slice(0, 140), "Submit", true)));
    }
  });
}

export { qty6 };
