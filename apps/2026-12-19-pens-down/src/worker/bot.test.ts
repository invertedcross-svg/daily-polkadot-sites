// The quiz chat end to end, on the in-memory chain: Priya's phone and Dev's (the host's) each run
// their own bot against one chain. A round opens and Priya's room says so once; she types
// "4 Ulaanbaatar" and the working sheet the page shares changes; she hands in and Dev can open the
// sealed sheet; a team that didn't hand in hears it scores 0; Dev says pens down from his room;
// a restart repeats nothing.

import assert from "node:assert/strict";
import { test } from "node:test";
import { FakeChain } from "../chain/fake.ts";
import type { Backend, Call, Hex } from "../chain/types.ts";
import { checkCommitment, commitSalt, fromHex, keyPair, openAsHost, toHex } from "../domain/seal.ts";
import { Bot, type ChatLike, type KV } from "./bot.ts";
import { draftKey } from "./logic.ts";

const T0 = 1_800_000_000;
const DEV = "0x" + "aa".repeat(20);
const PRIYA = "0x" + "01".repeat(20);
const TOM = "0x" + "02".repeat(20);
const ENTRY = 2_000_000n;
const ROOM = "room:pens-down/quiz/1";

class Chat implements ChatLike {
  rooms = new Map<string, string>(); // roomId -> name
  log: { room: string; text: string; alt: string }[] = [];
  async registerRoom(req: { roomIdSource: string; name: string }) { const id = `room:${req.roomIdSource}`; this.rooms.set(id, req.name); return { roomId: id }; }
  async sendText(roomId: string, text: string, alt: string) { this.log.push({ room: roomId, text, alt }); }
  texts(room = ROOM) { return this.log.filter((m) => m.room === room).map((m) => m.text); }
  last(room = ROOM) { return this.texts(room).at(-1) ?? ""; }
}

class Store implements KV {
  kv = new Map<string, string>();
  async get<T>(k: string) { const v = this.kv.get(k); return v === undefined ? null : (JSON.parse(v) as T); }
  async set(k: string, v: unknown) { this.kv.set(k, JSON.stringify(v)); }
}

/** One phone's view of the shared chain: every call is made as that person; prepare and send are recorded. */
function as(chain: FakeChain, who: string, calls: Call[]): Backend {
  return new Proxy(chain, {
    get(t, k) {
      const v: unknown = Reflect.get(t, k);
      if (typeof v !== "function") return v;
      return (...a: unknown[]) => {
        t.as(who);
        if (k === "send") calls.push((a[0] as { call: Call }).call);
        return (v as (...x: unknown[]) => unknown).apply(t, a);
      };
    },
  }) as unknown as Backend;
}

function phone(chain: FakeChain, who: string, seed: number, store = new Store(), chat = new Chat()) {
  const calls: Call[] = [];
  const notes: string[] = [];
  let n = 0;
  const secret = new Uint8Array(32).fill(seed);
  const bot = new Bot({
    chat, store, backend: async () => as(chain, who, calls),
    teamSecret: async () => secret, random: (len) => new Uint8Array(len).fill(++n),
    notify: async ({ text }) => { notes.push(text); },
  });
  const type = (text: string, room = ROOM) => bot.onText(room, text);
  return { bot, chat, store, calls, notes, secret, type };
}

function night() {
  const chain = new FakeChain(T0, DEV);
  const devKeys = keyPair(new Uint8Array(32).fill(9));
  for (const a of [DEV, PRIYA, TOM]) chain.fund(a, 100_000_000n);
  chain.as(DEV).run({ fn: "create", name: "Tuesday at The Wheatsheaf", entryPerHead: ENTRY, rounds: 3, questions: 8, splitBps: [7000, 3000, 0], hostKey: toHex(devKeys.public) as Hex, finishBy: T0 + 4 * 3600 });
  chain.as(PRIYA).run({ fn: "join", quiz: 1, teamName: "Quiz Team Aguilera", players: 4 });
  chain.as(TOM).run({ fn: "join", quiz: 1, teamName: "Les Quizerables", players: 5 });
  const host = (call: Call) => chain.as(DEV).run(call);
  return { chain, devKeys, host };
}

test("a team's room: joined on first sight, a round opening posted once with a notification, nothing at start-up", async () => {
  const { chain, host } = night();
  const priya = phone(chain, PRIYA, 1);
  await priya.bot.start();
  await priya.bot.tick();
  assert.equal(priya.chat.rooms.get(ROOM), "Tuesday at The Wheatsheaf, quiz 1");
  assert.deepEqual(priya.chat.texts(), ["You're in as Quiz Team Aguilera. Entry paid: $8. I'll post here when round 1 opens."]);
  assert.deepEqual(priya.notes, []);
  host({ fn: "openRound", quiz: 1 });
  await priya.bot.tick();
  await priya.bot.tick();
  const opens = priya.chat.texts().filter((t) => t.startsWith("Round 1 is open"));
  assert.deepEqual(opens, ["Round 1 is open: 8 questions. Reply with answers like 4 Ulaanbaatar, then hand in.\n\nReply with a number:\n1. See your sheet\n2. Hand in"]);
  assert.deepEqual(priya.notes, ["Round 1 of Tuesday at The Wheatsheaf is open. Answer in the chat or on the page."]);
});

