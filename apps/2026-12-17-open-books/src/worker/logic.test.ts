// The product chat, end to end against the demo contract: what a fund's room says as requests
// move, and what its numbered options do.

import { test } from "node:test";
import assert from "node:assert/strict";
import { educationFund, NAMES, PEOPLE, type FakeChain } from "../chain/fake.ts";
import { Bot, type ChatLike, type Payload } from "./bot.ts";
import { answer, emptyMemory, newPosts, optionsText, parseAction, pick } from "./logic.ts";

const D = 1_000_000n;

class FakeChat implements ChatLike {
  rooms: string[] = [];
  sent: { roomId: string; text: string; actions: string[] }[] = [];
  async registerRoom(r: { roomIdSource: string }) { this.rooms.push(r.roomIdSource); return { roomId: "room-" + r.roomIdSource }; }
  async sendMessage(roomId: string, p: Payload) {
    const text = p.tag === "Text" ? p.value.text : p.value.text ?? "";
    this.sent.push({ roomId, text, actions: p.tag === "Actions" ? p.value.actions.map((a) => a.actionId) : [] });
    return { messageId: String(this.sent.length) };
  }
  last() { return this.sent[this.sent.length - 1]; }
}

class MemKV { m = new Map<string, string>(); async get<T>(k: string) { const v = this.m.get(k); return v ? (JSON.parse(v) as T) : null; } async set(k: string, v: unknown) { this.m.set(k, JSON.stringify(v)); } }

function bot(chain: FakeChain) {
  const chat = new FakeChat();
  const opened: [string, number | null][] = [];
  const reminders: number[] = [];
  const b = new Bot({
    chat, store: new MemKV(), icon: "icon.png", names: NAMES,
    fund: async () => chain, funds: async () => [chain.fundAddress()],
    openPage: async (a, r) => { opened.push([a, r]); }, remind: async (_t, at) => { reminders.push(at); },
  });
  return { b, chat, opened, reminders };
}

const press = (b: Bot, roomId: string, actionId: string) => b.onAction({ roomId, payload: { tag: "ActionTriggered", value: { messageId: "m", actionId } } });
const type = (b: Bot, roomId: string, text: string) => b.onAction({ roomId, payload: { tag: "MessagePosted", value: { tag: "Text", value: { text } } } });

async function kemiAsks(c: FakeChain, amount = 400n) {
  c.act(PEOPLE.kemi);
  await c.send(await c.prepare({ fn: "ask", line: 1, amount: amount * D, purpose: "Two workshops in Lagos on running a validator", link: "" }));
}

test("option ids carry the request and its marks, and junk is refused", () => {
  assert.deepEqual(parseAction("sign:3:1"), { kind: "sign", id: 3, stamp: 1, confirmed: false });
  assert.deepEqual(parseAction("ok:refuse:0:0"), { kind: "refuse", id: 0, stamp: 0, confirmed: true });
  assert.deepEqual(parseAction("page:2"), { kind: "page", id: 2 });
  assert.deepEqual(parseAction("page"), { kind: "page", id: null });
  for (const bad of ["sign:x:1", "pay:1:1", "sign:1", "ok:sign:1:1:1", "page:-1", ""]) assert.equal(parseAction(bad), null, bad);
});

test("typed numbers and words pick the options that were offered", () => {
  const opts = [{ actionId: "a", title: "Sign and pay $400" }, { actionId: "b", title: "Say no" }];
  assert.equal(pick("1", opts)?.actionId, "a");
  assert.equal(pick(" 2. ", opts)?.actionId, "b");
  assert.equal(pick("say no", opts)?.actionId, "b");
  assert.equal(pick("3", opts), null);
  assert.equal(pick("no", opts), null);
  assert.match(optionsText("Hi", opts), /Reply with a number:\n1\. Sign and pay \$400\n2\. Say no/);
});

test("a curator's room hears about a new request once, with what's left on the line", async () => {
  const c = educationFund();
  await kemiAsks(c);
  c.act(PEOPLE.ana);
  const { b, chat } = bot(c);
  await b.start();
  await b.tick();
  assert.equal(chat.rooms.length, 1);
  assert.match(chat.rooms[0], /^open-books\/fund\/0x/);
  const post = chat.last();
  assert.match(post.text, /Kemi asks for \$400 from Workshops \(\$5,600 of \$6,000 left after this\)/);
  assert.match(post.text, /2 of 3 curators have to sign/);
  assert.deepEqual(post.actions, ["sign:0:0", "refuse:0:0", "page:0"]);
  const before = chat.sent.length;
  await b.tick();
  assert.equal(chat.sent.length, before, "nothing new, nothing said");
});

