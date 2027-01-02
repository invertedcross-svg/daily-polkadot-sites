// Her log as the pages see it: the lines, the one being sent, and everything she can do with them.
// The same code runs on the sample's fakes and on Paseo.

import type { Answer } from "../chain/backup.ts";
import { fromBase64, readYesHash, toBase64 } from "../chain/backup.ts";
import { toChainError, type Failure, type Sent } from "../chain/errors.ts";
import { readChain, readLines, readLog, writeCall } from "../chain/log.ts";
import type { Contract, Files, KV } from "../chain/ports.ts";
import { check, type Period } from "../domain/payday.ts";
import type { Account } from "../domain/yes.ts";
import { checkRecord, fromFile, makeRecord, openRecord, sealRecord, type Fault, type Record } from "../domain/record.ts";
import type { Sealed } from "../domain/seal.ts";
import { askable, canAdd, canReopen, current, FORGOTTEN, isLunch, open, shifts, type Entry, type Kind, type Line, type Lunch, type Shift } from "../domain/shifts.ts";
import { bytesToHex, type Hex } from "viem";
import type { Backup, Incoming } from "./backup.ts";
import { afterLine, setReminder, type Bell } from "./reminder.ts";
import { createStore, type Store } from "./store.ts";
import type { Tx } from "./tx.ts";

export type Problem =
  | { what: "not-sent"; failure: Failure; sent: Sent; kind: Kind; /** It was for a past lunch. */ late: boolean }
  /** The log could not be read. What shows is what this phone last saw. */
  | { what: "offline" }
  /** Every line is sealed with another phone's secret. */
  | { what: "locked" }
  /** A tap from an earlier visit that never went out. */
  | { what: "unsent"; kind: Kind; at: number };

export interface Page {
  who: string | null;
  /** Lines the network has. */
  written: Line[];
  sealed: Sealed[];
  /** Her tap, shown at once. It is not written until the network says so. */
  sending: Line | null;
  problem: Problem | null;
  /** False until her log has been read, and when it could not be. */
  ready: boolean;
  loading: boolean;
  /** Who she asked to back up the lunch at this line. */
  asked: { index: number; name: string | null; reached: boolean; hash: string } | null;
  /** His yes, until a line carries it into the log. */
  yes: Answer | null;
  /** What she tapped with no signal, in order. It is on this phone only, and goes out when the log can be reached. */
  held: Held[];
}
export interface Held {
  kind: Kind; at: number;
  /** A past lunch. `at` is when she says it was, and it goes out as added late. */
  late?: true;
}

/** A tap, kept from before it is sent until the network has it. A refresh in between loses nothing, and a second try can say when the first one was. */
interface Unsent {
  kind: Kind; at: number;
  /** Tapped with no signal. It went out by itself once; if that was refused, it needs a tap. */
  held?: true;
}
/** Sent this much later than the tap, a line says both times. */
const PROMPT = 600;
/** Bulletin keeps files for about two weeks. The link says a day less. */
export const KEPT = 13 * 86_400;

export interface Link { hash: string; until: number }
export type Opened =
  | {
    state: "open"; record: Record; shifts: Shift[]; fault: Fault | null;
    /** Against the network's copy. "no": it could not be reached. "gone": it has no such log, as after a wipe. */
    checked: "yes" | "no" | "gone";
    /** The link's last day. Null for a file. */
    until: number | null;
  }
  | { state: "gone"; until: number }
  | { state: "cut" | "offline" };

export interface Deps {
  sample: boolean;
  zone: string | undefined;
  kv: KV;
  tx: Tx;
  files: Files;
  backup: Backup;
  bell: Bell;
  /** What the lunch notification says. */
  bellText: string;
  now(): number;
  reader: () => Promise<Contract>;
  /** Asks the app for the account. Only from something she tapped. */
  signIn(): Promise<unknown>;
  secret(): Promise<Uint8Array>;
  /** His own signing seed, for backing someone up. */
  seed(): Promise<Uint8Array>;
  /** His own account, when he is signed in to the app. Its signature says more than the seed's. */
  account(): Promise<Account | null>;
  username(): Promise<string | null>;
  openRoom(): Promise<boolean>;
  /** Moves the sample's clock before a line. */
  before?(kind: Kind): void;
}

/** The log with what is on its way: her line being sent, and his yes. */
export function shown(p: Page): Shift[] {
  const all = shifts(p.sending ? [...p.written, p.sending] : p.written);
  return p.yes ? all.map((s) => (s.lunch?.index === p.yes?.index && !s.backed ? { ...s, backed: p.yes!.yes } : s)) : all;
}

