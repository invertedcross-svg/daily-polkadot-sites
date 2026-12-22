import assert from "node:assert/strict";
import { test } from "node:test";
import { hexToBytes } from "viem";
import { cardTree, decodeCard, drawCards, encodeCard, type Node } from "./card.ts";

const CARD = { room: "r1", text: "Take it out? \u00e9", options: [{ id: "yes", title: "Yes" }, { id: "no", title: "No" }] };
const buttons = (n: Node) => (n.tag === "Column" ? n.value.children.flatMap((c) => (c.tag === "Button" ? [c.value.props] : [])) : []);

test("a card survives its payload, and junk is refused", () => {
  assert.deepEqual(decodeCard(hexToBytes(encodeCard(CARD))), CARD);
  assert.equal(decodeCard(new Uint8Array([1, 2])), null);
  assert.equal(decodeCard(new TextEncoder().encode('{"room":"r"}')), null);
});

test("the tree has one button per option, and switches off once one is pressed", () => {
  assert.deepEqual(buttons(cardTree(CARD, null)).map((b) => [b.text, b.enabled, b.loading]), [["Yes", true, false], ["No", true, false]]);
  assert.deepEqual(buttons(cardTree(CARD, { id: "yes", done: false })).map((b) => [b.enabled, b.loading]), [[false, true], [false, false]]);
});

test("a press reaches the bot once, and the card redraws until it is answered", async () => {
  const presses: string[] = [];
  let press: (id: string, payload: undefined) => void = () => undefined;
  const drawn: Node[] = [];
  const errors: unknown[] = [];
  const draw = drawCards(async (room, id) => { presses.push(`${room} ${id}`); });
  const request = (payload: Uint8Array) => ({ messageId: "m1", messageType: "options", payload, subscribeActions: (f: typeof press) => { press = f; return () => undefined; } });
  draw(request(hexToBytes(encodeCard(CARD)))).subscribe({ next: (n) => drawn.push(n) });
  press("unknown", undefined);
  press("yes", undefined);
  press("yes", undefined);
  press("no", undefined);
  await new Promise((r) => setTimeout(r, 5));
  assert.deepEqual(presses, ["r1 yes"]);
  assert.deepEqual(drawn.map((n) => buttons(n).map((b) => b.loading)), [[false, false], [true, false], [false, false]]);
  draw(request(new Uint8Array())).subscribe({ error: (e) => errors.push(e) });
  assert.equal(errors.length, 1);
});
