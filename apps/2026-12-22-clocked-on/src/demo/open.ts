// A sample stage as a working book on the fakes, and where in the product it opens.

import { askIn, answerSignal, roomOf, type Signal } from "../chain/backup.ts";
import { ChainError } from "../chain/errors.ts";
import { FakeFiles } from "../chain/files.ts";
import { localStore } from "../chain/host.ts";
import type { LogState } from "../chain/log.ts";
import type { Sealed } from "../domain/seal.ts";
import { Backup } from "../state/backup.ts";
import { Book } from "../state/book.ts";
import { DEVON, DEVON_SEED, devonsYes, MARISOL, NAMES, nextMoment, PAIR, PERIOD, sample, SECRET, STUB, ZONE, type Stage } from "./sample.ts";
import { openStage } from "./scenario.ts";

const hex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
/** Milliseconds Devon takes to see the question. */
const ANSWERS = 1200;
/** Seconds until there is a signal again. */
const UPSTAIRS = 24 * 60;

export interface Opening { book: Book; /** The link this stage arrives by, or the screen it starts on. */ at: "home" | "late" | "payday" | "ask" | "record"; hash: string }

export async function openSample(stage: Stage, delay = 400): Promise<Opening> {
  const { contract, live, tx } = openStage<LogState, Signal, Stage>(sample, stage, delay);
  const kv = localStore(null);
  const files = new FakeFiles();
  const now = () => contract.now();
  const offline = async () => { throw new ChainError({ code: "timeout", during: "connect" }); };
  const book = new Book({
    sample: true, zone: ZONE, kv, tx, files, now,
    backup: new Backup(kv, live, now),
    bell: { ring: async () => 1, cancel: async () => undefined },
    bellText: "",
    reader: async () => contract,
    signIn: async () => undefined,
    secret: async () => SECRET, seed: async () => DEVON_SEED,
    account: async () => DEVON,
    username: async () => (stage === "ask" ? NAMES.devon : NAMES.marisol),
    openRoom: async () => false,
    before: (kind) => { const to = nextMoment(kind, contract.clock); if (to > contract.clock) contract.advance(to - contract.clock); },
  });
  await kv.set("secret:log", hex(SECRET));
  await kv.set("period", PERIOD);
  if (stage === "payday") await kv.set("stub", STUB);

  if (stage === "ask") {
    const { sealed, written } = await loaded(book);
    const lunch = written.at(-1)!;
    await book.d.backup.arrived({ ...PAIR, name: null }, { who: MARISOL, index: lunch.index, print: sealed[lunch.index]!.print, at: lunch.at, name: NAMES.marisol });
    return { book, at: "ask", hash: "" };
  }
  if (stage !== "empty" && stage !== "alone") await kv.set("pair", PAIR);
  await loaded(book);
  // Devon's phone, on the ward: it hears the question and he says yes.
  live.subscribe(roomOf(PAIR), (s) => {
    const ask = askIn(PAIR, s);
    const yes = ask && devonsYes(ask);
    if (yes) setTimeout(() => void live.publish(roomOf(PAIR), answerSignal(PAIR, { index: ask.index, yes })), delay === 0 ? 0 : ANSWERS);
  });

  if (stage === "record" || stage === "expired") {
    const record = await book.record(PERIOD, NAMES.marisol);
    const link = await book.send(record!);
    if (stage === "record") return { book, at: "record", hash: link.hash };
    return { book, at: "record", hash: link.hash.replace("sample1", "sample0").replace(/[^.]+$/, (book.now() - 7 * 86_400).toString(36)) };
  }
  if (stage === "offline") {
    // The basement. Once a lunch waits on the phone, "Reconnect" finds her upstairs, 24 minutes later.
    let up = false;
    book.d.reader = async () => {
      if (!up && book.page.get().held.length === 0) return offline();
      if (!up) { up = true; contract.advance(UPSTAIRS); }
      return contract;
    };
    await book.load();
  }
  return { book, at: stage === "late" || stage === "payday" ? stage : "home", hash: "" };
}

async function loaded(book: Book): Promise<{ sealed: Sealed[]; written: ReturnType<Book["page"]["get"]>["written"] }> {
  await book.load();
  return book.page.get();
}
