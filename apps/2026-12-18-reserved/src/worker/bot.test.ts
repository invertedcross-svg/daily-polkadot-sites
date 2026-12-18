// The booking chat end to end, on the in-memory chain: Daniel texts Cevichería Marisol the way he'd
// text on WhatsApp, books, changes the party, writes a sealed message; Marisol's room hears each
// of those and her reply reaches him. Two bots, one per phone, share one chain.

import assert from "node:assert/strict";
import { test } from "node:test";
import { FakeChain } from "../chain/fake.ts";
import type { Backend, Hex } from "../chain/types.ts";
import { emptyRules } from "../domain/booking.ts";
import { encodeWeek } from "../domain/schedule.ts";
import { keyPair, toHex } from "../domain/seal.ts";
import { Bot, type ChatLike, type Payload } from "./bot.ts";
import { pickReply } from "./logic.ts";

const NOW = Date.UTC(2026, 11, 18, 20, 0) / 1000; // Fri 18 Dec, 3:00 PM in Miami
const MARISOL = "0x" + "aa".repeat(20);
const DANIEL = "0x" + "d1".repeat(20);

class Chat implements ChatLike {
  rooms = new Map<string, string>(); // roomId -> name
  log: { room: string; payload: Payload }[] = [];
  async registerRoom(req: { roomIdSource: string; name: string }) { const id = `room:${req.roomIdSource}`; this.rooms.set(id, req.name); return { roomId: id }; }
  async sendMessage(roomId: string, payload: Payload) { this.log.push({ room: roomId, payload }); return { messageId: String(this.log.length) }; }
  texts(room: string) { return this.log.filter((m) => m.room === room).map((m) => m.payload.value.text ?? ""); }
  last(room: string) { return this.log.filter((m) => m.room === room).at(-1)!.payload; }
}

/** One phone's view of the shared chain: every call is made as that person. */
function as(chain: FakeChain, who: string): Backend {
  return new Proxy(chain, { get(t, k) { const v = Reflect.get(t, k); return typeof v === "function" ? (...a: unknown[]) => { t.as(who); return v.apply(t, a); } : v; } }) as unknown as Backend;
}

function phone(chain: FakeChain, who: string, seed: number, opened: number[] = []) {
  const chat = new Chat();
  const kv = new Map<string, unknown>();
  const keys = keyPair(new Uint8Array(32).fill(seed));
  let n = 0;
  const bot = new Bot({
    chat, icon: "", backend: async () => as(chain, who), opened: async () => opened,
    store: { get: async <T>(k: string) => (kv.get(k) as T) ?? null, set: async (k, v) => { kv.set(k, v); } },
    keys: async () => keys, random: (len) => new Uint8Array(len).fill(++n), openPage: async () => undefined,
  });
  /** Type into a room, picking an offered option the way main.ts does for a typed number. */
  const type = async (room: string, text: string) => {
    const last = chat.last(room);
    const chosen = last.tag === "Actions" ? pickReply(text, last.value.actions) : null;
    await bot.onAction(chosen
      ? { roomId: room, payload: { tag: "ActionTriggered", value: { messageId: "", actionId: chosen.actionId } } }
      : { roomId: room, payload: { tag: "MessagePosted", value: { tag: "Text", value: { text } } } });
  };
  return { chat, bot, keys, kv, type };
}

function setup() {
  const chain = new FakeChain(NOW, MARISOL);
  const marisol = phone(chain, MARISOL, 7);
  const hours: [number, number][] = [[0, 0], [1050, 1350], [1050, 1350], [1050, 1350], [1050, 1350], [1050, 1350], [1050, 1350]];
  chain.apply({
    fn: "openRestaurant", name: "Cevichería Marisol", place: "Little Havana, Miami", timeZone: "America/New_York", week: encodeWeek(hours),
    rules: { ...emptyRules(), depositFrom: 6, depositPerGuest: 10_000_000n }, tables: [2, 2, 4, 4, 6], sealKey: toHex(marisol.keys.public) as Hex,
  });
  chain.cash.set(DANIEL, 100_000_000n);
  const daniel = phone(chain, DANIEL, 9, [0]);
  return { chain, marisol, daniel };
}

const GUEST = "room:reserved/guest/0";
const OWNER = "room:reserved/owner/0";

test("a guest books by text: party, name and time asked for, the closest times offered, then confirmed", async () => {
  const { chain, marisol, daniel } = setup();
  await daniel.bot.tick();
  assert.match(daniel.chat.texts(GUEST)[0], /^This is your chat with Cevichería Marisol/);
  await daniel.type(GUEST, "hi, do you have a table tonight at 8?");
  assert.equal(daniel.chat.texts(GUEST).at(-1), "How many people?");
  await daniel.type(GUEST, "4");
  assert.equal(daniel.chat.texts(GUEST).at(-1), "What name should the table be under?");
  await daniel.type(GUEST, "Daniel Ruiz");
  const offer = daniel.chat.last(GUEST);
  assert.equal(offer.tag, "Actions");
  assert.match(offer.value.text ?? "", /^8:00 PM tonight is free for 4\./);
  await daniel.type(GUEST, "8:00");
  const b = chain.bookings[0];
  assert.equal(b.guest, DANIEL);
  assert.equal(b.party, 4);
  assert.equal(chain.list[0].tables[b.table], 4, "the smallest table that seats four");
  assert.ok(daniel.chat.texts(GUEST).some((t) => t.startsWith("You're booked at Cevichería Marisol: tonight at 8:00 PM, table for 4.")));
  // Marisol's phone reads Daniel's sealed name with the booking.
  await marisol.bot.tick();
  assert.ok(marisol.chat.texts(OWNER).some((t) => t.startsWith("New booking #1 Daniel Ruiz: 4 people, tonight at 8:00 PM, table 3.")));
});

