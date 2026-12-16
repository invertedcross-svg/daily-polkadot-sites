import { test } from "node:test";
import assert from "node:assert/strict";
import fc from "fast-check";
import { Bot, type ChatLike, type Payload, type KV } from "./bot.ts";
import { parseAction, actionsFor, newPosts, emptyMemory } from "./logic.ts";
import { FakeChain } from "../chain/fake.ts";
import { week } from "../state/view.ts";

const FEE = 60_000_000_000n;
const org = "0x" + "0a".repeat(20);
const p = (i: number) => "0x" + (i + 1).toString(16).padStart(40, "0");

class FakeChat implements ChatLike {
  rooms = new Map<string, string>();
  sent: { roomId: string; payload: Payload; alt?: string }[] = [];
  async registerRoom(req: { roomIdSource: string }) {
    if (!this.rooms.has(req.roomIdSource)) this.rooms.set(req.roomIdSource, "room-" + this.rooms.size);
    return { roomId: this.rooms.get(req.roomIdSource)! };
  }
  async sendMessage(roomId: string, payload: Payload, o?: { alt?: string }) {
    this.sent.push({ roomId, payload, alt: o?.alt });
    return { messageId: "m" + this.sent.length };
  }
  texts() { return this.sent.map((m) => (m.payload.tag === "Text" ? m.payload.value.text : m.payload.value.text ?? "")); }
  buttons(i = this.sent.length - 1) { const m = this.sent[i]; return m.payload.tag === "Actions" ? m.payload.value.actions : []; }
}
class MemKV implements KV {
  m = new Map<string, string>();
  async get<T>(k: string) { const v = this.m.get(k); return v ? (JSON.parse(v) as T) : null; }
  async set(k: string, v: unknown) { this.m.set(k, JSON.stringify(v)); }
}

function world(me: string, capacity = 2) {
  const c = new FakeChain(org, 1_800_000_000);
  c.delay = 0;
  for (let i = 0; i < 10; i++) c.fund(p(i), 100n * FEE);
  c.fund(org, 100n * FEE);
  c.as(org, { fn: "createGame", title: "Tuesday volleyball", place: "Marsa sports hall", capacity, teams: 2, fee: FEE, personOnly: false });
  const t = c.now();
  c.as(org, { fn: "openSession", gameId: 1, closesAt: t + 86400, cutoff: t + 2 * 86400, startsAt: t + 3 * 86400 });
  c.setMe(me);
  const chat = new FakeChat();
  const store = new MemKV();
  const opened: string[] = [];
  const said: string[] = [];
  const bot = new Bot({
    chat, backend: c, store, icon: "https://fair-shake-dec16.paseo.li/icon.png",
    nick: () => "Mira", games: async () => [1],
    openPage: async (g, s) => { opened.push(`${g}/${s}`); },
    rollcall: async (_sid, s) => { said.push(s); return true; },
    provePerson: async () => ({ ok: false, why: "Not a person." }),
  });
  return { c, chat, store, bot, opened, said };
}
const press = (bot: Bot, roomId: string, actionId: string) => bot.onAction({ roomId, payload: { tag: "ActionTriggered", value: { messageId: "x", actionId } } });

test("an open week is announced once, with an Enter button, in one room per game", async () => {
  const { chat, bot } = world(p(5));
  await bot.start();
  await bot.tick();
  await bot.tick();
  assert.equal(chat.sent.length, 1);
  assert.equal(chat.rooms.get("fair-shake/game/1"), "room-0");
  assert.match(chat.texts()[0], /Week 1 of Tuesday volleyball is open: 2 places, 6 PAS a place/);
  assert.ok(chat.buttons(0).some((b) => b.actionId === "enter:1:1" && b.title === "Enter for 6 PAS"));
});

