import assert from "node:assert/strict";
import { test } from "node:test";
import fc from "fast-check";
import { clean } from "./clean.ts";

test("a stranger's name keeps its letters and loses what would disturb the page", () => {
  assert.equal(clean("Dev\u202e Malhotra\n\u200b"), "Dev Malhotra");
  assert.equal(clean("\u4e09\u5cf6 \u00c9lodie"), "\u4e09\u5cf6 \u00c9lodie");
  assert.equal(clean("\u200b\n"), "Untitled");
  fc.assert(fc.property(fc.string(), (s) => { assert.equal(clean(clean(s)), clean(s)); assert.doesNotMatch(clean(s), /[\u0000-\u001f\u202a-\u202e]/); }));
});
