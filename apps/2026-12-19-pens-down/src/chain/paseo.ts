// The real backend: the PensDown contract on Paseo Asset Hub through pallet-revive. Reads are dry
// runs (ReviveApi.call) from a public reader account; writes are signed by the person's Pens Down
// account in the Polkadot app (Revive.call) and pay their fee from the app's PGAS allowance (the
// AsPgas extension). An entry is CASH, the pUSD asset (50000413): joining allows the contract to
// take exactly the entry with Assets.approve_transfer and joins in the same signature (one
// Utility.batch_all), and the contract pulls it through the asset's ERC20 address, whose
// allowance is that same approval. Live signals go over the statement store (statements.ts).
// Adapted from Reserved.
//
// Open it after first paint (PaseoChain.open()): it connects a read-only client and nothing that
// signs. The signer arrives later through setSigning, when a screen needs it (host.ts connect()).

import { createChainClient } from "@parity/product-sdk-chain-client";
import { paseo_asset_hub } from "@parity/product-sdk-descriptors/paseo-asset-hub";
import { AccountId } from "polkadot-api";
import { encodeFunctionData, decodeFunctionResult, decodeErrorResult, decodeEventLog, bytesToHex, hexToBytes, type Abi } from "viem";
import artifact from "../../contracts/build/PensDown.json";
import book from "../../contracts/deployments.json";
import type { QuizState, Team } from "../domain/quiz.ts";
import { nameToBytes32, bytes32ToName } from "../domain/names.ts";
import { LiveChannel } from "./statements.ts";
import { ChainError, ERROR_WORDS, NOT_SIGNED_IN, type Backend, type Call, type Hex, type Prepared, type Quiz, type SendStatus, type Signal } from "./types.ts";
import { haveCredit } from "./credit.ts";
import { creditAnswer } from "./host.ts";

const ABI = artifact.abi as unknown as Abi;
const ZERO_ADDR = "0x0000000000000000000000000000000000000000";
export const CONTRACT = (((book as unknown as { contracts?: Record<string, { address?: string }> }).contracts?.PensDown?.address) ?? ZERO_ADDR).toLowerCase() as Hex;
/** False until the deploy workflow has written the real address. */
export const DEPLOYED = CONTRACT !== ZERO_ADDR;
const SHORT = "Your free credit for the network's fee hasn't arrived. Try again in a minute.";
const PGAS = 2_000_000_000;
export const CASH_ID = 50_000_413;
/** The CASH asset's ERC20 address, which the contract pulls from. */
export const CASH_ERC20 = "0x02faf21d00000000000000000000000001200000";
const READER = "5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY"; // any mapped account can dry-run a read
const ss58 = AccountId(0);
/** The contract's own Asset Hub account: its address followed by twelve 0xEE bytes. */
export const CONTRACT_ACCOUNT = ss58.dec(hexToBytes(`${CONTRACT}${"ee".repeat(12)}` as Hex));
/** How many of the newest quizzes `mine` looks through. */
export const MINE_SCAN = 40;
const MAX_TEAMS = 24;
const MAX_PLAYERS = 10;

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
const range = (n: number) => Array.from({ length: Math.max(0, n) }, (_, i) => i + 1);
const STATES: readonly QuizState[] = ["open", "finished", "cancelled"];

/** The contract function and its arguments for a call. */
export function argsOf(c: Call): [string, unknown[]] {
  switch (c.fn) {
    case "create": return ["create", [nameToBytes32(c.name), c.entryPerHead, c.rounds, c.questions, c.splitBps, c.hostKey, BigInt(c.finishBy)]];
    case "join": case "joinPaper": return [c.fn, [BigInt(c.quiz), nameToBytes32(c.teamName), c.players]];
    case "openRound": case "pensDown": case "finish": case "cancel": return [c.fn, [BigInt(c.quiz)]];
    case "handIn": return ["handIn", [BigInt(c.quiz), c.round, c.sheet, c.commitment]];
    case "mark": return ["mark", [BigInt(c.quiz), c.round, c.masks]];
    case "withdraw": return ["withdraw", []];
  }
}

/** The CASH a call takes from the signer, given the quiz's entry per head. */
export function pullsOf(c: Call, entryPerHead: bigint): bigint {
  return c.fn === "join" || c.fn === "joinPaper" ? entryPerHead * BigInt(c.players) : 0n;
}

type Teams = readonly [readonly string[], readonly Hex[], readonly number[], readonly number[]];

