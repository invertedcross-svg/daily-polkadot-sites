import { test } from "node:test";
import assert from "node:assert/strict";
import fc from "fast-check";
import { editDistance, groupAnswers, groupRound, masksFromMarks, normalise, similar, similarNormal, type AnswerGroup } from "./answers.ts";
import { popcount } from "./score.ts";

// Saturday at The Wheatsheaf, in join order.
const AGUILERA = 0;
const QUIZERABLES = 1;
const UNIVERSALLY = 2;
const MITOCHONDRIA = 3;
const AGATHA = 4;
const SOFA = 5;

test("normalise: accents, case, articles, punctuation and spaces", () => {
  const cases: [string, string][] = [
    ["  Ulan   Bator ", "ulan bator"],
    ["The Beatles", "beatles"],
    ["the the Beatles", "beatles"],
    ["A Tale of Two Cities", "tale of two cities"],
    ["An Apple", "apple"],
    ["Anna", "anna"],
    ["The", "the"],
    ["A", "a"],
    ["Café", "cafe"],
    ["Ålesund", "alesund"],
    ["Rock & Roll", "rock and roll"],
    ["St. Petersburg", "st petersburg"],
    ["O'Brien", "obrien"],
    ["Jean-Paul Sartre", "jean paul sartre"],
    ["AC/DC", "ac dc"],
    ["1,000", "1000"],
    ["3.5", "3.5"],
    ["1066.", "1066"],
    ["Straße", "strasse"],
    ["København", "kobenhavn"],
    ["Москва", "москва"],
    ["東京", "東京"],
    ["Ⅻ", "xii"],
    ["?!", ""],
    ["", ""],
    ["   ", ""],
    ["“Amphicar”", "amphicar"],
  ];
  for (const [input, want] of cases) assert.equal(normalise(input), want, input);
});

test("near spellings are one answer; different answers and different numbers aren't", () => {
  const same: [string, string][] = [
    ["Ulaanbaatar", "Ulaanbatar"],
    ["Ulaanbaatar", "Ulan Bator"],
    ["Ulaanbaatar", "ULAANBAATAR!"],
    ["ulan bator", "ulanbator"],
    ["Paris", "Pairs"], // two letters swapped is one edit
    ["Edinburgh", "Edinbrugh"],
    ["Mississippi", "Missisipi"], // 8+ letters: two edits
    ["Shakespeare", "Shakspear"],
    ["1066", "1,066"],
    ["The Beatles", "beatles"],
  ];
  for (const [a, b] of same) {
    assert.ok(similar(a, b), `${a} ~ ${b}`);
    assert.ok(similar(b, a), `${b} ~ ${a}`);
  }
  const apart: [string, string][] = [
    ["Ulaanbaatar", "Beijing"],
    ["1066", "1067"],
    ["Henry 8", "Henry 9"],
    ["cat", "cot"], // too short to fuzz
    ["Amphicar", "Amphibious"],
    ["Rome", "Romania"],
    ["Mississippi", "Mississauga"],
  ];
  for (const [a, b] of apart) {
    assert.ok(!similar(a, b), `${a} !~ ${b}`);
    assert.ok(!similar(b, a), `${b} !~ ${a}`);
  }
});

/** Optimal string alignment distance, the plain full table, for checking the bounded one. */
function osa(a: string[], b: string[]): number {
  const d: number[][] = Array.from({ length: a.length + 1 }, (_, i) => Array.from({ length: b.length + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)));
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[a.length][b.length];
}

test("edit distance: known values, and the early exit never changes the answer within the bound", () => {
  const ch = (s: string) => Array.from(s);
  assert.equal(editDistance(ch("kitten"), ch("sitting"), 5), 3);
  assert.equal(editDistance(ch("kitten"), ch("sitting"), 1), 2); // bound + 1: "more than 1"
  assert.equal(editDistance(ch("ca"), ch("ac"), 3), 1);
  assert.equal(editDistance(ch("abc"), ch("ca"), 5), 3); // OSA, not full Damerau
  assert.equal(editDistance([], ch("abc"), 5), 3);
  assert.equal(editDistance([], ch("abcdef"), 2), 3);
  assert.equal(editDistance(ch("😀ab"), ch("a😀b"), 2), 1); // characters, not UTF-16 units

  const word = fc.string({ unit: fc.constantFrom("a", "b", "c", "é", "😀"), maxLength: 9 });
  fc.assert(fc.property(word, word, fc.integer({ min: 0, max: 4 }), (x, y, bound) => {
    const a = Array.from(x);
    const b = Array.from(y);
    assert.equal(editDistance(a, b, bound), Math.min(osa(a, b), bound + 1));
    assert.equal(editDistance(a, b, bound), editDistance(b, a, bound));
  }), { numRuns: 400 });
});