/** The same once everything that waits for a signal is in: what decides which button comes next. */
export const ahead = (p: Page): Shift[] => (p.held.length === 0 ? shown(p) : shifts(withHeld(p)));
const withHeld = (p: Page): Line[] => [...p.written, ...(p.sending ? [p.sending] : []), ...p.held.map(({ kind, at, late }, i): Line => ({ kind, at, about: late ? at : null, yes: null, index: p.written.length + (p.sending ? 1 : 0) + i }))];

export class Book {
  readonly page: Store<Page> = createStore<Page>({ who: null, written: [], sealed: [], sending: null, problem: null, ready: false, loading: true, asked: null, yes: null, held: [] });
  readonly d: Deps;
  /** The coworkers' rooms it listens in, each with its stop. */
  private hearing = new Map<string, () => void>();
  private unsent: Unsent | null = null;

  constructor(d: Deps) { this.d = d; }

  now(): number { return this.d.now(); }

  /** Reads what is new. On trouble it shows what this phone last saw, and says so. */
  async load(): Promise<boolean> {
    const { kv, backup } = this.d;
    this.page.set({ loading: true });
    this.unsent = await kv.get<Unsent>("unsent");
    this.page.set({ held: (await kv.get<Held[]>("held")) ?? [] });
    try {
      const [contract, secret] = await Promise.all([this.d.reader(), this.d.secret()]);
      const p = this.page.get();
      const log = await readLog(contract, secret, p.ready && p.who === contract.me() ? p.sealed : []);
      const locked = log.shut > 0 && log.lines.length === 0;
      this.page.set((s) => ({
        ...s, who: log.who, written: log.lines, sealed: log.sealed, ready: !locked, loading: false,
        problem: locked ? { what: "locked" } : s.problem?.what === "not-sent" ? s.problem : s.sending ? null : this.waiting(log.lines),
      }));
      this.page.set({ yes: log.who ? await backup.waiting(log.who, log.lines, log.sealed) : null });
      await kv.set("seen", log.lines);
      await this.hear();
      if (!locked) await this.sendHeld();
      return !locked;
    } catch {
      const seen = this.page.get().written.length ? this.page.get().written : (await kv.get<Line[]>("seen")) ?? [];
      this.page.set({ written: seen, ready: false, loading: false, problem: { what: "offline" } });
      return false;
    }
  }

  private async keepHeld(held: Held[]): Promise<void> { this.page.set({ held }); await this.d.kv.set("held", held); }

  /** Keeps a line she tapped with no signal, and the time by this phone's clock. Nothing is kept that would not count. */
  private async hold(kind: Kind, at: number): Promise<void> {
    const p = this.page.get();
    if (!open(ahead(p), this.now()).includes(kind)) return;
    await this.keepHeld([...p.held, { kind, at }]);
  }

  /** There is a signal again: what she tapped goes out in order, each once. She was told it would. */
  private async sendHeld(): Promise<void> {
    const { written, sending, held: [next, ...rest] } = this.page.get();
    // One that was refused keeps its place: the lines after it wait for her tap.
    if (!next || sending || this.waiting(written)) return;
    await this.keepHeld(rest);
    if (next.late) {
      // Turned down, or the signal went again: it stays on the phone until the log is next read.
      if (canAdd(written, next.at, this.now())) void this.write(next.kind, next.at).then((ok) => (ok ? undefined : this.keepHeld([next, ...this.page.get().held])));
      else await this.sendHeld();
      return;
    }
    // Logged some other way since, from the chat or another phone.
    const counts = isLunch(next.kind) ? canAdd(written, next.at, this.now()) : open(shifts(written), next.at).includes(next.kind);
    if (!counts) return this.sendHeld();
    await this.d.kv.set("unsent", (this.unsent = { ...next, held: true }));
    void this.write(next.kind);
  }

  /** The tap that never went out, while it can still be sent. */
  private waiting(lines: readonly Line[]): Problem | null {
    const u = this.unsent;
    // A page closed mid-send never heard that its line landed. Block time can sit a little before the tap.
    const landed = u && lines.some((l) => l.kind === u.kind && l.fixes === undefined && l.at >= u.at - 30);
    return u && !landed && this.now() - u.at < FORGOTTEN && open(shifts(lines), this.now()).includes(u.kind) ? { what: "unsent", kind: u.kind, at: u.at } : null;
  }

  /** Moves on from a send that failed: what is left to say is that the tap still waits, if it does. */
  settle(): void { if (this.page.get().problem?.what === "not-sent") this.page.set((s) => ({ ...s, problem: this.waiting(s.written) })); }

