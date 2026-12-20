import { test } from "node:test";
import assert from "node:assert/strict";
import fc from "fast-check";
import { bytes32ToName, nameBytes, nameToBytes32 } from "./names.ts";

const ZERO32 = "0x" + "00".repeat(32);
const utf8Length = (s: string) => new TextEncoder().encode(s).length;
/** The string as UTF-8 can carry it (a lone surrogate becomes U+FFFD). */
const wellFormed = (s: string) => new TextDecoder("utf-8", { ignoreBOM: true }).decode(new TextEncoder().encode(s));

test("team names round-trip through bytes32", () => {
  for (const name of ["Quiz Team Aguilera", "Les Quizerables", "Universally Challenged", "The Mitochondria", "Agatha Quiztie", "Sofa So Good", "Café Brûlé 🍺", "Ж"]) {
    const h = nameToBytes32(name);
    assert.match(h, /^0x[0-9a-f]{64}$/);
    assert.equal(bytes32ToName(h), name);
  }
  assert.equal(nameToBytes32("Sofa So Good"), "0x536f666120536f20476f6f64" + "00".repeat(20));
});

test("trimmed, empty, and cut at a whole character", () => {
  assert.equal(bytes32ToName(nameToBytes32("  Sofa So Good  ")), "Sofa So Good");
  assert.equal(nameToBytes32(""), ZERO32);
  assert.equal(nameToBytes32("   "), ZERO32);
  assert.equal(bytes32ToName(ZERO32), "");
  assert.equal(bytes32ToName(nameToBytes32("Les Quizerables Universally Challenged")), "Les Quizerables Universally Chal");
  assert.equal(bytes32ToName(nameToBytes32("a".repeat(30) + "😀")), "a".repeat(30)); // the emoji needs 4 bytes, 2 are left
  assert.equal(bytes32ToName(nameToBytes32("é".repeat(20))), "é".repeat(16));
  assert.equal(nameBytes(" é "), 2);
});

test("bad bytes don't break the screen", () => {
  assert.equal(bytes32ToName("0xff" + "00".repeat(31)), "\uFFFD");
  assert.equal(bytes32ToName("0x41c3" + "00".repeat(30)), "A\uFFFD"); // half a character at the end
  assert.equal(bytes32ToName("not hex"), "");
  assert.equal(bytes32ToName("0x123"), "");
  assert.equal(bytes32ToName("0x4142"), "AB");
  assert.equal(bytes32ToName("4142"), "AB");
});

test("any name: 32 bytes of hex, never half a character, and it comes back whole when it fits", () => {
  fc.assert(fc.property(fc.string({ unit: "binary", maxLength: 40 }), (s) => {
    const h = nameToBytes32(s);
    assert.match(h, /^0x[0-9a-f]{64}$/);
    const back = bytes32ToName(h);
    assert.ok(!back.includes("\uFFFD") || wellFormed(s).includes("\uFFFD"), "no split character");
    const full = wellFormed(s.trim());
    const want = full.replace(/\0+$/, "");
    assert.ok(full.startsWith(back) || want === back, "a prefix of the name");
    assert.ok(utf8Length(back) <= 32);
    if (utf8Length(full) <= 32) assert.equal(back, want);
  }), { numRuns: 400 });
});
