// EXAMPLE, delete it with example.ts. One property test per promise the product makes.
import assert from "node:assert/strict";
import { test } from "node:test";
import fc from "fast-check";
import { put, take, total, type Jar } from "./example.ts";

test("nothing goes in as zero, and nobody takes from an empty place", () => {
  assert.equal(put(new Map(), "ana", 0n), null);
  assert.equal(take(new Map(), "ana"), null);
});

test("property: whatever people do, everyone gets out exactly what they put in", () => {
  const step = fc.record({ who: fc.constantFrom("ana", "ben", "cy"), amount: fc.option(fc.bigInt({ min: 1n, max: 10n ** 12n })) });
  fc.assert(fc.property(fc.array(step, { maxLength: 60 }), (steps) => {
    let jar: Jar = new Map();
    const owed = new Map<string, bigint>();
    for (const { who, amount } of steps) {
      if (amount !== null) {
        jar = put(jar, who, amount)!;
        owed.set(who, (owed.get(who) ?? 0n) + amount);
      } else {
        const out = take(jar, who);
        assert.equal(out?.amount ?? 0n, owed.get(who) ?? 0n);
        if (out) jar = out.jar;
        owed.delete(who);
      }
      assert.equal(total(jar), [...owed.values()].reduce((a, b) => a + b, 0n));
    }
  }));
});
