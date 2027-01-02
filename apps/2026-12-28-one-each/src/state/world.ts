// What every screen reads: the giveaways this person runs or has joined, and the one on screen. All of
// it comes from the contract. This phone adds one secret, the key that opens a code sent to it.

import { NO_PROOF, joinCall, readAll, readLine, readSeen, type Proof, type Seen } from "../chain/gives.ts";
import { ChainError, toChainError, type Failure } from "../chain/errors.ts";
import type { PersonAnswer } from "../chain/host.ts";
import type { Call, Contract, Files, Hex, KV } from "../chain/ports.ts";
import { boxOf, openCode, sealCodes } from "../domain/codes.ts";
import { NONE, cut, type Giveaway } from "../domain/give.ts";
import { createStore } from "./store.ts";

/** This site's own name for a person, worked out from its name in the app (OneEach.context). */
export const CONTEXT: Hex = "0x11a90ebb1dffd49e15113d48007de6daa65aa345a6f85dbec6791d6c19c72628";

export interface Deps {
  sample: boolean;
  reader(): Promise<Contract>;
  signer(): Promise<Contract>;
  kv: KV;
  files: Files;
  /** The app's proof that one real person holds this account. */
  person(kind: "person" | "scanned", context: Hex): Promise<PersonAnswer>;
  username(): Promise<string | null>;
  secret(purpose: string): Promise<Uint8Array>;
  random(bytes: number): Uint8Array;
}
interface View { me: string | null; now: number; all: Seen[] | null; trouble: Failure | null }

export class World {
  readonly sample: boolean;
  readonly state = createStore<View>({ me: null, now: 0, all: null, trouble: null });
  private d: Deps;
  private open = new Map<number, Seen>();
  private codes = new Map<string, Promise<string | null>>();
  /** The giveaway on screen, read with every look even when it isn't one of this person's. */
  watching: number | null = null;

  constructor(d: Deps) { this.d = d; this.sample = d.sample; }

  /** Reads everything again. It never throws: `trouble` says what is wrong. */
  async look(): Promise<void> {
    try {
      const c = await this.d.reader();
      const all = await readAll(c);
      const id = this.watching;
      if (id !== null) this.open.set(id, all.find((s) => s.id === id) ?? (await readSeen(c, id)));
      this.state.set({ me: c.me(), now: c.now(), all, trouble: null });
    } catch (e) { this.state.set({ trouble: toChainError(e).failure }); }
  }
  find(id: number): Seen | null { return this.open.get(id) ?? this.state.get().all?.find((s) => s.id === id) ?? null; }
  /** What the app calls this person: a start for the giver's own name. */
  async name(): Promise<string> { return ((await this.d.username().catch(() => null)) ?? "").replace(/\.\d+$/, ""); }
  contract(): Promise<Contract> { return this.d.reader(); }
  async now(): Promise<number> { return (await this.d.reader()).now(); }
  async account(): Promise<string | null> { return (await this.d.signer()).me(); }

  /** The account, before anything is stored or checked: the app may still be asking the person for it. */
  private async signedIn(): Promise<void> { if (!(await this.account())) throw new ChainError({ code: "no-account" }); }

  /** The call that puts this person in line, with the proof the giveaway asks for. It may prompt. */
  async join(id: number, round: number, g: Giveaway): Promise<Call> {
    await this.signedIn();
    return joinCall(id, round, boxOf(await this.d.secret("box")), await proofFor(g, this.d.person));
  }

  // ---------------------------------------------------------------- codes

  /** Seals a code for each person who got one, in the order of the draw, and stores the file. */
  async seal(id: number, round: number, codes: readonly string[]): Promise<Hex> {
    await this.signedIn();
    const c = await this.d.reader(), s = await readSeen(c, id);
    const r = s.round === round ? s.r : s.before!.r;
    const got = (await readLine(c, id, round, r)).filter((e) => e.rank <= cut(r) && e.state !== "passed").sort((a, b) => a.rank - b.rank);
    return this.d.files.put(await sealCodes(codes.slice(0, got.length), got.slice(0, codes.length).map((e) => e.box), this.d.random(32)));
  }
  /** The code sent to this phone, or null when there is none for it. */
  code(digest: Hex): Promise<string | null> {
    if (digest === NONE) return Promise.resolve(null);
    const p = this.codes.get(digest) ?? (async () => { const [file, secret] = await Promise.all([this.d.files.get(digest), this.d.secret("box")]); return file ? openCode(file, secret) : null; })().catch(() => null);
    this.codes.set(digest, p);
    void p.then((x) => { if (x === null) this.codes.delete(digest); });
    return p;
  }
}

/** The proof a giveaway asks for, or an error whose name the screens and the chat put into words. */
export async function proofFor(g: Pick<Giveaway, "who">, person: Deps["person"]): Promise<Proof> {
  if (g.who === "account") return NO_PROOF;
  const a = await person(g.who, CONTEXT);
  if (a.ok) return a.proof;
  throw a.why === "refused" ? new ChainError({ code: "declined" }) : new ChainError({ code: "reverted", name: a.why === "none" ? "NotAPerson" : "NoProof", args: [] });
}