test("typing answers updates the working sheet the page shares, and the sheet shows them numbered", async () => {
  const { chain, host } = night();
  host({ fn: "openRound", quiz: 1 });
  const priya = phone(chain, PRIYA, 1);
  await priya.bot.start();
  await priya.bot.tick();
  await priya.type("4 Ulaanbaatar");
  assert.deepEqual(await priya.store.get<string[]>(draftKey(1, 1)), ["", "", "", "Ulaanbaatar", "", "", "", ""]);
  assert.equal(priya.chat.last(), "Q4 saved. 1 of 8 written.\n\nReply with a number:\n1. See your sheet\n2. Hand in");
  // The page wrote question 1 meanwhile: the room sees it.
  await priya.store.set(draftKey(1, 1), ["Paris", "", "", "Ulaanbaatar", "", "", "", ""]);
  await priya.type("1");
  assert.match(priya.chat.last(), /^Your sheet for round 1, 2 of 8 written:\n\n1\. Paris\n2\. \(blank\)\n3\. \(blank\)\n4\. Ulaanbaatar\n/);
  await priya.type("7");
  assert.match(priya.chat.last(), /^There's no option 7 just now\./);
});

test("hand in seals the sheet to the host's key, sends handIn, and the host can open it", async () => {
  const { chain, host, devKeys } = night();
  host({ fn: "openRound", quiz: 1 });
  const priya = phone(chain, PRIYA, 1);
  await priya.bot.start();
  await priya.bot.tick();
  await priya.type("1 Paris\n4 Ulan Bator");
  await priya.type("2");
  assert.equal(priya.calls.length, 1);
  const call = priya.calls[0];
  assert.equal(call.fn, "handIn");
  if (call.fn !== "handIn") return;
  assert.equal(call.round, 1);
  const answers = ["Paris", "", "", "Ulan Bator", "", "", "", ""];
  assert.deepEqual(openAsHost(fromHex(call.sheet), 1, 1, devKeys.secret), answers);
  assert.ok(checkCommitment(1, 1, PRIYA, answers, commitSalt(priya.secret, 1, 1), call.commitment));
  assert.equal((await chain.sheet(1, 1, PRIYA)).sheet, call.sheet.toLowerCase());
  const texts = priya.chat.texts();
  assert.equal(texts.at(-2), "Approve handing in round 1 in the Polkadot app.");
  assert.equal(texts.at(-1), "Handed in round 1: 2 of 8 answered. You can change it until pens down.\n\nReply with a number:\n1. See your sheet\n2. Hand in again");
  // The next look doesn't say it again.
  const before = texts.length;
  await priya.bot.tick();
  assert.equal(priya.chat.texts().length, before);
  // An empty sheet doesn't go in.
  host({ fn: "pensDown", quiz: 1 });
  host({ fn: "openRound", quiz: 1 });
  await priya.bot.tick();
  await priya.type("hand in");
  assert.match(priya.chat.last(), /^Your sheet is empty\./);
  assert.equal(priya.calls.length, 1);
});

test("pens down without a sheet: the 0-score line and a notification; with one: sealed", async () => {
  const { chain, host } = night();
  host({ fn: "openRound", quiz: 1 });
  const priya = phone(chain, PRIYA, 1);
  const tom = phone(chain, TOM, 2);
  for (const p of [priya, tom]) { await p.bot.start(); await p.bot.tick(); }
  await priya.type("4 Ulaanbaatar; hand in");
  host({ fn: "pensDown", quiz: 1 });
  await priya.bot.tick();
  await tom.bot.tick();
  assert.equal(priya.chat.last(), "Pens down on round 1. Your sheet is sealed.");
  assert.equal(tom.chat.last(), "Pens down on round 1. Your sheet didn't go in, so this round scores 0.");
  assert.deepEqual(tom.notes, ["Pens down on round 1 of Tuesday at The Wheatsheaf. Your sheet didn't go in."]);
  assert.deepEqual(priya.notes, []);
  // Writing after pens down is refused in words.
  await tom.type("4 Ulaanbaatar");
  assert.equal(tom.chat.last(), "Pens are down on round 1, so the sheet can't change now. I'll post here when round 2 opens.");
});

test("a stale number: hand in picked after pens down explains instead of sending", async () => {
  const { chain, host } = night();
  host({ fn: "openRound", quiz: 1 });
  const priya = phone(chain, PRIYA, 1);
  await priya.bot.start();
  await priya.bot.tick(); // shows 1. See your sheet 2. Hand in
  await priya.type("4 Ulaanbaatar");
  host({ fn: "pensDown", quiz: 1 }); // before the room has posted it
  await priya.type("2");
  assert.equal(priya.calls.length, 0);
  assert.equal(priya.chat.last(), "Pens are down on round 1, so the sheet can't change now.");
});

test("a restart with the same storage doesn't repost anything", async () => {
  const { chain, host } = night();
  host({ fn: "openRound", quiz: 1 });
  const store = new Store();
  const first = phone(chain, PRIYA, 1, store);
  await first.bot.start();
  await first.bot.tick();
  assert.ok(first.chat.texts().length >= 2);
  const again = phone(chain, PRIYA, 1, store);
  await again.bot.start();
  await again.bot.tick();
  assert.deepEqual(again.chat.log, []);
  host({ fn: "pensDown", quiz: 1 });
  await again.bot.tick();
  assert.deepEqual(again.chat.texts(), ["Pens down on round 1. Your sheet didn't go in, so this round scores 0."]);
});

test("the host's room: hello, sheets coming in, pens down by number, ready to mark", async () => {
  const { chain, host } = night();
  const dev = phone(chain, DEV, 9);
  const priya = phone(chain, PRIYA, 1);
  await dev.bot.start();
  await dev.bot.tick();
  assert.match(dev.chat.texts()[0], /^You're hosting Tuesday at The Wheatsheaf: 2 teams so far, \$18 in the pot\./);
  assert.match(dev.chat.last(), /Reply with a number:\n1\. Open round 1$/);
  await dev.type("1");
  assert.deepEqual(dev.calls.map((c) => c.fn), ["openRound"]);
  assert.match(dev.chat.last(), /^Round 1 is open: 0 of 2 sheets in\.\n\nReply with a number:\n1\. Pens down$/);
  await priya.bot.start();
  await priya.bot.tick();
  await priya.type("4 Ulaanbaatar\nhand in");
  await dev.bot.tick(); // the count changed, but less than 30 s after the last line
  assert.match(dev.chat.last(), /^Round 1 is open/);
  chain.advance(30);
  await dev.bot.tick();
  assert.equal(dev.chat.last(), "1 of 2 sheets in. 1 sheet still out: Les Quizerables.\n\nReply with a number:\n1. Pens down");
  chain.advance(60);
  await dev.bot.tick();
  assert.match(dev.chat.last(), /^1 sheet still out: Les Quizerables\./);
  await dev.type("pens down");
  assert.deepEqual(dev.calls.map((c) => c.fn), ["openRound", "pensDown"]);
  assert.equal(dev.chat.last(), "Pens down on round 1: 1 of 2 sheets went in. Round 1 is ready to mark: open the quiz page to mark it by piles.\n\nReply with a number:\n1. Open round 2");
  assert.equal((await chain.quiz(1)).roundOpen, false);
  // Teams can't say pens down.
  await priya.type("1");
  assert.equal(priya.calls.filter((c) => c.fn === "pensDown").length, 0);
});

test("marked and finished: the score, the place, what's owed, and collecting from the room", async () => {
  const { chain, host } = night();
  host({ fn: "openRound", quiz: 1 });
  const priya = phone(chain, PRIYA, 1);
  await priya.bot.start();
  await priya.bot.tick();
  await priya.type("1 a; 2 b; 3 c; hand in");
  host({ fn: "pensDown", quiz: 1 });
  host({ fn: "mark", quiz: 1, round: 1, masks: [0b111, 0] });
  await priya.bot.tick();
  assert.equal(priya.chat.last(), "Round 1 marked: you scored 3 of 8. You're 1st with 3.");
  for (const r of [2, 3]) {
    host({ fn: "openRound", quiz: 1 });
    host({ fn: "pensDown", quiz: 1 });
    host({ fn: "mark", quiz: 1, round: r, masks: [0, 0] });
  }
  host({ fn: "finish", quiz: 1 });
  priya.notes.length = 0;
  await priya.bot.tick();
  assert.equal(priya.chat.last(), "Final: you came 1st with 3. You're owed $12.60.\n\nReply with a number:\n1. Collect $12.60");
  assert.deepEqual(priya.notes, ["You're owed $12.60 from Tuesday at The Wheatsheaf. Collect it in the chat."]);
  await priya.type("collect");
  assert.equal(priya.calls.at(-1)?.fn, "withdraw");
  assert.equal(priya.chat.last(), "Collected $12.60. It's in your Pens Down account.");
  assert.equal(await chain.owed(PRIYA), 0n);
});
