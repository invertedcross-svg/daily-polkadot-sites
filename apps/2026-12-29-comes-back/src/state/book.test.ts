import assert from "node:assert/strict";
import { test } from "node:test";
import { localStore } from "../chain/host.ts";
import type { Hex } from "../chain/ports.ts";
import { NOBODY } from "../domain/deposit.ts";
import { keyFor, lendHash, proofOf, termsOf, type Offer } from "../domain/link.ts";
import { addAsker, addJudge, emptyBook, forget, hearYes, keep, keyOf, known, nameOf, openBook, toBook } from "./book.ts";

const DAN = `0x${"da".repeat(20)}`;
const SAM = `0x${"5a".repeat(20)}`;
const SECRET = `0x${"5e".repeat(32)}` as Hex;
const offer: Offer = { thing: "the trailer", from: "Dan", to: "Priya", judge: "Sam", amount: 150n, backAt: 2000, lender: DAN, decider: SAM, photo: null, salt: "a" };
const terms = termsOf(offer);
const key = keyFor(SECRET, terms);

test("a link is kept once, read back, and forgotten", () => {
  const b = keep(emptyBook(), lendHash(offer, key), 7);
  assert.equal(keep(b, lendHash(offer, key), 9), b);
  assert.deepEqual([known(b, terms)?.offer, known(b, terms)?.key, known(b, terms)?.at], [offer, key, 7]);
  assert.equal(known(forget(b, terms), terms), null);
  assert.equal(keep(b, "#lend=junk", 1), b);
});

test("a yes counts only from someone who has the secret", () => {
  const b = addJudge(emptyBook(), "Sam", SECRET);
  assert.equal(hearYes(b, { name: "Sam", address: SAM, proof: `0x${"00".repeat(32)}` }), b);
  const yes = hearYes(b, { name: "Sam", address: SAM, proof: proofOf(SECRET, SAM) });
  assert.equal(yes.judges[0]!.address, SAM);
  assert.deepEqual([nameOf(yes, SAM), nameOf(yes, DAN), nameOf(yes, NOBODY)], ["Sam", null, null]);
});

test("the person who settles works out the same key as the link carries", () => {
  const b = addAsker(emptyBook(), { from: "Dan", name: "Sam", lender: DAN, secret: SECRET });
  assert.equal(keyOf(b, { terms, lender: DAN }), key);
  assert.equal(keyOf(emptyBook(), { terms, lender: DAN }), null);
  assert.equal(nameOf(b, DAN), "Dan");
});

test("changes line up, and a damaged book opens empty", async () => {
  const book = openBook(localStore(null));
  await Promise.all([book.change((b) => ({ ...b, me: "Dan" })), book.change((b) => keep(b, lendHash(offer, key), 1))]);
  const b = await book.read();
  assert.deepEqual([b.me, Object.keys(b.links)], ["Dan", [terms]]);
  for (const x of [null, 3, { links: { a: 1 }, judges: [{}], askers: { a: {} } }]) assert.deepEqual(toBook(x), emptyBook());
});
