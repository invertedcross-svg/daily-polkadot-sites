import assert from "node:assert/strict";
import { test } from "node:test";
import fc from "fast-check";
import { signals as own } from "./dutch.ts";
import { LiveChannel, MAX_PAYLOAD, parseEnvelope, topicOf, type SignalCodec, type StatementClient } from "./statements.ts";

/** A signal with something in it, so the tests can tell two apart. */
type Signal = { kind: "typing"; amount: string };
const signals: SignalCodec<Signal> = { kind: (s) => s.kind, parse: (x) => { const s = x as Partial<Signal> | null; return typeof s === "object" && s?.kind === "typing" && typeof s.amount === "string" && /^\d+$/.test(s.amount) ? { kind: "typing", amount: s.amount } : null; } };

const typing = (amount: string): Signal => ({ kind: "typing", amount });

/** One store shared by several phones. Like the real one, it keeps the newest statement per channel. */
class Net {
  kept = new Map<string, { topic: string; data: unknown }>();
  subs = new Set<{ topic: string; on: (s: { data: unknown }) => void }>();
  up = true;
  opened = 0;
  client = async (): Promise<StatementClient | null> => {
    if (!this.up) return null;
    this.opened++;
    return {
      isConnected: () => this.up,
      publish: async (data, o) => { this.kept.set(o.channel, { topic: o.topic2, data }); for (const s of this.subs) if (s.topic === o.topic2) s.on({ data }); return { ok: true }; },
      subscribe: (on, o) => {
        const s = { topic: o.topic2, on };
        this.subs.add(s);
        for (const k of this.kept.values()) if (k.topic === s.topic) on({ data: k.data });
        return { unsubscribe: () => { this.subs.delete(s); } };
      },
      destroy: () => undefined,
    };
  };
}
const settle = () => new Promise((r) => setTimeout(r, 5));

test("a signal reaches the other phones in the room, once, with who sent it", async () => {
  const net = new Net();
  const ana = new LiveChannel(signals, () => "0xa", net.client);
  const ben = new LiveChannel(signals, () => "0xb", net.client);
  const heard: string[] = [];
  const stop = ben.subscribe("jar", (s, from) => heard.push(`${from.who} ${s.amount}`));
  ben.subscribe("other", () => heard.push("wrong room"));
  await settle();
  assert.equal(await ana.publish("jar", typing("5")), true);
  for (const s of [...net.subs]) if (s.topic === topicOf("jar")) for (const k of net.kept.values()) s.on({ data: k.data });
  assert.deepEqual(heard, ["0xa 5"]);
  stop();
  await ana.publish("jar", typing("6"));
  assert.equal(heard.length, 1);
});

test("with no store it stays quiet, and a bad signal is never sent", async () => {
  const net = new Net();
  net.up = false;
  const ana = new LiveChannel(signals, () => null, net.client);
  assert.equal(await ana.publish("jar", typing("5")), false);
  assert.equal(ana.live(), false);
  const ben = new LiveChannel(signals, () => null, new Net().client);
  assert.equal(await ben.publish("jar", typing("not a number")), false);
});

test("subscriptions come back after the connection drops", async () => {
  const net = new Net();
  const ben = new LiveChannel(signals, () => "0xb", net.client);
  const heard: string[] = [];
  ben.subscribe("jar", (s) => heard.push(s.amount));
  await settle();
  net.up = false;
  assert.equal(ben.live(), false);
  net.up = true;
  net.subs.clear();
  net.client = net.client.bind(net);
  (ben as unknown as { client: unknown }).client = null; // the SDK's client reports itself gone
  await ben.publish("jar", typing("7"));
  await settle();
  assert.deepEqual(heard, ["7"]);
  assert.equal(net.opened, 2);
});

test("property: nothing anyone sends can throw or get through malformed", () => {
  fc.assert(fc.property(fc.anything(), (x) => { parseEnvelope(x, signals); parseEnvelope({ v: 1, who: "0xa", at: 1, s: x }, signals); }));
  assert.deepEqual(own.parse({ kind: "moved", more: "words" }), { kind: "moved" });
  assert.equal(own.parse({ kind: "paid" }), null);
  assert.equal(parseEnvelope("x".repeat(MAX_PAYLOAD + 1), signals), null);
  assert.equal(parseEnvelope({ v: 1, who: "0xa", at: 1.5, s: typing("1") }, signals), null);
});