test("Capital of Mongolia: Ulan Bator folds into Ulaanbaatar, Beijing on its own, the blank last", () => {
  const groups = groupAnswers([
    { team: AGUILERA, text: "Ulaanbaatar" },
    { team: QUIZERABLES, text: "Ulaanbaatar" },
    { team: UNIVERSALLY, text: "ulaanbaatar " },
    { team: MITOCHONDRIA, text: "Ulan Bator" },
    { team: AGATHA, text: "Beijing" },
    { team: SOFA, text: "  " },
  ]);
  assert.deepEqual(groups, [
    { key: "ulaanbaatar", label: "Ulaanbaatar", teams: [0, 1, 2, 3], spellings: ["Ulaanbaatar", "Ulan Bator", "ulaanbaatar"] },
    { key: "beijing", label: "Beijing", teams: [4], spellings: ["Beijing"] },
    { key: "", label: "", teams: [5], spellings: [] },
  ]);
});

test("all seven spellings of Ulaanbaatar in one pile, by a chain of near spellings", () => {
  const spellings = ["Ulaanbaatar", "Ulaanbatar", "Ulan Bator", "Ulanbator", "Ulaan Baatar", "ulan-bator", "Ulaanbaatr", "Ulaanbaatar", "Beijing"];
  const groups = groupAnswers(spellings.map((text, team) => ({ team, text })));
  assert.equal(groups.length, 2);
  assert.equal(groups[0].label, "Ulaanbaatar");
  assert.deepEqual(groups[0].teams, [0, 1, 2, 3, 4, 5, 6, 7]);
  assert.equal(groups[0].spellings.length, 7);
  assert.equal(groups[0].spellings[0], "Ulaanbaatar");
  assert.deepEqual(groups[1].teams, [8]);
});

test("labels: the most common spelling, ties alphabetical; piles by size then label", () => {
  const groups = groupAnswers([
    { team: 3, text: "paris" },
    { team: 1, text: "Paris" },
    { team: 0, text: "Rome" },
    { team: 2, text: "Berlin" },
  ]);
  assert.deepEqual(groups.map((g) => [g.label, g.teams]), [["Paris", [1, 3]], ["Berlin", [2]], ["Rome", [0]]]);
  assert.deepEqual(groups[0].spellings, ["Paris", "paris"]);
});

test("zero, one, all blank", () => {
  assert.deepEqual(groupAnswers([]), []);
  assert.deepEqual(groupAnswers([{ team: 7, text: "Rome" }]), [{ key: "rome", label: "Rome", teams: [7], spellings: ["Rome"] }]);
  assert.deepEqual(groupAnswers([{ team: 2, text: "" }, { team: 0, text: "?" }, { team: 1, text: "" }]), [{ key: "", label: "", teams: [0, 1, 2], spellings: ["?"] }]);
});

test("a round, question by question; a team with no sheet is in no pile", () => {
  const round = groupRound([["Paris", "1066"], null, ["paris"], ["Lyon", "1067"]], 2);
  assert.equal(round.length, 2);
  assert.deepEqual(round[0].map((g) => [g.label, g.teams]), [["Paris", [0, 2]], ["Lyon", [3]]]);
  assert.deepEqual(round[1].map((g) => [g.label, g.teams]), [["1066", [0]], ["1067", [3]], ["", [2]]]);
  assert.deepEqual(groupRound([], 3), [[], [], []]);
});

test("masks from the piles marked right, plus a paper team ticked by hand", () => {
  const round = groupRound([["Paris", "1066", "Ulaanbaatar"], ["Pairs", "1067", "Ulan Bator"], ["Lyon", "", "Beijing"], null], 3);
  const right = round.map((groups) => groups.map((g) => g.spellings.some((sp) => ["Paris", "1066", "Ulaanbaatar"].includes(sp))));
  const masks = masksFromMarks(round, right, 4, new Map([[3, new Set([0, 2, 9, -1])]]));
  assert.deepEqual(masks, [0b111, 0b101, 0b000, 0b101]);
  assert.deepEqual(masksFromMarks([], [], 2), [0, 0]);
  assert.deepEqual(masksFromMarks(round, right, 0), []);
});

// ------------------------------------------------------------------ properties

const SPELLINGS = ["Ulaanbaatar", "Ulan Bator", "ulaanbaatar ", "Ulaanbatar", "Beijing", "beijing", "Peking", "The Beatles", "Beatles", "1066", "1,066", "1067", "Paris", "Pairs", "", "  ", "?", "Amphicar", "Amphibious"];
const answerArb = fc.oneof(
  fc.constantFrom(...SPELLINGS),
  fc.string({ unit: fc.constantFrom("a", "b", "e", "é", "E", " ", "-", "1", "the "), maxLength: 9 }),
  fc.string({ unit: "grapheme", maxLength: 12 }),
);
const sheetArb = fc.array(answerArb, { minLength: 0, maxLength: 24 });
const entriesOf = (answers: string[]) => answers.map((text, team) => ({ team, text }));
const groupOf = (groups: AnswerGroup[], team: number) => groups.findIndex((g) => g.teams.includes(team));