test("make it 6 asks first, mentions the deposit, and moves the party to a table for six", async () => {
  const { chain, marisol, daniel } = setup();
  daniel.kv.set("guest-name", "Daniel");
  await daniel.bot.tick();
  await daniel.type(GUEST, "table for 4 tonight 8pm");
  await daniel.type(GUEST, "1");
  await marisol.bot.tick();
  await daniel.type(GUEST, "actually make it 6");
  assert.match(daniel.chat.texts(GUEST).at(-1)!, /^Change your booking to tonight at 8:00 PM, table for 6\? That adds \$60 to your deposit\./);
  await daniel.type(GUEST, "yes");
  const b = chain.bookings[0];
  assert.equal(b.party, 6);
  assert.equal(chain.list[0].tables[b.table], 6);
  assert.equal(b.deposit, 60_000_000n);
  await marisol.bot.tick();
  assert.ok(marisol.chat.texts(OWNER).some((t) => t === "#1 Daniel changed to tonight at 8:00 PM, 6 people, table 5."));
});

test("messages go both ways sealed, and running late holds the table longer", async () => {
  const { chain, marisol, daniel } = setup();
  daniel.kv.set("guest-name", "Daniel");
  await daniel.bot.tick();
  await daniel.type(GUEST, "table for 2 tonight 7:30pm");
  await daniel.type(GUEST, "1");
  await marisol.bot.tick();
  await daniel.type(GUEST, "Could we sit outside?");
  const body = chain.noteMap.get(1)![0].body;
  assert.ok(!body.includes(Buffer.from("outside").toString("hex")), "the chain holds no plain text");
  await marisol.bot.tick();
  assert.ok(marisol.chat.texts(OWNER).some((t) => t.startsWith("#1 Daniel (tonight at 7:30 PM): Could we sit outside?")), marisol.chat.texts(OWNER).join("\n---\n") + "\n===\n" + daniel.chat.texts(GUEST).join("\n---\n"));
  await marisol.type(OWNER, "reply 1 Yes, the patio table is yours");
  await daniel.bot.tick();
  assert.ok(daniel.chat.texts(GUEST).includes("Cevichería Marisol: Yes, the patio table is yours"));
  chain.advance(3 * 3600 + 1800); // 6:30 PM
  await daniel.type(GUEST, "running 20 min late sorry");
  assert.equal(chain.bookings[0].late, 20);
  assert.match(daniel.chat.texts(GUEST).at(-1)!, /holds? your table until 8:05 PM|hold your table until 8:05 PM/);
  await marisol.bot.tick();
  assert.ok(marisol.chat.texts(OWNER).some((t) => t === "#1 Daniel is running 20 minutes late for 7:30 PM. Table 1 is held until 8:05 PM."));
});

test("Spanish in, Spanish out; cancel asks first", async () => {
  const { chain, daniel } = setup();
  daniel.kv.set("guest-name", "Sofía");
  await daniel.bot.tick();
  await daniel.type(GUEST, "hola, mesa para 2 mañana a las 9");
  assert.match(daniel.chat.last(GUEST).value.text ?? "", /^21:00 mañana hay mesa para 2\./);
  await daniel.type(GUEST, "1");
  assert.ok(daniel.chat.texts(GUEST).some((t) => t.startsWith("Tienes reserva en Cevichería Marisol: mañana a las 20:00") || t.startsWith("Tienes reserva en Cevichería Marisol: mañana a las 21:00")));
  await daniel.type(GUEST, "lo siento, tenemos que cancelar");
  assert.match(daniel.chat.texts(GUEST).at(-1)!, /^¿Cancelar tu reserva de mañana a las/);
  await daniel.type(GUEST, "sí");
  assert.equal(chain.bookings[0].state, "cancelled");
});

test("the owner marks arrivals and no-shows from the room, not before their time", async () => {
  const { chain, marisol, daniel } = setup();
  daniel.kv.set("guest-name", "Kevin");
  await daniel.bot.tick();
  await daniel.type(GUEST, "table for 2 tonight 6pm");
  await daniel.type(GUEST, "1");
  await marisol.bot.tick();
  await marisol.type(OWNER, "no-show 1");
  assert.match(marisol.chat.texts(OWNER).at(-1)!, /^Too early: you can mark #1 as a no-show from 6:15 PM\./);
  chain.advance(3 * 3600 + 20 * 60);
  await marisol.bot.tick();
  assert.equal(marisol.chat.last(OWNER).tag, "Actions");
  await marisol.type(OWNER, "1");
  assert.equal(chain.bookings[0].state, "arrived");
  await daniel.bot.tick();
  assert.ok(daniel.chat.texts(GUEST).some((t) => t.startsWith("You're checked in at Cevichería Marisol.")));
});
