import { test } from "node:test";
import assert from "node:assert/strict";
import fc from "fast-check";
import {
  MAX_ANSWER, MAX_SHEET, SEAL_OVERHEAD, checkCommitment, commitSalt, commitment, decodeSheet, encodeSheet, fitsSheet,
  fromHex, keyPair, openAsHost, openAsTeam, sealSheet, sealedSize, teamKeyOf, toHex,
} from "./seal.ts";

const seed = (n: number) => new Uint8Array(32).fill(n);
const NONCE = new Uint8Array(24).fill(7);
const dev = keyPair(seed(1)); // the host
const quizerables = keyPair(seed(2));
const mitochondria = keyPair(seed(3));
const QUIZ = 12;
const ROUND = 1;
const SHEET = ["Ulaanbaatar", "1066", "", "Amphicar", "Ulan Bator? or Beijing", "Café Brûlé", "東京", "🍺"];
const TEAM = "0x00000000000000000000000000000000000000a1";

test("Les Quizerables' round 1: Dev opens it, so do they, and nobody else can", () => {
  const sealed = sealSheet({ quiz: QUIZ, round: ROUND, answers: SHEET }, quizerables.secret, dev.public, NONCE);
  assert.equal(sealed[0], 1);
  assert.equal(sealed.length, sealedSize(SHEET));
  assert.deepEqual(teamKeyOf(sealed), quizerables.public);
  assert.deepEqual(openAsHost(sealed, QUIZ, ROUND, dev.secret), SHEET);
  assert.deepEqual(openAsTeam(sealed, QUIZ, ROUND, quizerables.secret, dev.public), SHEET);
  // The next table, a different host, another round or quiz: nothing.
  assert.equal(openAsTeam(sealed, QUIZ, ROUND, mitochondria.secret, dev.public), null);
  assert.equal(openAsHost(sealed, QUIZ, ROUND, mitochondria.secret), null);
  assert.equal(openAsTeam(sealed, QUIZ, ROUND, quizerables.secret, mitochondria.public), null);
  assert.equal(openAsHost(sealed, QUIZ, ROUND + 1, dev.secret), null);
  assert.equal(openAsHost(sealed, QUIZ + 1, ROUND, dev.secret), null);
  assert.equal(openAsTeam(sealed, QUIZ, ROUND + 1, quizerables.secret, dev.public), null);
});

test("every changed byte is refused rather than misread", () => {
  const sealed = sealSheet({ quiz: QUIZ, round: ROUND, answers: ["Paris", "Rome"] }, quizerables.secret, dev.public, NONCE);
  for (let i = 0; i < sealed.length; i++) {
    const bad = sealed.slice();
    bad[i] ^= 0x01;
    assert.equal(openAsHost(bad, QUIZ, ROUND, dev.secret), null, `byte ${i}`);
    assert.equal(openAsTeam(bad, QUIZ, ROUND, quizerables.secret, dev.public), null, `byte ${i}`);
  }
  assert.equal(openAsHost(sealed.subarray(0, sealed.length - 1), QUIZ, ROUND, dev.secret), null);
});

test("junk is null, never an exception", () => {
  for (const junk of [new Uint8Array(), new Uint8Array([1]), new Uint8Array(72).fill(1), new Uint8Array(200), fromHex("0xdeadbeef")]) {
    assert.equal(openAsHost(junk, QUIZ, ROUND, dev.secret), null);
    assert.equal(openAsTeam(junk, QUIZ, ROUND, quizerables.secret, dev.public), null);
    assert.equal(teamKeyOf(junk), null);
  }
  assert.throws(() => keyPair(new Uint8Array(31)));
  assert.throws(() => sealSheet({ quiz: 1, round: 1, answers: [] }, quizerables.secret, dev.public, new Uint8Array(12)));
});

test("an empty sheet and a sheet of blanks seal and open", () => {
  for (const answers of [[], [""], ["", "", ""]]) {
    const sealed = sealSheet({ quiz: QUIZ, round: 3, answers }, mitochondria.secret, dev.public, NONCE);
    assert.deepEqual(openAsHost(sealed, QUIZ, 3, dev.secret), answers);
  }
});