  /** She came back to the page: the chat, another tab or her other phone may have written since. */
  async refresh(): Promise<void> {
    const { sending, loading } = this.page.get();
    if (sending || loading) return;
    this.settle();
    await this.load();
  }

  /** Listens for a coworker's yes, once per coworker. Someone asked earlier can still answer. */
  private async hear() {
    const pair = await this.d.backup.pair();
    if (!pair || this.hearing.has(pair.secret)) return;
    this.hearing.set(pair.secret, () => undefined);
    this.hearing.set(pair.secret, await this.d.backup.hear((a) => this.page.set({ yes: a })));
  }

  /**
   * Writes one line. `about` is when it happened, for a late one. True once the network has it. With no
   * signal it is held on this phone instead, and goes out later with both times.
   */
  async write(kind: Kind, about: number | null = null): Promise<boolean> {
    const { kv } = this.d;
    const start = this.page.get();
    if (start.sending) return false;
    if (start.problem?.what === "offline" && about === null) { this.d.before?.(kind); await this.hold(kind, this.now()); return false; }
    if (!start.ready) return false;
    this.d.before?.(kind);
    const at = this.now(), late = about !== null;
    const tried = this.unsent;
    const again = tried?.kind === kind && (tried.held || at - tried.at < FORGOTTEN) ? Math.min(tried.at, at) : at;
    const held = tried?.held && again === tried.at ? { held: true as const } : {};
    if (about === null && (isLunch(kind) || held.held) && at - again > PROMPT) about = Math.floor(again / 60) * 60;
    const draft = (index: number): Line => ({ kind, about, yes: null, at, index, ...(about === null ? {} : held) });
    this.page.set({ sending: draft(start.written.length), problem: null });
    // A past lunch is not kept: sent again by a tap on the first screen, it would lose its time.
    if (!late) await kv.set("unsent", (this.unsent = { kind, at: again, ...held }));
    const stop = async (failure: Failure, sent: Sent) => {
      if (failure.code === "reverted") await this.load(); // another tab or phone took the place: show what it wrote
      this.page.set({ sending: null, problem: { what: "not-sent", failure, sent, kind, late } });
      return false;
    };
    // Signing in can bring a log with it, and the next number comes from that log.
    await this.d.signIn().catch(() => undefined);
    if (!(await this.load())) {
      this.page.set({ sending: null });
      if (!late && this.page.get().problem?.what === "offline") { // the signal went just now
        await kv.set("unsent", (this.unsent = null));
        await this.keepHeld([{ kind, at: again }, ...this.page.get().held]);
      }
      return false;
    }
    const { who, written } = this.page.get();
    if (!who) return stop({ code: "no-account" }, "no");
    // The log that came with the sign-in may already say this, or have a shift open.
    if (about === null && !open(shifts(written), this.now()).includes(kind)) { await kv.set("unsent", (this.unsent = null)); this.page.set({ sending: null }); return false; }
    // Her tap on a button that names the line is the confirming tap: there is no money in it, and the
    // button says exactly what gets written.
    const failed = await this.put(who, { kind, about, ...(about === null ? {} : held) });
    if (failed) return stop(failed.failure, failed.sent);
    if (!late) await kv.set("unsent", (this.unsent = null));
    await this.load();
    this.page.set({ sending: null });
    await this.sendHeld(); // the next one that waited
    if (about === null) void afterLine(kv, this.d.bell, kind, this.now(), this.offset(), this.d.bellText).catch(() => undefined);
    return true;
  }

  /** Sends one line, with a yes that waits to go in. Null once the network has it. */
  private async put(who: string, entry: Omit<Entry, "yes">): Promise<{ failure: Failure; sent: Sent } | null> {
    const { kv, tx, backup } = this.d;
    const { written, sealed } = this.page.get();
    const yes = await backup.waiting(who, written, sealed);
    await tx.check(writeCall(sealed.length, { ...entry, yes: yes?.yes ?? null }, who, await this.d.secret()));
    await tx.confirm();
    const end = tx.state.get();
    if (end.phase === "failed" && !(end.sent === "unknown" && (await this.load()) && this.page.get().sealed.length > sealed.length)) return end;
    if (yes) await kv.set("yes", null);
    return null;
  }

