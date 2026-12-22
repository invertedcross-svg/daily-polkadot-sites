// Both ends of "back me up", for the page and for the chat. What has been asked and answered is in
// the storage they share, so an answer that reaches one of them is there for the other.

import { answerIn, answerSignal, askHash, askIn, askSignal, newPair, roomOf, yesHash, type Answer, type Ask, type Pair, type Signal } from "../chain/backup.ts";
import type { KV, Live } from "../chain/ports.ts";
import type { Sealed } from "../domain/seal.ts";
import type { Line, Yes } from "../domain/shifts.ts";
import { isYes, sayYes, sayYesAs, type Account, type Lunch } from "../domain/yes.ts";

/** A question on this phone from someone it has backed up before, or from a link. */
export interface Incoming { pair: Pair; ask: Ask; answered: boolean }
/** How long a question stands: past this he would be answering from memory. */
const STANDS = 24 * 3600;
/** Two phones' clocks may differ by this much. A question from further ahead would never grow old. */
const AHEAD = 600;
const MOST = 12;

export class Backup {
  private kv: KV;
  private live: Live<Signal>;
  private now: () => number;
  constructor(kv: KV, live: Live<Signal>, now: () => number) { this.kv = kv; this.live = live; this.now = now; }

  // ---- her side

  pair(): Promise<Pair | null> { return this.kv.get<Pair>("pair"); }

  /** Asks her coworker. `reached` is false when she has none yet or the store is away: then send the link. */
  async ask(lunch: Lunch, at: number, name: string): Promise<{ reached: boolean; name: string | null; hash: string }> {
    const known = await this.pair();
    const pair = known ?? newPair();
    if (!known) await this.kv.set("pair", pair);
    const ask: Ask = { ...lunch, at, name };
    await this.kv.set("asked", ask);
    const sent = await this.live.publish(roomOf(pair), askSignal(pair, ask));
    return { reached: sent && pair.name !== null, name: pair.name, hash: askHash(pair, ask) };
  }

  /** The next question goes to someone new. */
  async forget(): Promise<void> { await this.kv.set("pair", null); }

  /** Waits for his yes. Returns the stop. */
  async hear(on: (a: Answer) => void): Promise<() => void> {
    const pair = await this.pair();
    return pair ? this.live.subscribe(roomOf(pair), (s) => { const a = answerIn(pair, s); if (a) void this.take(a, pair).then((ok) => { if (ok) on(a); }); }) : () => undefined;
  }

  /** Keeps an answer that fits what she asked. Whoever gave it is who she asks next time. */
  async take(a: Answer, from?: Pair): Promise<boolean> {
    const asked = await this.kv.get<Ask>("asked");
    if (!asked || a.index !== asked.index || !isYes(asked, a.yes)) return false;
    await this.kv.set("yes", a);
    const pair = from ?? (await this.pair());
    if (pair) await this.kv.set("pair", { ...pair, name: a.yes.name });
    return true;
  }

  /** A yes that has not gone into the log yet, and would land on the right lunch if it went now. */
  async waiting(who: string, lines: readonly Line[], sealed: readonly Sealed[]): Promise<Answer | null> {
    const a = await this.kv.get<Answer>("yes");
    if (!a) return null;
    const last = lines.filter((l) => l.kind === "no-lunch").at(-1);
    const print = sealed[a.index]?.print;
    if (last?.index !== a.index || !print || !isYes({ who, index: a.index, print }, a.yes)) return null;
    return lines.some((l) => l.index > a.index && l.yes) ? null : a;
  }

  // ---- his side

  incoming(): Promise<Incoming | null> { return this.kv.get<Incoming>("incoming"); }

  /** Questions from everyone this phone has backed up before. Returns the stop. */
  async listen(on: (i: Incoming) => void): Promise<() => void> {
    const pairs = (await this.kv.get<Pair[]>("backing")) ?? [];
    const stops = pairs.map((pair) => this.live.subscribe(roomOf(pair), (s) => {
      const ask = askIn(pair, s);
      if (ask) void this.arrived(pair, ask).then((i) => { if (i) on(i); });
    }));
    return () => { for (const stop of stops) stop(); };
  }

  /** Keeps a question, unless it is old or this phone has it already. */
  async arrived(pair: Pair, ask: Ask): Promise<Incoming | null> {
    if (this.now() - ask.at > STANDS || ask.at - this.now() > AHEAD) return null;
    const had = await this.incoming();
    if (had && had.ask.print === ask.print) return had.answered ? null : had;
    const i: Incoming = { pair, ask, answered: false };
    await this.kv.set("incoming", i);
    return i;
  }

  /**
   * Signs his yes, with his account or else with a key from this phone's `seed`, and sends it. `hash` is
   * the same yes as a link, for when it did not get through. Null when there is no name, or no signature.
   */
  async answer(i: Incoming, name: string, by: Uint8Array | Account): Promise<{ yes: Yes; reached: boolean; hash: string } | null> {
    const yes = by instanceof Uint8Array ? sayYes(i.ask, name, by) : await sayYesAs(i.ask, name, by).catch(() => null);
    if (!yes) return null;
    const a: Answer = { index: i.ask.index, yes };
    const reached = await this.live.publish(roomOf(i.pair), answerSignal(i.pair, a));
    await this.kv.set("incoming", { ...i, answered: true });
    await this.kv.set("name", yes.name);
    const known = (await this.kv.get<Pair[]>("backing")) ?? [];
    await this.kv.set("backing", [i.pair, ...known.filter((p) => p.secret !== i.pair.secret)].slice(0, MOST));
    return { yes, reached, hash: yesHash(a) };
  }

  /** "I can't say": the question goes away and nothing is sent. */
  async pass(i: Incoming): Promise<void> { await this.kv.set("incoming", { ...i, answered: true }); }
}
