import assert from "node:assert/strict";
import { test } from "node:test";
import { addLink, idFromHash, joinerFromHash, joinLink, LABEL, pageLink } from "./site.ts";

const hashOf = (link: string) => link.slice(link.indexOf("#"));

test("a link leads back to its page, and a cut link is told apart from another hash", () => {
  assert.equal(pageLink(12), `https://${LABEL}.paseo.li/#page=12`);
  assert.equal(idFromHash(hashOf(pageLink(12)), "page"), 12);
  assert.equal(idFromHash(hashOf(joinLink(3)), "join"), 3);
  for (const cut of ["#page=", "#page=1x", "#page=0", "#page=-1", "#page=12345678901"]) assert.equal(idFromHash(cut, "page"), "bad");
  assert.equal(idFromHash("#pages", "page"), null);
  assert.equal(idFromHash("", "page"), null);
});

test("someone who asks to answer comes back whole, whatever their name", () => {
  for (const name of ["Ada", "Zoë & Co. #2", "O’Neil 50%", ""]) {
    const x = { id: 1, who: `0x${"0a".repeat(20)}`, key: `0x${"0b".repeat(32)}`, name };
    const back = joinerFromHash(hashOf(addLink(x)));
    assert.deepEqual(back, { ...x, name: name.slice(0, 24) });
  }
  for (const cut of ["#add=", "#add=1.aa.bb.x", `#add=0.${"0a".repeat(20)}.${"0b".repeat(32)}.x`, `#add=1.${"0a".repeat(20)}.${"0b".repeat(32)}.%`]) assert.equal(joinerFromHash(cut), "bad");
  assert.equal(joinerFromHash("#page=1"), null);
});