test("the sheet's plain bytes", () => {
  assert.deepEqual(encodeSheet([]), new Uint8Array());
  assert.deepEqual(encodeSheet(["ab", ""]), Uint8Array.from([2, 0x61, 0x62, 0]));
  assert.deepEqual(decodeSheet(Uint8Array.from([2, 0x61, 0x62, 0])), ["ab", ""]);
  const long = "x".repeat(200);
  assert.deepEqual(Array.from(encodeSheet([long]).subarray(0, 2)), [0xc8, 0x01]);
  assert.deepEqual(decodeSheet(encodeSheet([long, "y"])), [long, "y"]);
  assert.equal(decodeSheet(Uint8Array.from([3, 0x61])), null); // runs past the end
  assert.equal(decodeSheet(Uint8Array.from([0x80])), null); // unfinished length
  assert.equal(decodeSheet(Uint8Array.from([0x80, 0x00])), null); // a longer length than needed
  assert.equal(decodeSheet(Uint8Array.from([1, 0xff])), null); // not UTF-8
  assert.equal(decodeSheet(Uint8Array.from([0xff, 0xff, 0xff, 0xff, 0x7f])), null);
});

test("sixteen answers of 48 letters fit the contract's 1024 bytes; more don't", () => {
  assert.equal(MAX_ANSWER, 48);
  assert.equal(MAX_SHEET, 1024);
  const full = Array.from({ length: 16 }, () => "W".repeat(48));
  assert.equal(sealedSize(full), SEAL_OVERHEAD + 16 * 49);
  assert.ok(sealedSize(full) <= MAX_SHEET);
  assert.ok(fitsSheet(full));
  assert.ok(fitsSheet([]));
  assert.ok(!fitsSheet([...full, "x"])); // 17 answers
  assert.ok(!fitsSheet(["W".repeat(49)])); // 49 characters
  assert.ok(fitsSheet(["😀".repeat(48)])); // 48 characters, even at 4 bytes each, alone
  assert.ok(!fitsSheet(Array.from({ length: 16 }, () => "é".repeat(48)))); // 1552 bytes of answers
});

test("any 16 plain answers of up to 48 characters fit", () => {
  fc.assert(fc.property(fc.array(fc.string({ unit: "grapheme-ascii", maxLength: MAX_ANSWER }), { minLength: 0, maxLength: 16 }), (answers) => {
    assert.ok(fitsSheet(answers));
    assert.ok(sealedSize(answers) <= MAX_SHEET);
  }), { numRuns: 200 });
});

test("the commitment: fixed, changes with every part, and checks", () => {
  const salt = commitSalt(quizerables.secret, QUIZ, ROUND);
  assert.equal(salt.length, 32);
  assert.deepEqual(commitSalt(quizerables.secret, QUIZ, ROUND), salt);
  assert.notDeepEqual(commitSalt(quizerables.secret, QUIZ, ROUND + 1), salt);
  assert.notDeepEqual(commitSalt(mitochondria.secret, QUIZ, ROUND), salt);

  const c = commitment(QUIZ, ROUND, TEAM, SHEET, salt);
  assert.match(c, /^0x[0-9a-f]{64}$/);
  assert.equal(commitment(QUIZ, ROUND, TEAM.toUpperCase().replace("0X", "0x"), SHEET, salt), c); // any case of the address
  assert.ok(checkCommitment(QUIZ, ROUND, TEAM, SHEET, salt, c));
  assert.ok(checkCommitment(QUIZ, ROUND, TEAM, SHEET, salt, c.toUpperCase().replace("0X", "0x")));
  const others = [
    commitment(QUIZ + 1, ROUND, TEAM, SHEET, salt),
    commitment(QUIZ, ROUND + 1, TEAM, SHEET, salt),
    commitment(QUIZ, ROUND, "0x00000000000000000000000000000000000000a2", SHEET, salt),
    commitment(QUIZ, ROUND, TEAM, [...SHEET.slice(0, -1), "🍷"], salt),
    commitment(QUIZ, ROUND, TEAM, [...SHEET, ""], salt),
    commitment(QUIZ, ROUND, TEAM, ["ab", "c"], salt),
    commitment(QUIZ, ROUND, TEAM, ["a", "bc"], salt),
    commitment(QUIZ, ROUND, TEAM, SHEET, seed(9)),
  ];
  assert.equal(new Set([c, ...others]).size, others.length + 1);
  assert.ok(!checkCommitment(QUIZ, ROUND, TEAM, ["Beijing"], salt, c));
  assert.ok(!checkCommitment(QUIZ, ROUND, "not an address", SHEET, salt, c));
  assert.ok(!checkCommitment(QUIZ, ROUND, TEAM, SHEET, new Uint8Array(3), c));
  assert.throws(() => commitment(QUIZ, ROUND, "0x1234", SHEET, salt));
  assert.throws(() => commitment(QUIZ, 256, TEAM, SHEET, salt));
});

