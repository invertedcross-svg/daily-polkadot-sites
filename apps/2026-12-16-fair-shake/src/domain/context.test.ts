import { test } from "node:test";
import assert from "node:assert/strict";
import { productContext, PERSON_CONTEXT, PRODUCT_ID } from "./context.ts";

test("the contract's proof context is Fair Shake's product context, index 0", () => {
  assert.equal(productContext(PRODUCT_ID, 0), PERSON_CONTEXT);
  assert.notEqual(productContext(PRODUCT_ID, 1), PERSON_CONTEXT);
  assert.notEqual(productContext("room-draw-dec15.paseo", 0), PERSON_CONTEXT);
});
