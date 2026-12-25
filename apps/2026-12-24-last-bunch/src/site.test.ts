import assert from "node:assert/strict";
import { test } from "node:test";
import { growerFromHash, idFromHash, itemLink, LABEL, stallLink } from "./site.ts";

test("a link leads back to its id, and a cut link is told apart from another hash", () => {
  assert.equal(itemLink("jar", 12), `https://${LABEL}.paseo.li/#jar=12`);
  assert.equal(idFromHash("#jar=12", "jar"), 12);
  for (const cut of ["#jar=", "#jar=1x", "#jar=0", "#jar=-1", "#jar=12345678901"]) assert.equal(idFromHash(cut, "jar"), "bad");
  assert.equal(idFromHash("#jars", "jar"), null);
  assert.equal(idFromHash("", "jar"), null);
});

test("the sign leads to the stall, and a torn sign is told apart", () => {
  const who = `0x${"Ab".repeat(20)}`;
  assert.equal(growerFromHash(new URL(stallLink(who)).hash), who.toLowerCase());
  for (const cut of ["#stall=", "#stall=0x12", "#stall=12"]) assert.equal(growerFromHash(cut), "bad");
  assert.equal(growerFromHash("#sale=1"), null);
});