test("paying to enter from the chat asks first, then sends exactly the fee", async () => {
  const { c, chat, bot } = world(p(5));
  await bot.start();
  await bot.tick();
  await press(bot, "room-0", "enter:1:1");
  const card = chat.sent[chat.sent.length - 1];
  assert.match(chat.texts().at(-1)!, /held by the Fair Shake contract/);
  assert.deepEqual(chat.buttons().map((b) => b.title), ["Pay 6 PAS", "Not now"]);
  assert.equal(card.payload.tag, "Actions");
  assert.equal(c.s.entries[1].length, 0, "nothing sent before the confirm");
  const before = c.s.wallets[p(5)];
  await press(bot, "room-0", "ok:enter:1:1");
  assert.equal(c.s.entries[1][0].nick, "Mira");
  assert.equal(c.s.wallets[p(5)], before - FEE);
  assert.ok(chat.texts().some((t) => /Done: you're in the draw/.test(t)));
});

test("after the draw each person hears their own result once, and a freed place is announced", async () => {
  const a = world(p(0));
  const { c, chat, bot } = a;
  for (let i = 0; i < 3; i++) c.as(p(i), { fn: "enter", sid: 1, nick: `P${i}`, level: 3, fee: FEE });
  await bot.start();
  await bot.tick();
  c.skip(86400 + 1);
  c.as(org, { fn: "close", sid: 1 });
  c.skip(30);
  c.as(org, { fn: "draw", sid: 1 });
  await bot.tick();
  await bot.tick();
  const mine = c.s.entries[1][0].status;
  const personal = chat.texts().filter((t) => /You're in for|on the waiting list this time/.test(t));
  assert.equal(personal.length, 1);
  if (mine === "waiting") {
    const inn = c.s.entries[1].find((e) => e.status === "in")!;
    c.as(inn.account, { fn: "leave", sid: 1 });
    await bot.tick();
    assert.match(chat.texts().at(-1)!, /A place opened up: you're in/);
  }
});

test("a restart remembers the room and what was already said", async () => {
  const { c, chat, store, bot } = world(p(5));
  await bot.start();
  await bot.tick();
  const again = new Bot({ ...(bot as unknown as { d: ConstructorParameters<typeof Bot>[0] }).d, store });
  await again.start();
  await again.tick();
  assert.equal(chat.sent.length, 1);
  assert.equal(chat.rooms.size, 1);
  void c;
});

test("typed messages always get an answer with the buttons that apply", async () => {
  const { chat, bot } = world(p(5));
  await bot.start();
  await bot.tick();
  for (const t of ["help", "is this fair?", "hello", ""]) {
    await bot.onAction({ roomId: "room-0", payload: { tag: "MessagePosted", value: { tag: "Text", value: { text: t } } } });
    assert.ok(chat.texts().at(-1)!.length > 20);
    assert.ok(chat.buttons().length >= 2);
  }
});

test("out-of-date and junk buttons never act", async () => {
  const { c, chat, bot } = world(p(5));
  await bot.start();
  await bot.tick();
  await press(bot, "room-0", "draw:1:1"); // no draw yet
  assert.match(chat.texts().at(-1)!, /out of date/);
  await press(bot, "room-0", "ok:enter:1:999");
  assert.equal(c.s.entries[1].length, 0);
  fc.assert(fc.property(fc.string(), (s) => { const r = parseAction(s); if (r && r.kind === "step") assert.ok(r.gameId >= 1); }));
});

test("roll call and the page are one press away on game day", async () => {
  const { c, chat, bot, said, opened } = world(p(0), 4);
  c.as(p(0), { fn: "enter", sid: 1, nick: "Mira", level: 3, fee: FEE });
  c.skip(86400 + 1);
  c.as(org, { fn: "close", sid: 1 });
  c.skip(2 * 86400 - 3600);
  await bot.start();
  await bot.tick();
  assert.ok(chat.texts().some((t) => /Game day/.test(t)));
  const ids = chat.buttons().map((b) => b.actionId);
  assert.ok(ids.includes("rc:omw:1:1") && ids.includes("rc:late:1:1"));
  await press(bot, "room-0", "rc:omw:1:1");
  assert.deepEqual(said, ["omw"]);
  await press(bot, "room-0", "page:1:1");
  assert.deepEqual(opened, ["1/1"]);
});

test("every button the chat shows maps back to a step the view offers", async () => {
  const { c } = world(p(3));
  const g = (await c.getGame(1))!;
  const v = week({ game: g, session: await c.getSession(1), entries: [], me: p(3), now: c.now(), block: 1000, credit: 0n });
  for (const a of actionsFor(v)) assert.ok(parseAction(a.actionId), a.actionId);
  assert.equal(newPosts(v, emptyMemory(), c.now()).length, 1);
});
