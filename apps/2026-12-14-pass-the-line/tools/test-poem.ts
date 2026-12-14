// Run: node --experimental-strip-types tools/test-poem.ts
import {
  byteLength, clean, checkLine, checkName, checkTitle, checkLength, counter, poemIdFromHash, turnOf, progressWords,
  foldedCount, topLine, moveFavourite, poemText, listWords, writersOf, samplePoem, fromLines, nextSampleFriend,
  SAMPLE_LENGTH, SAMPLE_BEFORE, MAX_LINE, type Line,
} from "../src/poem.ts";

let fails = 0;
const eq = (name: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) { fails++; console.log(`FAIL ${name}: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`); }
};

eq("clean", clean("  a \n  b\t c "), "a b c");
eq("bytes ascii", byteLength("abc"), 3);
eq("bytes accent", byteLength("é"), 2);
eq("line empty", checkLine(""), "Write your line first.");
eq("line max ok", checkLine("x".repeat(MAX_LINE)), undefined);
eq("line one over", checkLine("x".repeat(MAX_LINE + 1)), "Trim 1 character to fit.");
eq("line six over", checkLine("x".repeat(MAX_LINE + 6)), "Trim 6 characters to fit.");
eq("line accents", checkLine("é".repeat(71)), "Trim 2 characters to fit.");
eq("name optional", checkName("", false), undefined);
eq("name required", typeof checkName(""), "string");
eq("name long", typeof checkName("x".repeat(25)), "string");
eq("title ok", checkTitle("Tide"), undefined);
eq("title long", typeof checkTitle("x".repeat(61)), "string");
eq("len 3", typeof checkLength(3), "string");
eq("len 4", checkLength(4), undefined);
eq("len 36", checkLength(36), undefined);
eq("len 37", typeof checkLength(37), "string");
eq("len frac", typeof checkLength(4.5), "string");
eq("counter", counter("héllo", 140), "6 / 140");
eq("hash", poemIdFromHash("#p=12"), 12);
eq("hash zero", poemIdFromHash("#p=0"), null);
eq("hash junk", poemIdFromHash("#p=1x"), null);
eq("hash sample", poemIdFromHash("#sample"), null);

const A = "0xAA", B = "0xbb";
eq("turn yours", turnOf({ written: 1, length: 4, lastWriter: A }, B), "yours");
eq("turn wait case", turnOf({ written: 1, length: 4, lastWriter: A }, "0xaa"), "wait");
eq("turn nobody", turnOf({ written: 2, length: 4, lastWriter: A }, null), "yours");
eq("turn last", turnOf({ written: 3, length: 4, lastWriter: A }, B), "last");
eq("turn finished", turnOf({ written: 4, length: 4, lastWriter: A }, A), "finished");
eq("progress", progressWords({ written: 3, length: 10 }), "Line 3 of 10 · 7 lines to go");
eq("progress one", progressWords({ written: 9, length: 10 }), "Line 9 of 10 · one line to go");
eq("progress done", progressWords({ written: 10, length: 10 }), "Finished · all 10 lines");
eq("folded first", foldedCount({ written: 1 }), 0);
eq("folded", foldedCount({ written: 7 }), 6);

const L = (number: number, who: string, name: string, favs = 0): Line => ({ number, who, name, at: number * 10, text: `line ${number}`, favs });
const lines = [L(1, A, "Ana"), L(2, B, "Bo", 2), L(3, A, "Ana", 2), L(4, "0xcc", "Cy", 1)];
eq("top tie earlier", topLine(lines)?.number, 2);
eq("top none", topLine([L(1, A, "Ana")]), null);
eq("move fav", moveFavourite(lines, 2, 4).map((l) => l.favs), [0, 1, 2, 2]);
eq("first fav", moveFavourite(lines, 0, 1).map((l) => l.favs), [1, 2, 2, 1]);
eq("writers", writersOf(lines).map((w) => [w.name, w.lines]), [["Ana", 2], ["Bo", 1], ["Cy", 1]]);
eq("list 0", listWords([]), "");
eq("list 1", listWords(["Ana"]), "Ana");
eq("list 3", listWords(["Ana", "Bo", "Cy"]), "Ana, Bo and Cy");
eq("text", poemText("T", lines.slice(0, 2)), "T\n\nline 1\nline 2\n\nBy Ana and Bo, one line each, passed hand to hand.");

const s = samplePoem(1_000_000);
eq("sample written", s.written, SAMPLE_BEFORE.length);
eq("sample open", s.lines, null);
eq("sample length", s.length, SAMPLE_LENGTH);
eq("sample last", s.last.number, 7);
const all = [...SAMPLE_BEFORE, "mine", "x", "y"].map((t, i) => ({ ...L(i + 1, i === 7 ? "0xme" : "0xf" + (i % 4), "n"), text: t }));
const done = fromLines(0, "T", SAMPLE_LENGTH, all, 5);
eq("sample done", done.lines?.length, 10);
eq("sample finishedAt", done.finishedAt, all[9].at);
const f1 = nextSampleFriend("0xme", 0);
const f2 = nextSampleFriend(f1.who, 1);
eq("friend not last", f2.who !== f1.who, true);

console.log(fails ? `${fails} failed` : "All poem tests pass");
process.exit(fails ? 1 : 0);
