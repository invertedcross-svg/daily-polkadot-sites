import assert from "node:assert/strict";
import { test } from "node:test";
import { clock, clockPm, money, names, ordinal, readTimesIn, trouble } from "./words.ts";
import { T_2300 } from "../demo/sample.ts";

test("money keeps its sign and never shows one decimal", () => {
  assert.deepEqual([3_000_000n, 2_500_000n, 0n, 1_234_000_000n].map(money), ["$3", "$2.50", "$0", "$1,234"]);
});
test("places in the line", () => {
  assert.deepEqual([0, 1, 2, 3, 10, 11, 12, 20, 21, 110].map(ordinal), ["1st", "2nd", "3rd", "4th", "11th", "12th", "13th", "21st", "22nd", "111th"]);
});
test("names read as a person would say them", () => {
  assert.equal(names([]), "");
  assert.equal(names(["Walt"]), "Walt");
  assert.equal(names(["Priya", "Lena", "Sam"]), "Priya, Lena and Sam");
  assert.equal(names(["Priya", "", "Sam"]), "Priya, Sam and someone");
  assert.equal(names(["", "", "Sam"]), "Sam and 2 others");
  assert.equal(names(["a", "b", "c", "d", "e"]), "a, b and 3 more");
});
test("an unknown outcome is never called a failure", () => {
  assert.match(trouble({ code: "submit", detail: "" }, "unknown"), /may still/);
  assert.match(trouble({ code: "cash-short", need: 3_000_000n, have: 1_000_000n }), /\$3 and you have \$1/);
});

test("the sample's times are New York's wherever it is opened", () => {
  readTimesIn("America/New_York");
  assert.equal(clockPm(T_2300), "11\u00a0pm");
  assert.equal(clock(T_2300 - 68 * 60), "9:52");
  readTimesIn("Asia/Tokyo");
  assert.equal(clockPm(T_2300), "1\u00a0pm");
  readTimesIn(undefined);
});
