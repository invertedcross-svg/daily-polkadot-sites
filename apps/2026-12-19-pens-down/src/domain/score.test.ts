import { test } from "node:test";
import assert from "node:assert/strict";
import fc from "fast-check";
import { payouts, placeWords, popcount, roundScore, standings } from "./score.ts";

// Saturday at The Wheatsheaf: $44 in the pot, 70/30 to the top two, in join order.
const TEAMS = ["Quiz Team Aguilera", "Les Quizerables", "Universally Challenged", "The Mitochondria", "Agatha Quiztie", "Sofa So Good"];
const SCORES = [37, 39, 31, 37, 19, 28];
const POT = 44_000_000n;
const SPLIT: [number, number, number] = [7000, 3000, 0];

test("popcount and a round's score", () => {
  assert.equal(popcount(0), 0);
  assert.equal(popcount(1), 1);
  assert.equal(popcount(0b1011), 3);
  assert.equal(popcount(0xffff), 16);
  assert.equal(popcount(0x8000), 1);
  assert.equal(popcount(0xffffffff), 32);
  assert.equal(roundScore(0b1111111011), 9);
  fc.assert(fc.property(fc.integer({ min: 0, max: 0xffff }), (m) => {
    assert.equal(popcount(m), m.toString(2).split("").filter((c) => c === "1").length);
  }));
});

test("Saturday's table: Les Quizerables first, Aguilera and The Mitochondria joint second", () => {
  const table = standings(SCORES.map((score, index) => ({ index, score })));
  assert.deepEqual(table.map((s) => TEAMS[s.index]), ["Les Quizerables", "Quiz Team Aguilera", "The Mitochondria", "Universally Challenged", "Sofa So Good", "Agatha Quiztie"]);
  assert.deepEqual(table.map((s) => s.place), [1, 2, 2, 4, 5, 6]);
  assert.deepEqual(table.map((s) => s.score), [39, 37, 37, 31, 28, 19]);
  assert.deepEqual(standings([]), []);
});

test("Saturday's pot: $30.80 to Les Quizerables, $6.60 each to the joint seconds, nothing else", () => {
  const pay = payouts(POT, SPLIT, SCORES);
  assert.deepEqual(pay, [6_600_000n, 30_800_000n, 0n, 6_600_000n, 0n, 0n]);
  assert.equal(pay.reduce((a, b) => a + b, 0n), POT);
});

test("payouts: zero, one and two teams; empty pot; places nobody fills roll up to 1st", () => {
  assert.deepEqual(payouts(POT, SPLIT, []), []);
  assert.deepEqual(payouts(POT, [5000, 3000, 2000], [3]), [POT]);
  assert.deepEqual(payouts(POT, [5000, 3000, 2000], [3, 9]), [13_200_000n, 30_800_000n]); // 70/30 once 3rd rolls up
  assert.deepEqual(payouts(POT, [10000, 0, 0], [3, 9, 9]), [0n, 22_000_000n, 22_000_000n]); // tied winners share 1st and 2nd
  assert.deepEqual(payouts(0n, SPLIT, SCORES), [0n, 0n, 0n, 0n, 0n, 0n]);
  assert.deepEqual(payouts(POT, SPLIT, [0, 0]), [22_000_000n, 22_000_000n]);
});

test("ties: equal shares, the dust to the first to have joined", () => {
  assert.deepEqual(payouts(100n, [5000, 3000, 2000], [8, 8, 8]), [34n, 33n, 33n]);
  assert.deepEqual(payouts(POT, SPLIT, [5, 5, 5, 5, 5, 5]), [7_333_335n, 7_333_333n, 7_333_333n, 7_333_333n, 7_333_333n, 7_333_333n]);
  // A tie across 3rd and 4th shares 3rd's money; 5th gets nothing.
  assert.deepEqual(payouts(1000n, [5000, 3000, 2000], [10, 9, 8, 8, 1]), [500n, 300n, 100n, 100n, 0n]);
  // A tie for 1st across all three places takes the whole pot between them.
  assert.deepEqual(payouts(1001n, [5000, 3000, 2000], [7, 1, 7, 7]), [335n, 0n, 333n, 333n]);
  // One unit, three tied winners: the first-joined gets it.
  assert.deepEqual(payouts(1n, [7000, 3000, 0], [2, 2, 2]), [1n, 0n, 0n]);
});

test("the largest night: 24 teams, a $2,400 pot, all within the contract's numbers", () => {
  const scores = Array.from({ length: 24 }, (_, i) => 160 - (i % 7) * 3);
  const pay = payouts(2_400_000_000n, [5000, 3000, 2000], scores);
  assert.equal(pay.reduce((a, b) => a + b, 0n), 2_400_000_000n);
  // Four teams share the top score of 160 (indices 0, 7, 14, 21) and the whole pot.
  assert.deepEqual([pay[0], pay[7], pay[14], pay[21]], [600_000_000n, 600_000_000n, 600_000_000n, 600_000_000n]);
});

test("place words", () => {
  const want: [number, string][] = [[1, "1st"], [2, "2nd"], [3, "3rd"], [4, "4th"], [10, "10th"], [11, "11th"], [12, "12th"], [13, "13th"], [21, "21st"], [22, "22nd"], [23, "23rd"], [24, "24th"], [101, "101st"], [111, "111th"], [112, "112th"]];
  for (const [n, w] of want) assert.equal(placeWords(n), w);
});

// ------------------------------------------------------------------ properties

