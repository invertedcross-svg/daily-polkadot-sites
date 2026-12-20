// Answers as teams write them, grouped for marking. After pens down the host sees each question's
// answers in piles: every spelling of "Ulaanbaatar" in one ("Ulan Bator" folded in), "Beijing" in
// another, blanks last. The host taps the right piles and the masks follow.
//
// Grouping is deterministic and independent of the order the sheets arrive in: answers are
// normalised, equal forms share a bucket, and buckets that are near-spellings of each other are
// joined (single linkage, so a chain of near-spellings is one pile). Numbers never fuzz: "1066" and
// "1067" stay apart.

/** The most characters an answer keeps (the sheet's line, the chat's cut). */
export const MAX_ANSWER = 48;

/** Letters that NFKD doesn't take apart, folded to what people type instead. */
const FOLD: Record<string, string> = { "ß": "ss", "æ": "ae", "œ": "oe", "ø": "o", "đ": "d", "ł": "l", "þ": "th", "ð": "d", "ı": "i" };
const FOLD_RE = /[\u00df\u00e6\u0153\u00f8\u0111\u0142\u00fe\u00f0\u0131]/g;
const ARTICLE_RE = /^(?:the|an|a) (?=.)/;

/**
 * The form answers are compared in: no accents, lower case, "&" as "and", no punctuation (a dash or
 * slash is a space; a point between digits stays, so "3.5" isn't "35"; a comma between digits goes,
 * so "1,000" is "1000"), no leading "the", "a" or "an", single spaces. Letters of any script stay.
 */
export function normalise(s: string): string {
  let t = s.toLowerCase().normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase();
  t = t.replace(FOLD_RE, (c) => FOLD[c] ?? c);
  t = t.replace(/&/g, " and ");
  t = t.replace(/(?<=\d),(?=\d)/g, "");
  t = t.replace(/[\p{Pd}/\\_\u2044]/gu, " ");
  t = t.replace(/(?<!\d)\.|\.(?!\d)|[^\p{L}\p{N}\s.]/gu, "");
  t = t.replace(/\s+/g, " ").trim();
  while (ARTICLE_RE.test(t)) t = t.replace(ARTICLE_RE, "");
  return t;
}

/**
 * Optimal string alignment distance (Levenshtein plus swapping two neighbours) between two lists of
 * characters, or `bound + 1` as soon as it is certain to exceed `bound`.
 */
export function editDistance(a: readonly string[], b: readonly string[], bound: number): number {
  const n = a.length;
  const m = b.length;
  if (Math.abs(n - m) > bound) return bound + 1;
  if (n === 0 || m === 0) return Math.min(Math.max(n, m), bound + 1);
  let prev2 = new Array<number>(m + 1).fill(0);
  let prev = new Array<number>(m + 1);
  let cur = new Array<number>(m + 1);
  for (let j = 0; j <= m; j++) prev[j] = j;
  for (let i = 1; i <= n; i++) {
    cur[0] = i;
    let rowMin = i;
    for (let j = 1; j <= m; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let d = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d = Math.min(d, prev2[j - 2] + 1);
      cur[j] = d;
      if (d < rowMin) rowMin = d;
    }
    if (rowMin > bound) return bound + 1;
    const t = prev2;
    prev2 = prev;
    prev = cur;
    cur = t;
  }
  return Math.min(prev[m], bound + 1);
}

const HAS_DIGIT = /\p{N}/u;
/** Spaces out, runs of one letter cut to one: "Ulaanbaatar" and "Ulan Bator" are "ulanbatar" and "ulanbator". */
const compact = (s: string) => s.replace(/ /g, "").replace(/(.)\1+/gu, "$1");

/** `similar` on forms that are already normalised. */
export function similarNormal(x: string, y: string): boolean {
  if (x === y) return true;
  if (x.replace(/ /g, "") === y.replace(/ /g, "")) return true;
  if (HAS_DIGIT.test(x) || HAS_DIGIT.test(y)) return false;
  const a = Array.from(x);
  const b = Array.from(y);
  const shorter = Math.min(a.length, b.length);
  if (shorter < 4) return false;
  const bound = shorter >= 8 ? 2 : 1;
  if (editDistance(a, b, bound) <= bound) return true;
  return editDistance(Array.from(compact(x)), Array.from(compact(y)), bound) <= bound;
}

/**
 * Whether two answers are the same answer, spelled differently: equal once normalised; or equal
 * with spaces removed ("ulan bator", "ulanbator"); or, when both have at least 4 characters and no
 * digits, at most 1 edit apart (2 when the shorter has 8 or more), counting a swap of neighbours as
 * one edit, either as written or with spaces removed and doubled letters single.
 */
export function similar(a: string, b: string): boolean {
  return similarNormal(normalise(a), normalise(b));
}

export interface AnswerGroup {
  key: string; // the label, normalised; "" for the blanks
  label: string; // the most common spelling; "" for the blanks
  teams: number[]; // ascending, one per answer
  spellings: string[]; // distinct spellings, most common first, then alphabetical
}

