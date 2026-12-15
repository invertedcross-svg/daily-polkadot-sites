import { test } from "node:test";
import assert from "node:assert/strict";
import fc from "fast-check";
import * as c from "./codec.ts";
import * as money from "./money.ts";

const meta: c.Meta = {
  title: "Flat on Calle Mercaderes", currency: "EUR", rent: 240000, period: "month",
  rooms: [{ name: "Garden room", tags: ["big", "light"], size: 16 }, { name: "Box room", tags: ["small"] }, { name: "Attic", tags: ["quiet"] }],
};
const alice = "0x1111111111111111111111111111111111111111";
const bob = "0x2222222222222222222222222222222222222222";

test("invite links round-trip and reject junk", () => {
  const key = c.newKey();
  const h = c.inviteHash({ id: 42, key });
  const back = c.parseInvite(h);
  assert.equal(back?.id, 42);
  assert.deepEqual(back?.key, key);
  assert.equal(c.parseInvite("#d=42"), null);
  assert.equal(c.parseInvite("#d=0&k=" + c.b64url(key)), null);
  assert.equal(c.parseInvite("#d=1&k=short"), null);
  assert.equal(c.parseInvite("#d=1&k=" + "!".repeat(22)), null);
});

test("the same link always gives the same keys, and different links different keys", async () => {
  const key = c.newKey();
  const a = await c.deriveKeys(key);
  const b = await c.deriveKeys(key.slice());
  const other = await c.deriveKeys(c.newKey());
  assert.equal(a.gatePrivateKey, b.gatePrivateKey);
  assert.notEqual(a.gatePrivateKey, other.gatePrivateKey);
  assert.match(a.gatePrivateKey, /^0x[0-9a-f]{64}$/);
});

test("meta, names and bids round-trip and fail closed with the wrong key or context", async () => {
  const keys = await c.deriveKeys(c.newKey());
  const wrong = await c.deriveKeys(c.newKey());
  const m = await c.packMeta(keys, meta);
  assert.deepEqual(await c.openMeta(keys, m), meta);
  assert.equal(await c.openMeta(wrong, m), null);
  assert.ok(m.length < 1200, `meta is ${m.length} bytes`);

  const n = await c.packName(keys, alice, "  Alice  ");
  assert.equal(await c.openName(keys, alice, n), "Alice");
  assert.equal(await c.openName(keys, bob, n), null, "a name copied to another address doesn't open");

  const bid = { values: [100000, 60000, 80000], cap: 90000 };
  const ct = await c.packBid(keys, 7, 0, alice, bid);
  assert.ok(ct.length <= 400);
  assert.deepEqual(await c.openBid(keys, 7, 0, alice, ct), bid);
  assert.equal(await c.openBid(keys, 7, 0, bob, ct), null, "a bid copied to another member doesn't open");
  assert.equal(await c.openBid(keys, 7, 1, alice, ct), null, "a bid from an earlier round doesn't open");
  assert.equal(await c.openBid(keys, 8, 0, alice, ct), null);
  const again = await c.packBid(keys, 7, 0, alice, bid);
  assert.notDeepEqual(again, ct, "sealing twice gives different bytes, so seals can't be guessed");
});

test("presence pings are small and checked", async () => {
  const keys = await c.deriveKeys(c.newKey());
  const p = await c.packPresence(keys, 3, { who: alice, state: "bidding", at: 1700000000 });
  assert.ok(p.length < 512);
  assert.deepEqual(await c.openPresence(keys, 3, p), { who: alice, state: "bidding", at: 1700000000 });
  assert.equal(await c.openPresence(keys, 4, p), null);
});

test("bad meta is described in words", () => {
  assert.deepEqual(c.checkMeta(meta), []);
  assert.ok(c.checkMeta({ ...meta, title: " " }).length);
  assert.ok(c.checkMeta({ ...meta, rooms: meta.rooms.slice(0, 1) }).length);
  assert.ok(c.checkMeta({ ...meta, rooms: [meta.rooms[0]!, meta.rooms[0]!] }).some((e) => e.includes("same name")));
});

test("property: any bid packs to bytes and back", () => {
  fc.assert(fc.property(fc.array(fc.integer({ min: 0, max: 10_000_000 }), { minLength: 2, maxLength: 8 }), fc.option(fc.integer({ min: 1, max: 10_000_000 }), { nil: null }), (values, cap) => {
    assert.deepEqual(c.bidFromBytes(c.bidBytes({ values, cap })), { values, cap });
  }));
});

test("money formats and parses what people type", () => {
  assert.equal(money.fmt(61250, "EUR", { locale: "en-GB" }), "€612.50");
  assert.equal(money.fmt(61200, "EUR", { locale: "en-GB", whole: true }), "€612");
  assert.equal(money.fmt(-500, "GBP", { locale: "en-GB" }), "−£5.00");
  assert.equal(money.fmt(500, "GBP", { locale: "en-GB", sign: true }), "+£5.00");
  assert.equal(money.parse("612.5", "EUR"), 61250);
  assert.equal(money.parse("612,50", "EUR"), 61250);
  assert.equal(money.parse("€1,200", "EUR"), 120000);
  assert.equal(money.parse("1.200,75", "EUR"), 120075);
  assert.equal(money.parse("1 200", "EUR"), 120000);
  assert.equal(money.parse("12000", "JPY"), 12000);
  assert.equal(money.parse("12.5", "JPY"), null);
  assert.equal(money.parse("", "EUR"), null);
  assert.equal(money.plain(61250, "EUR"), "612.50");
  assert.equal(money.plain(5, "EUR"), "0.05");
});