  /**
   * Puts a wrong tap right with a line of its own: a lunch that was the other answer, or "in" for an
   * "out" tapped too soon. The first line stays. True once the network has it.
   */
  async fix(kind: Lunch | "in", index: number): Promise<boolean> {
    const start = this.page.get();
    if (start.sending || !start.ready) return false;
    this.page.set({ sending: { kind, about: null, yes: null, at: this.now(), index: start.written.length, fixes: index }, problem: null });
    const stop = (failure: Failure, sent: Sent) => { this.page.set({ sending: null, problem: { what: "not-sent", failure, sent, kind, late: true } }); return false; };
    await this.d.signIn().catch(() => undefined);
    if (!(await this.load())) { this.page.set({ sending: null }); return false; }
    const { who, written } = this.page.get();
    if (!who) return stop({ code: "no-account" }, "no");
    // Another tab or the chat may have moved on since.
    const all = shifts(written);
    const fits = kind === "in" ? canReopen(all, this.now()) && all.some((s) => s.out?.index === index) : all.some((s) => s.lunch?.index === index && s.lunch.kind !== kind && !s.fixed);
    if (!fits) { this.page.set({ sending: null }); return false; }
    const failed = await this.put(who, { kind, about: null, fixes: index });
    await this.load();
    if (failed) return stop(failed.failure, failed.sent);
    this.page.set({ sending: null });
    return true;
  }

  /** Minutes her clock is ahead of UTC. */
  private offset(): number {
    const at = new Date(this.now() * 1000);
    if (!this.d.zone) return -at.getTimezoneOffset();
    const wall = new Date(at.toLocaleString("en-US", { timeZone: this.d.zone }));
    return Math.round((wall.getTime() - new Date(at.toLocaleString("en-US", { timeZone: "UTC" })).getTime()) / 60_000);
  }

  canAdd(about: number): boolean { return canAdd(withHeld(this.page.get()), about, this.now()); }
  /** A past lunch. True once the network has it, or once it is on this phone to go out later. */
  async addLate(kind: Lunch, about: number): Promise<boolean> {
    const p = this.page.get();
    if (p.problem?.what !== "offline") return this.write(kind, about);
    if (!this.canAdd(about)) return false;
    await this.keepHeld([...p.held, { kind, at: about, late: true }]);
    return true;
  }

  // ---------------------------------------------------------------- back me up

  async name(): Promise<string> { return (await this.d.kv.get<string>("name")) ?? (await this.d.username().catch(() => null)) ?? ""; }

  /** Asks her coworker about the last lunch she worked. */
  async ask(name: string): Promise<void> {
    const { who, written, sealed } = this.page.get();
    const line = askable(written);
    if (!who || !line) return;
    await this.d.kv.set("name", name);
    const r = await this.d.backup.ask({ who, index: line.index, print: sealed[line.index]!.print }, line.about ?? line.at, name);
    this.page.set({ asked: { index: line.index, name: r.name, reached: r.reached, hash: r.hash } });
    await this.hear();
  }

  /** False when the yes is for a lunch it can no longer be added to. */
  async takeYes(hash: string): Promise<boolean> {
    const a = readYesHash(hash);
    if (!a || !(await this.d.backup.take(a))) return false;
    const { who, written, sealed } = this.page.get();
    const yes = who ? await this.d.backup.waiting(who, written, sealed) : null;
    this.page.set({ yes });
    return !who || yes !== null || shifts(written).some((s) => s.lunch?.index === a.index && s.backed !== null);
  }

  /**
   * His yes. Signed in, his account signs it, and "unsigned" means it did not: nothing went out. `plain`
   * sends one without the account, once he has been told what that leaves out.
   */
  async answer(i: Incoming, name: string, plain = false) {
    const account = plain ? null : await this.d.account().catch(() => null);
    const sent = await this.d.backup.answer(i, name, account ?? (await this.d.seed()));
    return sent ?? (account && name.trim() ? ("unsigned" as const) : null);
  }

  /** When the network got the line a question is about. Null: no such line. Undefined: it can't be reached. */
  async loggedAt(i: Incoming): Promise<number | null | undefined> {
    try {
      const [line] = await readLines(await this.d.reader(), i.ask.who, i.ask.index, 1);
      return line?.print === i.ask.print ? line.at : null;
    } catch { return undefined; }
  }

  // ---------------------------------------------------------------- a copy, and the reminder

  /** Lines the newest copy she kept covers. */
  async kept(): Promise<number> { return (await this.d.kv.get<number>("kept")) ?? 0; }
  async keep(): Promise<void> { await this.d.kv.set("kept", this.page.get().written.length); }

  /** Asks about lunch at this minute of the day from now on, today too when she is on a shift. Null stops it. */
  async remind(minute: number | null): Promise<void> {
    const { kv, bell, bellText } = this.d;
    await setReminder(kv, minute);
    const old = await kv.get<number>("bell");
    if (old !== null) { await kv.set("bell", null); await bell.cancel(old).catch(() => undefined); }
    const shift = current(shifts(this.page.get().written), this.now());
    if (minute !== null && shift && !shift.lunch) await afterLine(kv, bell, "in", this.now(), this.offset(), bellText).catch(() => undefined);
  }