/** A spelling as shown: trimmed, inner runs of space as one space. */
const spelling = (s: string) => s.trim().replace(/\s+/g, " ");
const byText = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

function makeGroup(key: string | null, items: { team: number; text: string }[]): AnswerGroup {
  const counts = new Map<string, number>();
  for (const it of items) {
    const sp = spelling(it.text);
    counts.set(sp, (counts.get(sp) ?? 0) + 1);
  }
  const spellings = [...counts.keys()].sort((a, b) => (counts.get(b) ?? 0) - (counts.get(a) ?? 0) || byText(a, b));
  const label = key === "" ? "" : (spellings[0] ?? "");
  return {
    key: key === "" ? "" : normalise(label),
    label,
    teams: items.map((i) => i.team).sort((a, b) => a - b),
    spellings: spellings.filter((s) => s !== ""),
  };
}

/**
 * One question's answers in piles for marking. Every answer is in exactly one pile; the piles with
 * the most teams come first, then by label; the blank answers (nothing left once normalised) are
 * one pile at the end, with key and label "". The result doesn't depend on the order of `entries`.
 */
export function groupAnswers(entries: readonly { team: number; text: string }[]): AnswerGroup[] {
  const buckets = new Map<string, { team: number; text: string }[]>();
  const blanks: { team: number; text: string }[] = [];
  for (const e of entries) {
    const n = normalise(e.text);
    if (n === "") { blanks.push(e); continue; }
    const b = buckets.get(n);
    if (b) b.push(e);
    else buckets.set(n, [e]);
  }
  const forms = [...buckets.keys()].sort(byText);
  // Union-find over buckets: the components are the same whatever order pairs are joined in.
  const parent = forms.map((_, i) => i);
  const find = (i: number): number => {
    while (parent[i] !== i) {
      parent[i] = parent[parent[i]];
      i = parent[i];
    }
    return i;
  };
  for (let i = 0; i < forms.length; i++) {
    for (let j = i + 1; j < forms.length; j++) {
      const ri = find(i);
      const rj = find(j);
      if (ri === rj) continue;
      if (similarNormal(forms[i], forms[j])) parent[Math.max(ri, rj)] = Math.min(ri, rj);
    }
  }
  const members = new Map<number, { team: number; text: string }[]>();
  forms.forEach((f, i) => {
    const r = find(i);
    const list = members.get(r) ?? [];
    list.push(...(buckets.get(f) ?? []));
    members.set(r, list);
  });
  const groups = [...members.values()].map((items) => makeGroup(null, items));
  groups.sort((a, b) => b.teams.length - a.teams.length || byText(a.label, b.label));
  if (blanks.length > 0) groups.push(makeGroup("", blanks));
  return groups;
}

/**
 * A round's piles, question by question. `answersByTeam[t]` is team t's sheet (index = join
 * order), `[q]` its answer to question q + 1; a missing answer counts as blank. A team with no
 * sheet (null or undefined) is left out of every pile.
 */
export function groupRound(answersByTeam: ReadonlyArray<readonly string[] | null | undefined>, questions: number): AnswerGroup[][] {
  const out: AnswerGroup[][] = [];
  for (let q = 0; q < questions; q++) {
    const entries: { team: number; text: string }[] = [];
    answersByTeam.forEach((sheet, team) => {
      if (sheet) entries.push({ team, text: sheet[q] ?? "" });
    });
    out.push(groupAnswers(entries));
  }
  return out;
}

/**
 * The marks for a round, one mask per team in join order (bit q is question q + 1), from the piles
 * the host marked right (`right[q][g]` for pile g of question q) and, for paper teams marked by
 * hand, `extra`: team -> question indices (0-based, like `right`) ticked. Teams and questions out of
 * range are ignored.
 */
export function masksFromMarks(
  groupsPerQuestion: readonly (readonly AnswerGroup[])[],
  right: readonly (readonly boolean[])[],
  teamCount: number,
  extra?: ReadonlyMap<number, ReadonlySet<number>>,
): number[] {
  const masks = new Array<number>(Math.max(0, teamCount)).fill(0);
  const questions = Math.min(groupsPerQuestion.length, 31);
  for (let q = 0; q < questions; q++) {
    const groups = groupsPerQuestion[q];
    const marks = right[q] ?? [];
    groups.forEach((g, gi) => {
      if (marks[gi] !== true) return;
      for (const t of g.teams) if (Number.isInteger(t) && t >= 0 && t < masks.length) masks[t] |= 1 << q;
    });
  }
  if (extra) {
    for (const [t, qs] of extra) {
      if (!Number.isInteger(t) || t < 0 || t >= masks.length) continue;
      for (const q of qs) if (Number.isInteger(q) && q >= 0 && q < questions) masks[t] |= 1 << q;
    }
  }
  return masks;
}