test("every answer is in exactly one pile, and only blanks are in the blank pile, which comes last", () => {
  fc.assert(fc.property(sheetArb, (answers) => {
    const groups = groupAnswers(entriesOf(answers));
    const all = groups.flatMap((g) => g.teams).sort((a, b) => a - b);
    assert.deepEqual(all, answers.map((_, i) => i));
    const blankAt = groups.findIndex((g) => g.key === "");
    const anyBlank = answers.some((a) => normalise(a) === "");
    assert.equal(blankAt === -1, !anyBlank);
    if (anyBlank) {
      assert.equal(blankAt, groups.length - 1);
      assert.equal(groups[blankAt].label, "");
    }
    answers.forEach((a, team) => {
      const g = groups[groupOf(groups, team)];
      assert.equal(g.key === "", normalise(a) === "");
    });
    for (const g of groups) {
      assert.deepEqual(g.teams, [...g.teams].sort((a, b) => a - b));
      if (g.key !== "") assert.equal(g.key, normalise(g.label));
      assert.ok(g.teams.length > 0);
    }
  }), { numRuns: 300 });
});

test("the piles don't depend on the order the sheets arrive in", () => {
  fc.assert(fc.property(
    sheetArb.chain((answers) => fc.tuple(fc.constant(entriesOf(answers)), fc.shuffledSubarray(entriesOf(answers), { minLength: answers.length, maxLength: answers.length }))),
    ([entries, shuffled]) => {
      assert.deepEqual(groupAnswers(shuffled), groupAnswers(entries));
    },
  ), { numRuns: 300 });
});

test("answers that normalise the same always share a pile; near spellings always share a pile", () => {
  fc.assert(fc.property(sheetArb, (answers) => {
    const groups = groupAnswers(entriesOf(answers));
    for (let i = 0; i < answers.length; i++) {
      for (let j = i + 1; j < answers.length; j++) {
        if (normalise(answers[i]) === normalise(answers[j]) || similar(answers[i], answers[j])) {
          assert.equal(groupOf(groups, i), groupOf(groups, j), `${answers[i]} / ${answers[j]}`);
        }
      }
    }
  }), { numRuns: 200 });
});

test("grouping the labels again gives no more piles, and no two piles' labels are near spellings", () => {
  fc.assert(fc.property(sheetArb, (answers) => {
    const groups = groupAnswers(entriesOf(answers));
    const again = groupAnswers(groups.map((g, i) => ({ team: i, text: g.label })));
    assert.ok(again.length <= groups.length);
    const labelled = groups.filter((g) => g.key !== "");
    for (let i = 0; i < labelled.length; i++) {
      for (let j = i + 1; j < labelled.length; j++) assert.ok(!similarNormal(labelled[i].key, labelled[j].key));
    }
  }), { numRuns: 200 });
});

test("normalise is idempotent and similar is symmetric", () => {
  const text = fc.string({ unit: fc.constantFrom("A", "b", "É", "ß", "æ", "ø", "Ж", "ω", "中", "&", "-", ".", ",", "'", "1", "2", " ", "  ", "the ", "a ", "An ", "Ⅻ", "ﬁ"), maxLength: 16 });
  fc.assert(fc.property(text, text, (a, b) => {
    assert.equal(normalise(normalise(a)), normalise(a));
    assert.equal(similar(a, b), similar(b, a));
    assert.ok(similar(a, a));
  }), { numRuns: 400 });
});

test("a team's mask has one bit for each question whose pile was marked right", () => {
  fc.assert(fc.property(
    fc.array(fc.array(answerArb, { minLength: 1, maxLength: 10 }), { minLength: 1, maxLength: 24 }),
    fc.array(fc.boolean(), { minLength: 40, maxLength: 40 }),
    (sheets, coin) => {
      const questions = 10;
      const round = groupRound(sheets, questions);
      let k = 0;
      const right = round.map((groups) => groups.map(() => coin[k++ % coin.length]));
      const masks = masksFromMarks(round, right, sheets.length);
      assert.equal(masks.length, sheets.length);
      sheets.forEach((_, t) => {
        let want = 0;
        for (let q = 0; q < questions; q++) {
          const g = round[q].findIndex((x) => x.teams.includes(t));
          if (g >= 0 && right[q][g]) want++;
        }
        assert.equal(popcount(masks[t]), want);
        assert.equal(masks[t] >> questions, 0);
      });
    },
  ), { numRuns: 150 });
});
