import assert from "node:assert/strict";
import { test } from "node:test";
import { idFromHash, itemLink, LABEL } from "./site.ts";

test("a link leads back to its id, and a cut link is told apart from another hash", () => {
  assert.equal(itemLink("p", 12), `https://${LABEL}.paseo.li/#p=12`);
  assert.equal(idFromHash("#p=12", "p"), 12);
  for (const cut of ["#p=", "#p=1x", "#p=0", "#p=-1", "#p=12345678901"]) assert.equal(idFromHash(cut, "p"), "bad");
  assert.equal(idFromHash("#pp", "p"), null);
  assert.equal(idFromHash("", "p"), null);
});