/** The domain Quiz from getQuiz, getTeams, paperTeams, sheetsIn per opened round and getMasks per marked round. */
export function decodeQuiz(id: number, v: Record<string, unknown>, t: Teams, paper: readonly boolean[], handedIn: readonly (readonly boolean[])[], masks: readonly (readonly number[])[]): Quiz {
  const [who, names, players, scores] = t;
  const teams: Team[] = who.map((w, i) => ({
    index: i, who: lower(w), name: bytes32ToName(names[i]), players: num(players[i]), score: num(scores[i]), paper: Boolean(paper[i]),
  }));
  const split = v.splitBps as readonly unknown[];
  return {
    id, host: lower(v.host), name: bytes32ToName(String(v.name)), entryPerHead: BigInt(v.entryPerHead as bigint), rounds: num(v.rounds), questions: num(v.questions),
    splitBps: [num(split[0]), num(split[1]), num(split[2])], hostKey: lower(v.hostKey) as Hex, finishBy: num(v.finishBy),
    currentRound: num(v.currentRound), roundOpen: Boolean(v.roundOpen), markedRounds: num(v.markedRounds), state: STATES[num(v.state)] ?? "open",
    pot: BigInt(v.pot as bigint), teams,
    handedIn: handedIn.map((r) => teams.map((_, i) => Boolean(r[i]))),
    masks: masks.map((r) => r.map(num)),
  };
}

/** Bytes as a 0x string from whatever the chain client hands over (string, bytes or a Binary). */
function hexOf(v: unknown): Hex | null {
  if (typeof v === "string") return v.startsWith("0x") ? (v.toLowerCase() as Hex) : null;
  if (v instanceof Uint8Array) return bytesToHex(v);
  if (typeof v === "object" && v !== null && typeof (v as { asHex?: unknown }).asHex === "function") return lower((v as { asHex(): string }).asHex()) as Hex;
  return null;
}

/** The id in this contract's Created event for `me`, among a transaction's events, if any. */
export function createdIdFrom(events: unknown, me: string): number | undefined {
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
      if (d.eventName !== "Created") continue;
      const a = d.args as unknown as { id?: bigint; host?: string };
      if (a.id !== undefined && lower(a.host) === me) return Number(a.id);
    } catch { /* another event */ }
  }
  return undefined;
}

