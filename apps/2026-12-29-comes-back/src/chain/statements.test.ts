import assert from "node:assert/strict";
import { test } from "node:test";
import fc from "fast-check";
import { proofOf } from "../domain/link.ts";
import { signals, yesSignal, type Signal } from "./deposits.ts";
import { LiveChannel, MAX_PAYLOAD, parseEnvelope, topicOf, type StatementClient } from "./statements.ts";

/** A yes from an address that ends in `n`. */
const yes = (n: string): Signal => { const address = `0x${n.padStart(40, "0")}`; return yesSignal({ name: "Sam", address, proof: proofOf(`0x${"5e".repeat(32)}`, address) }); };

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
  const stop = ben.subscribe("jar", (s, from) => heard.push(`${from.who} ${s.yes === yes("5").yes}`));
  ben.subscribe("other", () => heard.push("wrong room"));
  await settle();
  assert.equal(await ana.publish("jar", yes("5")), true);
  for (const s of [...net.subs]) if (s.topic === topicOf("jar")) for (const k of net.kept.values()) s.on({ data: k.data });
  assert.deepEqual(heard, ["0xa true"]);
  stop();
  await ana.publish("jar", yes("6"));
  assert.equal(heard.length, 1);
});

test("with no store it stays quiet, and a bad signal is never sent", async () => {
  const net = new Net();
  net.up = false;
  const ana = new LiveChannel(signals, () => null, net.client);
  assert.equal(await ana.publish("jar", yes("5")), false);
  assert.equal(ana.live(), false);
  const ben = new LiveChannel(signals, () => null, new Net().client);
  assert.equal(await ben.publish("jar", { kind: "yes", yes: "#yes=junk" }), false);
});

test("subscriptions come back after the connection drops", async () => {
  const net = new Net();
  const ben = new LiveChannel(signals, () => "0xb", net.client);
  const heard: string[] = [];
  ben.subscribe("jar", (s) => heard.push(s.yes));
  await settle();
  net.up = false;
  assert.equal(ben.live(), false);
  net.up = true;
  net.subs.clear();
  net.client = net.client.bind(net);
  (ben as unknown as { client: unknown }).client = null; // the SDK's client reports itself gone
  await ben.publish("jar", yes("7"));
  await settle();
  assert.deepEqual(heard, [yes("7").yes]);
  assert.equal(net.opened, 2);
});

test("property: nothing anyone sends can throw or get through malformed", () => {
  fc.assert(fc.property(fc.anything(), (x) => { parseEnvelope(x, signals); parseEnvelope({ v: 1, who: "0xa", at: 1, s: x }, signals); }));
  assert.equal(parseEnvelope("x".repeat(MAX_PAYLOAD + 1), signals), null);
  assert.equal(parseEnvelope({ v: 1, who: "0xa", at: 1.5, s: yes("1") }, signals), null);
});
