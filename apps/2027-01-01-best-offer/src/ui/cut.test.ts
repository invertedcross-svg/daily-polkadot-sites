import assert from "node:assert/strict";
import { test } from "node:test";
import { findThing } from "./cut.ts";

const W = 120, H = 160;
/** A photo: a wall that darkens toward one corner, and whatever `thing` says at a pixel. */
function photo(thing: (x: number, y: number) => readonly [number, number, number] | null, wall = (x: number, y: number): readonly [number, number, number] => { const v = 205 - x * 0.2 - y * 0.15; return [v, v - 3, v - 8]; }): Uint8ClampedArray {
  const px = new Uint8ClampedArray(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) px.set([...(thing(x, y) ?? wall(x, y)), 255], (y * W + x) * 4);
  return px;
}
const inDisc = (x: number, y: number) => Math.hypot(x - 60, y - 70) < 32;

test("a thing on a plain wall comes out, and its shadow stays behind", () => {
  const r = findThing(photo((x, y) => inDisc(x, y) ? [170, 40, 30] : Math.hypot((x - 66) / 1.6, y - 112) < 12 ? [150, 148, 143] : null), W, H);
  assert.ok(r);
  let right = 0, wrong = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (inDisc(x, y) === (r.mask[y * W + x] === 1)) right++; else wrong++;
  assert.ok(wrong < 60, `${wrong} pixels wrong of ${right + wrong}`);
});
test("a busy room, a bare wall and a photo full of the thing stay whole", () => {
  const stripes = (x: number, y: number): readonly [number, number, number] => ((x >> 3) + (y >> 3)) % 2 ? [40, 90, 60] : [220, 190, 120];
  assert.equal(findThing(photo((x, y) => inDisc(x, y) ? [170, 40, 30] : null, stripes), W, H), null);
  assert.equal(findThing(photo(() => null), W, H), null);
  assert.equal(findThing(photo((x) => x % 119 ? [170, 40, 30] : null), W, H), null);
});