export class PaseoChain implements Backend {
  readonly kind = "paseo" as const;
  private signing: Signing | null = null;
  private skew = 0;
  private reading = new Map<number, Promise<Quiz>>();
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
  /** Asks the app's send permission (host.ts askToSend); called once, right before the first signature. */
  askToSend: (() => Promise<boolean>) | null = null;
  /** Asks the app to top up the PGAS fee allowance (host.ts topUpFees). */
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
      const ms = await withTimeout(this.chain.assetHub.query.Timestamp.Now.getValue({ at: "best" }), 10_000, "Paseo");
      this.skew = Math.round(Number(ms) / 1000 - Date.now() / 1000);
    } catch { /* keep the local clock */ }
  }

  private async dryRaw(dest: Hex, input: Hex, origin: string): Promise<Dry> {
    const r = await withTimeout(
      this.chain.assetHub.apis.ReviveApi.call(origin, dest as never, 0n, undefined, undefined, hexToBytes(input) as never, { at: "best" }),
      20_000, "Paseo",
    );
    if (!r.result.success) {
      const why = JSON.stringify(r.result.value ?? "", (_k, v: unknown) => (typeof v === "bigint" ? v.toString() : v));
      if (/Balance|Funds|NotEnough/i.test(why)) {
        const most = r.max_storage_deposit as { type: string; value: bigint };
        if (this.unpaid && origin === this.signing?.address && most.type === "Charge") return { data: "0x", weight: r.weight_required as Dry["weight"], deposit: most.value };
        throw new ChainError(`${SHORT} The app said: ${creditAnswer}. ${why.slice(0, 120)}`, "Funds");
      }
      if (/CodeNotFound|ContractNotFound/i.test(why)) throw new ChainError("Pens Down's contract isn't answering on Paseo. Try again later.", "NoContract");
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

  async quizCount() { return num(await this.read<bigint>("quizCount")); }

  quiz(id: number): Promise<Quiz> {
    // Screens poll; share one read between callers that ask at the same moment.
    const going = this.reading.get(id);
    if (going) return going;
    const p = this.readQuiz(id).finally(() => { if (this.reading.get(id) === p) this.reading.delete(id); });
    this.reading.set(id, p);
    return p;
  }

  private async readQuiz(id: number): Promise<Quiz> {
    const [v, t, paper] = await Promise.all([
      this.read<Record<string, unknown>>("getQuiz", [BigInt(id)]),
      this.read<Teams>("getTeams", [BigInt(id)]),
      this.read<readonly boolean[]>("paperTeams", [BigInt(id)]),
    ]);
    const [handedIn, masks] = await Promise.all([
      Promise.all(range(num(v.currentRound)).map((r) => this.read<readonly boolean[]>("sheetsIn", [BigInt(id), r]))),
      Promise.all(range(num(v.markedRounds)).map((r) => this.read<readonly number[]>("getMasks", [BigInt(id), r]))),
    ]);
    return decodeQuiz(id, v, t, paper, handedIn, masks);
  }

  async sheet(quiz: number, round: number, team: string): Promise<{ sheet: Hex; commitment: Hex }> {
    const [sheet, commitment] = await this.read<readonly [Hex, Hex]>("getSheet", [BigInt(quiz), round, team.toLowerCase() as Hex]);
    return { sheet: lower(sheet) as Hex, commitment: lower(commitment) as Hex };
  }

  async sheets(quiz: number, round: number): Promise<Hex[]> {
    const [[who], paper] = await Promise.all([
      this.read<Teams>("getTeams", [BigInt(quiz)]),
      this.read<readonly boolean[]>("paperTeams", [BigInt(quiz)]),
    ]);
    // A paper team's account is the host's, whose own sheet (if the host also plays) isn't the paper team's.
    return Promise.all(who.map(async (w, i) => (paper[i] ? ("0x" as Hex) : (await this.sheet(quiz, round, w)).sheet)));
  }

  async mine(who: string, n: number): Promise<Quiz[]> {
    const me = who.toLowerCase();
    const count = await this.quizCount();
    const ids = Array.from({ length: Math.min(MINE_SCAN, count) }, (_, i) => count - i);
    const found: number[] = [];
    // Ten at a time, newest first, stopping once there are enough.
    for (let i = 0; i < ids.length && found.length < n; i += 10) {
      const hits = await Promise.all(ids.slice(i, i + 10).map(async (id) => {
        try {
          const [v, t] = await Promise.all([
            this.read<Record<string, unknown>>("getQuiz", [BigInt(id)]),
            this.read<number>("teamOf", [BigInt(id), me as Hex]),
          ]);
          return lower(v.host) === me || num(t) !== 0 ? id : null;
        } catch { return null; }
      }));
      for (const h of hits) if (h !== null && found.length < n) found.push(h);
    }
    const all = await Promise.all(found.map((id) => this.quiz(id).catch(() => null)));
    return all.filter((q): q is Quiz => q !== null);
  }

  async owed(who: string) {
    try { return BigInt(await this.read<bigint>("owed", [who.toLowerCase() as Hex])); } catch { return 0n; }
  }

  /** What the contract may already take from this account (the asset's own approval). */
  private async allowance(): Promise<bigint> {
    try {
      const a = await withTimeout(this.chain.assetHub.query.Assets.Approvals.getValue(CASH_ID, this.signing!.address, CONTRACT_ACCOUNT, { at: "best" }), 10_000, "Paseo");
      return BigInt(a?.amount ?? 0n);
    } catch { return 0n; }
  }

  /**
   * The contract's own checks for join and joinPaper, in its order, for when the dry run can't run
   * (an approval still has to land first). The contract checks them all again when the batch lands.
   */
  private async precheckJoin(call: Extract<Call, { fn: "join" | "joinPaper" }>, v: Record<string, unknown>, me: string) {
    const fail = (name: string): never => { throw new ChainError(ERROR_WORDS[name] ?? name, name); };
    if (call.fn === "joinPaper" && lower(v.host) !== me) fail("NotHost");
    if (num(v.state) !== 0) fail("Closed");
    const sealedRounds = Boolean(v.roundOpen) ? num(v.currentRound) - 1 : num(v.currentRound);
    if (sealedRounds > 0 || this.now() > num(v.finishBy)) fail("TooLate");
    if (call.players < 1 || call.players > MAX_PLAYERS) fail("BadSize");
    if (call.fn === "join" && num(await this.read<number>("teamOf", [BigInt(call.quiz), me as Hex])) !== 0) fail("AlreadyJoined");
    if (num(v.teamCount) >= MAX_TEAMS) fail("Full");
  }

  async prepare(call: Call): Promise<Prepared> {
    if (!this.signing) await this.askAccount?.();
    const sign = this.signing;
    if (!sign) throw new ChainError(NOT_SIGNED_IN, "NoAccount");
    this.unpaid = !(await this.paid(sign));
    const [fn, args] = argsOf(call);
    let pulls = 0n;
    let approve = 0n;
    if (call.fn === "join" || call.fn === "joinPaper") {
      const v = await this.read<Record<string, unknown>>("getQuiz", [BigInt(call.quiz)]);
      pulls = pullsOf(call, BigInt(v.entryPerHead as bigint));
      if (pulls > 0n) {
        const held = await this.balance();
        if (held !== null && held < pulls) throw new ChainError(ERROR_WORDS.NoCash, "NoCash");
        const allowed = await this.allowance();
        // Assets.approve_transfer adds to an existing approval, so allow only what's missing.
        if (allowed < pulls) approve = pulls - allowed;
      }
      if (approve > 0n) await this.precheckJoin(call, v, sign.h160);
    }
    // With an approval still to send, the dry run of the join itself would fail for want of it.
    const dry = approve > 0n ? null : await this.dry(fn, args, sign.address);
    return { call, value: pulls, deposit: dry?.deposit ?? 0n, token: { fn, args, dry, approve } };
  }

  async send(p: Prepared, onStatus?: (s: SendStatus) => void): Promise<{ block: number; id?: number }> {
    const sign = this.signing;
    if (!sign) throw new ChainError(NOT_SIGNED_IN, "NoAccount");
    const tok = p.token as { fn: string; args: unknown[]; dry: Dry | null; approve: bigint };
    const pad = (n: bigint) => (n * 13n) / 10n + 1n; // the dry run's figures plus 30%
    if (this.askToSend && !this.maySend) {
      onStatus?.("permission");
      if (!(await this.askToSend())) throw new ChainError("Pens Down wasn't allowed to send in the Polkadot app, so nothing was sent.", "Denied", true);
      this.maySend = true;
    }
    const input = encodeFunctionData({ abi: ABI, functionName: tok.fn, args: tok.args });
    // Without a dry run (an approval goes first), allow generous limits: the unused part isn't charged.
    const weight = tok.dry ? { ref_time: pad(tok.dry.weight.ref_time), proof_size: pad(tok.dry.weight.proof_size) } : { ref_time: 40_000_000_000n, proof_size: 2_000_000n };
    const reviveCall = this.chain.assetHub.tx.Revive.call({
      dest: CONTRACT as never, value: 0n, data: hexToBytes(input) as never,
      weight_limit: weight, storage_deposit_limit: tok.dry ? pad(tok.dry.deposit) : 20_000_000_000_000n,
    });
    let tx: unknown = reviveCall;
    if (tok.approve > 0n) {
      // Allow the entry and join in one signature.
      onStatus?.("approving");
      const approve = this.chain.assetHub.tx.Assets.approve_transfer({ id: CASH_ID, delegate: { type: "Id", value: CONTRACT_ACCOUNT } as never, amount: tok.approve });
      tx = this.chain.assetHub.tx.Utility.batch_all({ calls: [approve.decodedCall, (reviveCall as unknown as { decodedCall: unknown }).decodedCall] as never });
    }
    onStatus?.("signing");
    const { block, events } = await watch(tx as Watchable, sign, (s) => onStatus?.(s));
    void this.syncClock();
    this.reading.clear();
    let id: number | undefined;
    if (p.call.fn === "create") id = createdIdFrom(events, sign.h160) ?? (await this.newestHostedBy(sign.h160));
    onStatus?.("done");
    return id === undefined ? { block } : { block, id };
  }

  /** The newest quiz this account hosts, among the last few (when the Created event wasn't readable). */
  private async newestHostedBy(me: string): Promise<number | undefined> {
    try {
      const count = await this.quizCount();
      for (let id = count; id > Math.max(0, count - 12); id--) {
        const v = await this.read<Record<string, unknown>>("getQuiz", [BigInt(id)]);
        if (lower(v.host) === me) return id;
      }
    } catch { /* the page can find it through mine() */ }
    return undefined;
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

  // ---------------------------------------------------------------- live signals (statement store)

  listen(quiz: number, on: (s: Signal) => void): () => void { return this.channel.subscribe(quiz, on); }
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