/** A split the contract accepts: adds up to 10000 and never grows from 1st to 3rd. */
const splitArb = fc.integer({ min: 0, max: 3333 }).chain((c) => fc.integer({ min: c, max: Math.floor((10000 - c) / 2) }).map((b): [number, number, number] => [10000 - b - c, b, c]));
const scoresArb = fc.array(fc.integer({ min: 0, max: 12 }), { minLength: 1, maxLength: 24 });
const potArb = fc.oneof(fc.bigInt({ min: 0n, max: 1000n }), fc.bigInt({ min: 0n, max: 10n ** 13n }));

test("the payouts always add up to exactly the pot, and nobody gets a negative amount", () => {
  fc.assert(fc.property(potArb, splitArb, scoresArb, (pot, split, scores) => {
    const pay = payouts(pot, split, scores);
    assert.equal(pay.length, scores.length);
    assert.equal(pay.reduce((a, b) => a + b, 0n), pot);
    for (const p of pay) assert.ok(p >= 0n);
  }), { numRuns: 500 });
});

test("tied teams get the same, except the first-joined may get up to k - 1 units of dust", () => {
  fc.assert(fc.property(potArb, splitArb, scoresArb, (pot, split, scores) => {
    const pay = payouts(pot, split, scores);
    for (const s of new Set(scores)) {
      const tied = scores.flatMap((x, i) => (x === s ? [i] : []));
      const k = BigInt(tied.length);
      const first = pay[tied[0]];
      const rest = tied.slice(1).map((i) => pay[i]);
      for (const r of rest) assert.equal(r, rest[0]);
      if (rest.length > 0) {
        assert.ok(first >= rest[0]);
        assert.ok(first - rest[0] <= k - 1n);
      }
    }
  }), { numRuns: 500 });
});

test("a team with three or more teams strictly ahead gets nothing", () => {
  fc.assert(fc.property(potArb, splitArb, scoresArb, (pot, split, scores) => {
    const pay = payouts(pot, split, scores);
    scores.forEach((s, i) => {
      if (scores.filter((o) => o > s).length >= 3) assert.equal(pay[i], 0n);
    });
  }), { numRuns: 500 });
});

test("each team gets its tied run's places, shared equally, to within k units", () => {
  fc.assert(fc.property(potArb, splitArb, scoresArb, (pot, split, scores) => {
    const n = scores.length;
    const bps = [...split.map(BigInt), 0n];
    for (let p = n; p < 3; p++) {
      bps[0] += bps[p];
      bps[p] = 0n;
    }
    const pay = payouts(pot, split, scores);
    scores.forEach((s, i) => {
      const ahead = scores.filter((o) => o > s).length;
      const k = scores.filter((o) => o === s).length;
      let add = 0n;
      for (let p = ahead; p < ahead + k && p < 3; p++) add += bps[p];
      // |pay - pot * add / (10000 k)| < k + 1
      const diff = pay[i] * BigInt(k) * 10000n - pot * add;
      const lim = BigInt((k + 1) * k) * 10000n;
      assert.ok(diff < lim && -diff < lim, `team ${i}`);
    });
  }), { numRuns: 500 });
});

test("the table: highest first, ties in join order, places count the teams strictly ahead, whatever the input order", () => {
  fc.assert(fc.property(
    scoresArb.chain((scores) => {
      const teams = scores.map((score, index) => ({ index, score }));
      return fc.tuple(fc.constant(teams), fc.shuffledSubarray(teams, { minLength: teams.length, maxLength: teams.length }));
    }),
    ([teams, shuffled]) => {
      const table = standings(shuffled);
      assert.deepEqual(table, standings(teams));
      for (let i = 1; i < table.length; i++) {
        const a = table[i - 1];
        const b = table[i];
        assert.ok(a.score > b.score || (a.score === b.score && a.index < b.index));
      }
      for (const t of table) assert.equal(t.place, 1 + teams.filter((o) => o.score > t.score).length);
    },
  ), { numRuns: 300 });
});

/** PensDown.finish, transcribed line by line (insertion sort and all), as the reference. */
function contractFinish(pot: bigint, split: readonly [number, number, number], scores: readonly number[]): bigint[] {
  const n = scores.length;
  const owed = new Array<bigint>(n).fill(0n);
  const order = new Array<number>(n).fill(0);
  const sc = new Array<number>(n).fill(0);
  for (let i = 0; i < n; i++) {
    const v = scores[i];
    let j = i;
    while (j > 0 && sc[j - 1] < v) {
      sc[j] = sc[j - 1];
      order[j] = order[j - 1];
      j--;
    }
    sc[j] = v;
    order[j] = i;
  }
  const b = [BigInt(split[0]), BigInt(split[1]), BigInt(split[2])];
  for (let p = n; p < 3; p++) {
    b[0] += b[p];
    b[p] = 0n;
  }
  let cum = 0n;
  let s = 0;
  while (s < 3 && s < n) {
    let e = s + 1;
    while (e < n && sc[e] === sc[s]) e++;
    let add = 0n;
    for (let p = s; p < e && p < 3; p++) add += b[p];
    if (add > 0n) {
      const amount = (pot * (cum + add)) / 10000n - (pot * cum) / 10000n;
      const each = amount / BigInt(e - s);
      for (let i = s; i < e; i++) owed[order[i]] += i === s ? amount - each * BigInt(e - s - 1) : each;
      cum += add;
    }
    s = e;
  }
  return owed;
}

test("payouts match the contract's finish exactly", () => {
  fc.assert(fc.property(potArb, splitArb, fc.array(fc.integer({ min: 0, max: 160 }), { minLength: 0, maxLength: 24 }), (pot, split, scores) => {
    assert.deepEqual(payouts(pot, split, scores), contractFinish(pot, split, scores));
  }), { numRuns: 500 });
});
