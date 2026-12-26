import assert from "node:assert/strict";
import { test } from "node:test";
import { idFromHash, LABEL, nightLink, playerFromHash, playerLink } from "./site.ts";

test("a link leads back to its night or its player, and a cut link is told apart from another hash", () => {
  assert.equal(nightLink(12), `https://${LABEL}.paseo.li/#night=12`);
  assert.equal(idFromHash("#night=12", "night"), 12);
  for (const cut of ["#night=", "#night=1x", "#night=0", "#night=-1", "#night=12345678901"]) assert.equal(idFromHash(cut, "night"), "bad");
  assert.equal(idFromHash("#nights", "night"), null);
  const who = `0x${"Ab".repeat(20)}`;
  assert.equal(playerFromHash(new URL(playerLink(who)).hash), who.toLowerCase());
  assert.equal(playerFromHash("#player=0x12"), "bad");
  assert.equal(playerFromHash(""), null);
});