  // ---------------------------------------------------------------- payday

  /** What one shift pays, in minutes, with lunch taken off. */
  async paid(): Promise<number> { return (await this.d.kv.get<number>("paid")) ?? 480; }
  async period(): Promise<Period | null> { return this.d.kv.get<Period>("period"); }
  async stub(): Promise<string> { return (await this.d.kv.get<string>("stub")) ?? ""; }
  async keepStub(period: Period, paid: number, stub: string): Promise<void> {
    await this.d.kv.set("period", period); await this.d.kv.set("paid", paid); await this.d.kv.set("stub", stub);
  }
  check(period: Period, paid: number, stub: number | null) { return check(shown(this.page.get()), period, paid, stub); }

  async record(period: Period, name: string): Promise<Record | null> {
    const { who, sealed, written } = this.page.get();
    if (!who) return null;
    await this.d.kv.set("name", name);
    const zone = this.d.zone ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
    return makeRecord({ sealed, lines: written, who, secret: await this.d.secret(), name, zone, period });
  }

  /** Stores the sealed record and gives the one link that opens it. Throws a ChainError. */
  async send(record: Record): Promise<Link> {
    const key = crypto.getRandomValues(new Uint8Array(32));
    await this.d.signIn().catch((e: unknown) => { throw toChainError(e); });
    const cid = await this.d.files.put(sealRecord(record, bytesToHex(key))).catch((e: unknown) => { throw toChainError(e); });
    const until = this.now() + KEPT;
    return { hash: `#record=${cid}.${toBase64(key)}.${until.toString(36)}`, until };
  }

  async open(hash: string): Promise<Opened> {
    const m = /^#record=([A-Za-z0-9]{6,120})\.([\w-]{43})\.([0-9a-z]{4,8})$/.exec(hash);
    if (!m) return { state: "cut" };
    const until = parseInt(m[3]!, 36);
    let bytes: Uint8Array | null;
    try { bytes = await this.d.files.get(m[1]!); } catch { return { state: "offline" }; }
    if (!bytes) return this.now() > until ? { state: "gone", until } : { state: "offline" };
    let key: Hex;
    try { key = bytesToHex(fromBase64(m[2]!)); } catch { return { state: "cut" }; }
    const record = openRecord(bytes, key);
    return record ? this.verify(record, until) : { state: "cut" };
  }

  async openFile(text: string): Promise<Opened> {
    const record = fromFile(text);
    return record ? this.verify(record, null) : { state: "cut" };
  }

  /** The same record against the network as it is now. */
  recheck(record: Record) { return this.verify(record, null); }

  /** Against the network's own copy. When that is out of reach, only what the record says about itself. */
  private async verify(record: Record, until: number | null): Promise<Extract<Opened, { state: "open" }>> {
    const chain = await this.d.reader().then((c) => readChain(c, record)).catch(() => null);
    // No line at all for this account: the test network was wiped, or the copy was made up. Nobody can tell which.
    const gone = chain !== null && !chain.before && !chain.after && chain.lines.length === 0;
    const found = checkRecord(record, gone ? null : chain);
    // The sample's log is made again at each visit, so it says nothing about a file saved in an earlier one.
    if (this.d.sample && found.fault === "differs") return { state: "open", record, until, checked: "no", ...checkRecord(record, null) };
    return { state: "open", record, until, checked: gone ? "gone" : chain ? "yes" : "no", ...found };
  }

  // ---------------------------------------------------------------- another phone

  /** Her secret as text, for a phone the app gives a different one. */
  async code(): Promise<string> { return bytesToHex(await this.d.secret()).slice(2).match(/.{8}/g)!.join(" "); }
  /** Opens the log with a code from her other phone. The old secret stays when the code does not fit. */
  async useCode(text: string): Promise<boolean> {
    const hex = text.toLowerCase().replace(/[^0-9a-f]/g, "");
    if (hex.length !== 64) return false;
    const { kv } = this.d;
    const old = await kv.get<string>("secret:log");
    await kv.set("secret:log", hex);
    const opened = await this.load();
    if (!opened || this.page.get().written.length === 0) { await kv.set("secret:log", old); await this.load(); return false; }
    return true;
  }
  /** Finds the log of whoever is signed in. */
  async find(): Promise<void> { await this.d.signIn().catch(() => undefined); await this.load(); }

  close(): void { for (const stop of this.hearing.values()) stop(); this.hearing.clear(); }
}
