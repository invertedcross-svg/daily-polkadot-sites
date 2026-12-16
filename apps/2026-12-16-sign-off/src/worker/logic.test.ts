// The product chat, end to end against the demo contract: what the room says as the job moves,
// and what its buttons do.

import { test } from "node:test";
import assert from "node:assert/strict";
import { invite } from "../domain/crypto.ts";
import { DAY } from "../domain/job.ts";
import { loadView } from "../state/load.ts";
import { Bot, type ChatLike, type Payload } from "./bot.ts";
import { actionsFor, answer, newPosts, parseAction, emptyMemory, optionsText, pick } from "./logic.ts";
import { ANA, LINK, MARCO, MemKV, CASH, world } from "../test/fixtures.ts";
import type { KeyRing } from "../state/keys.ts";
import type { FakeChain } from "../chain/fake.ts";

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

function bot(chain: FakeChain, keys: KeyRing, chat = new FakeChat(), nick = "Marco Ferreira") {
  const reminders: { text: string; at: number }[] = [];
  const opened: number[] = [];
  const b = new Bot({
    chat, backend: chain, store: new MemKV(), keys, icon: "icon.png", tz: "Europe/Malta",
    nick: () => nick, openPage: async (id) => { opened.push(id); }, remind: async (text, at) => { reminders.push({ text, at }); },
  });
  return { b, chat, reminders, opened };
}

const press = (b: Bot, roomId: string, actionId: string) => b.onAction({ roomId, payload: { tag: "ActionTriggered", value: { messageId: "m", actionId } } });

test("action ids carry the job and its history length, and junk is refused", () => {
  assert.deepEqual(parseAction("signOff:3:4"), { kind: "act", act: "signOff", jobId: 3, stamp: 4, confirmed: false });
  assert.deepEqual(parseAction("ok:item:3:2:5"), { kind: "flag", jobId: 3, item: 2, stamp: 5, confirmed: true });
  assert.deepEqual(parseAction("page:9"), { kind: "page", jobId: 9 });
  for (const bad of ["", "pay:1:1", "signOff:x:1", "item:1:9:1", "ok:signOff:1", "page:"]) assert.equal(parseAction(bad), null, bad);
});

test("the client locks from the room, with a confirm card first", async () => {
  const { chain, id, marco } = await world();
  chain.as(MARCO);
  const { b, chat } = bot(chain, marco);
  await b.tick();
  assert.equal(chat.rooms[0], `sign-off/job/${id}`);
  assert.match(chat.sent[0].text, /This room follows "Logo for Harbour Street Roasters" between Ana and Marco/);
  const room = chat.sent[0].roomId;
  const lockBtn = chat.last().actions.find((a) => a.startsWith("lock:"))!;
  assert.ok(lockBtn);
  await press(b, room, lockBtn);
  assert.match(chat.last().text, /Lock \$600\?/i);
  assert.equal((await chain.getJob(id))!.phase, "open"); // nothing yet
  await press(b, room, chat.last().actions[0]);
  assert.equal((await chain.getJob(id))!.phase, "locked");
  assert.match(chat.last().text, /Done: \$600 is locked/);
  // The step it just announced isn't posted twice.
  const before = chat.sent.length;
  await b.tick();
  assert.equal(chat.sent.length, before);
});

test("an old button can't act on a newer state", async () => {
  const { chain, id, marco, deliver } = await world();
  chain.as(MARCO);
  const { b, chat } = bot(chain, marco);
  chain.run(MARCO, { fn: "lock", id, invite: invite(LINK), note: "0x", value: CASH(600) });
  chain.advance(DAY);
  chain.run(ANA, deliver);
  await b.tick();
  const room = chat.last().roomId;
  const sign = chat.last().actions.find((a) => a.startsWith("signOff:"))!;
  chain.run(MARCO, { fn: "askChanges", id }); // on the page, say
  await press(b, room, "ok:" + sign);
  assert.match(chat.last().text, /out of date/);
  assert.equal((await chain.getJob(id))!.phase, "changes");
});