test("the first signature signs; the last one asks first, then pays", async () => {
  const c = educationFund();
  await kemiAsks(c);
  c.act(PEOPLE.ana);
  const { b, chat } = bot(c);
  await b.start();
  await b.tick();
  const room = chat.last().roomId;
  await press(b, room, "sign:0:0");
  assert.match(chat.last().text, /Signed\. 1 of 2 signatures, 1 more to pay/);
  c.act(PEOPLE.tomasz);
  await press(b, room, "sign:0:0");
  assert.match(chat.last().text, /out of date/, "an old option can't act on a newer state");
  await press(b, room, "sign:0:1");
  assert.match(chat.last().text, /last one needed, so it pays \$400 in CASH from the fund to Kemi now/);
  assert.equal((await c.load()).requests[0].state, "open", "nothing paid before the confirm");
  await press(b, room, "ok:sign:0:1");
  assert.match(chat.last().text, /Paid \$400 to Kemi\. Workshops has \$5,600 of \$6,000 left/);
  assert.equal(c.cash.get(PEOPLE.kemi), 400n * D);
  const n = chat.sent.length;
  await b.tick();
  assert.equal(chat.sent.length, n, "the payout isn't announced twice");
});

test("the person who asked hears when it's paid, and gets no sign options", async () => {
  const c = educationFund();
  await kemiAsks(c);
  const { b, chat } = bot(c);
  await b.start();
  await b.tick();
  assert.match(chat.last().text, /You ask for \$400/);
  assert.deepEqual(chat.last().actions, []);
  c.act(PEOPLE.ana); await c.send(await c.prepare({ fn: "sign", id: 0 }));
  c.act(PEOPLE.joy); await c.send(await c.prepare({ fn: "sign", id: 0 }));
  c.act(PEOPLE.kemi);
  await b.tick();
  assert.match(chat.last().text, /^Paid: \$400 to you from Workshops/);
});

test("someone outside the fund gets no room", async () => {
  const c = educationFund();
  await kemiAsks(c);
  c.act(PEOPLE.rafael);
  const { b, chat } = bot(c);
  await b.tick();
  assert.equal(chat.rooms.length, 0);
});

test("a refusal is confirmed first, and an unverified asker needs every curator", async () => {
  const c = educationFund();
  c.act(PEOPLE.rafael); // not verified by the Polkadot app
  await c.send(await c.prepare({ fn: "ask", line: 2, amount: 900n * D, purpose: "Portuguese translation of the staking guide", link: "" }));
  c.act(PEOPLE.ana);
  const { b, chat } = bot(c);
  await b.tick();
  assert.match(chat.last().text, /hasn't verified the person asking, so all 3 curators have to sign/);
  const room = chat.last().roomId;
  await press(b, room, "refuse:0:0");
  assert.match(chat.last().text, /Say no to/);
  await press(b, room, "ok:refuse:0:0");
  assert.match(chat.last().text, /turned down/);
  assert.equal((await c.load()).requests[0].state, "refused", "with all three needed, one no closes it");
});

test("a typed message gets the fund's state and the oldest request waiting", async () => {
  const c = educationFund();
  await kemiAsks(c);
  c.act(PEOPLE.ana);
  const { b, chat } = bot(c);
  await b.tick();
  await type(b, chat.last().roomId, "what's waiting?");
  assert.match(chat.last().text, /One request needs your signature/);
  assert.deepEqual(chat.last().actions, ["sign:0:0", "refuse:0:0", "page:0"]);
  const f = await c.load();
  const quiet = answer(f, PEOPLE.rafael, c.now());
  assert.match(quiet.text, /none needs your signature/);
});

test("a curator is reminded three days before a request runs out unsigned", async () => {
  const c = educationFund();
  await kemiAsks(c);
  c.act(PEOPLE.joy);
  const { b, reminders } = bot(c);
  await b.tick();
  await b.tick();
  assert.equal(reminders.length, 1);
  assert.equal(reminders[0], c.now() + 27 * 86_400);
});

test("newPosts on a fresh memory says nothing to a curator when nothing is open", async () => {
  const c = educationFund();
  assert.deepEqual(newPosts(await c.load(), emptyMemory(), PEOPLE.ana, c.now()), []);
});
