import assert from "node:assert/strict";
import { test } from "node:test";
import { idFromHash, itemLink, LABEL } from "./site.ts";

test("a link leads back to its id, and a cut link is told apart from another hash", () => {
  assert.equal(itemLink("with", 12), `https://${LABEL}.paseo.li/#with=12`);
  assert.equal(idFromHash("#with=12", "with"), 12);
  for (const cut of ["#with=", "#with=1x", "#with=0", "#with=-1", "#with=12345678901"]) assert.equal(idFromHash(cut, "with"), "bad");
  assert.equal(idFromHash("#withs", "with"), null);
  assert.equal(idFromHash("", "with"), null);
});