test("the freelancer hears when the review runs out with no answer, and collects from the room", async () => {
  const { chain, id, ana, deliver } = await world();
  chain.run(MARCO, { fn: "lock", id, invite: invite(LINK), note: "0x", value: CASH(600) });
  chain.advance(DAY);
  chain.run(ANA, deliver);
  chain.as(ANA);
  const { b, chat, reminders } = bot(chain, ana, undefined, "Ana Vella");
  await b.tick();
  assert.ok(reminders.length >= 1, "a reminder for the end of the review");
  chain.advance(5 * DAY + 60);
  await b.tick();
  const silence = chat.sent.find((m) => /didn't answer in 5 days, so \$300 is yours to collect/.test(m.text));
  assert.ok(silence);
  const collect = silence.actions.find((a) => a.startsWith("collect:"))!;
  await press(b, silence.roomId, collect);
  await press(b, silence.roomId, chat.last().actions[0]);
  assert.equal((await chain.getJob(id))!.phase, "paid");
  assert.equal(chain.balances.get(ANA), CASH(600));
});

test("a flag goes through a picker and a confirm", async () => {
  const { chain, id, marco, deliver } = await world({ rounds: 0 });
  chain.run(MARCO, { fn: "lock", id, invite: invite(LINK), note: "0x", value: CASH(600) });
  chain.advance(DAY);
  chain.run(ANA, deliver);
  chain.as(MARCO);
  const { b, chat } = bot(chain, marco);
  await b.tick();
  const room = chat.last().roomId;
  await press(b, room, chat.last().actions.find((a) => a.startsWith("flag:"))!);
  assert.match(chat.last().text, /Which line of the checklist is missing/);
  await press(b, room, chat.last().actions[1]);
  assert.match(chat.last().text, /Say "Final logo in SVG and PNG" is missing\?/);
  await press(b, room, chat.last().actions[0]);
  const j = (await chain.getJob(id))!;
  assert.equal(j.phase, "flagged");
  assert.equal(j.flaggedItem, 2);
});

test("typed questions get a short answer and the buttons that apply", async () => {
  const { chain, id, marco } = await world();
  chain.as(MARCO);
  const v = (await loadView(chain, id, marco, "Europe/Malta"))!;
  const a = answer(v, "where is the money?", chain.now());
  assert.match(a.text, /Of \$600/);
  assert.ok(a.actions.length >= 1 && a.actions.length <= 5);
  assert.match(answer(v, "help", chain.now()).text, /nobody can freeze the money/);
  assert.deepEqual(actionsFor(v).map((x) => x.actionId.split(":")[0]), ["lock", "page"]);
  // First visit: a hello and the latest step only.
  const posts = newPosts(v, emptyMemory(), chain.now());
  assert.equal(posts.length, 2);
});

test("the room's button opens the job in the app", async () => {
  const { chain, id, marco } = await world();
  chain.as(MARCO);
  const { b, chat, opened } = bot(chain, marco);
  await b.tick();
  await press(b, chat.sent[0].roomId, `page:${id}`);
  assert.deepEqual(opened, [id]);
});

test("a typed reply picks the numbered option the room offered", () => {
  const offered = [{ actionId: "a:1", title: "Lock $300" }, { actionId: "b:1", title: "Not now" }];
  assert.equal(optionsText("Your move.", offered), "Your move.\n\nReply with a number:\n1. Lock $300\n2. Not now");
  assert.equal(pick("1", offered)?.actionId, "a:1");
  assert.equal(pick(" 2. ", offered)?.actionId, "b:1");
  assert.equal(pick("lock", offered)?.actionId, "a:1");
  assert.equal(pick("not now!", offered)?.actionId, "b:1");
  assert.equal(pick("3", offered), null);
  assert.equal(pick("ok", offered), null);
  assert.equal(pick("when is it due?", offered), null);
});
