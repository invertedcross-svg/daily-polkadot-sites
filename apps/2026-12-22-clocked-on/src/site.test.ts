import assert from "node:assert/strict";
import { test } from "node:test";
import { itemUrl, LABEL, linkIn } from "./site.ts";

test("a link opens in any browser, and its hash says what it is", () => {
  assert.equal(itemUrl("#ask=x"), `https://${LABEL}.paseo.li/#ask=x`);
  assert.deepEqual(["#record=a.b.c", "#ask=x", "#yes=", "#demo=late", "", "#records=1"].map(linkIn), ["record", "ask", "yes", null, null, null]);
});