test("hex round-trips", () => {
  const b = Uint8Array.from([0, 1, 254, 255]);
  assert.equal(toHex(b), "0x0001feff");
  assert.deepEqual(fromHex("0x0001feff"), b);
  assert.deepEqual(fromHex("0001FEFF"), b);
  assert.deepEqual(fromHex("0x123"), new Uint8Array());
  assert.deepEqual(fromHex("0xzz"), new Uint8Array());
});

// ------------------------------------------------------------------ properties

const key32 = fc.uint8Array({ minLength: 32, maxLength: 32 });
const nonce24 = fc.uint8Array({ minLength: 24, maxLength: 24 });
const answersArb = fc.array(fc.string({ unit: "binary", maxLength: MAX_ANSWER }), { minLength: 0, maxLength: 16 });
const quizArb = fc.integer({ min: 1, max: 1_000_000 });
const roundArb = fc.integer({ min: 1, max: 10 });

test("the host and the team both open what the team sealed, for any keys and answers", () => {
  fc.assert(fc.property(key32, key32, answersArb, quizArb, roundArb, nonce24, (h, t, answers, quiz, round, nonce) => {
    const host = keyPair(h);
    const team = keyPair(t);
    const sealed = sealSheet({ quiz, round, answers }, team.secret, host.public, nonce);
    const want = decodeSheet(encodeSheet(answers)); // as UTF-8 carries them
    assert.deepEqual(openAsHost(sealed, quiz, round, host.secret), want);
    assert.deepEqual(openAsTeam(sealed, quiz, round, team.secret, host.public), want);
    assert.deepEqual(teamKeyOf(sealed), team.public);
  }), { numRuns: 60 });
});

test("the wrong round, quiz or key opens nothing", () => {
  fc.assert(fc.property(key32, key32, key32, answersArb, quizArb, roundArb, nonce24, (h, t, x, answers, quiz, round, nonce) => {
    const host = keyPair(h);
    const team = keyPair(t);
    const stranger = keyPair(x);
    const sealed = sealSheet({ quiz, round, answers }, team.secret, host.public, nonce);
    assert.equal(openAsHost(sealed, quiz, round + 1, host.secret), null);
    assert.equal(openAsHost(sealed, quiz + 1, round, host.secret), null);
    assert.equal(openAsTeam(sealed, quiz, round + 1, team.secret, host.public), null);
    if (!stranger.public.every((b, i) => b === host.public[i])) assert.equal(openAsHost(sealed, quiz, round, stranger.secret), null);
    if (!stranger.public.every((b, i) => b === team.public[i])) assert.equal(openAsTeam(sealed, quiz, round, stranger.secret, host.public), null);
  }), { numRuns: 40 });
});

test("flipping any bit of any byte makes the sheet unreadable", () => {
  fc.assert(fc.property(answersArb, fc.integer({ min: 0, max: 100_000 }), fc.integer({ min: 0, max: 7 }), (answers, at, bit) => {
    const sealed = sealSheet({ quiz: QUIZ, round: ROUND, answers }, quizerables.secret, dev.public, NONCE);
    const bad = sealed.slice();
    bad[at % bad.length] ^= 1 << bit;
    assert.equal(openAsHost(bad, QUIZ, ROUND, dev.secret), null);
    assert.equal(openAsTeam(bad, QUIZ, ROUND, quizerables.secret, dev.public), null);
  }), { numRuns: 100 });
});

test("the sheet's bytes round-trip, and junk decodes to null or a list without throwing", () => {
  fc.assert(fc.property(answersArb, fc.uint8Array({ maxLength: 64 }), (answers, junk) => {
    const enc = encodeSheet(answers);
    assert.deepEqual(decodeSheet(enc), answers.map((a) => new TextDecoder("utf-8", { ignoreBOM: true }).decode(new TextEncoder().encode(a))));
    const d = decodeSheet(junk);
    if (d !== null) assert.deepEqual(encodeSheet(d), junk); // only the one encoding is accepted
  }), { numRuns: 300 });
});
