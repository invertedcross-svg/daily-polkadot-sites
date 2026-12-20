// The sample night: Tuesday's quiz at The Wheatsheaf, exactly the scenario in PRODUCT.md. Six
// teams, six rounds of eight questions, $2 a head, 70/30. It runs on the in-memory FakeChain with
// the real sealing (src/domain/seal.ts) and the real grouping (src/domain/answers.ts), seeded so
// every run is the same: fixed keys, fixed nonces, no Math.random and no clock.

import { FakeChain, sheetKey } from "./chain/fake.ts";
import type { Hex, Quiz } from "./domain/quiz.ts";
import { keyPair, sealSheet, commitment, commitSalt, toHex } from "./domain/seal.ts";
import { groupRound, masksFromMarks, normalise, similar, type AnswerGroup } from "./domain/answers.ts";
import { UNIT } from "./domain/money.ts";

export const STAGES = ["sheet", "live", "marking", "marked", "final", "join", "start"] as const;
export type Stage = (typeof STAGES)[number];

/** Which phone the sample shows, for each stage. */
export const STAGE_INFO: Record<Stage, { who: Person; label: string }> = {
  start: { who: "dev", label: "Dev, before round 1" },
  join: { who: "ben", label: "Ben joins" },
  sheet: { who: "priya", label: "Priya writes round 3" },
  live: { who: "dev", label: "Dev waits for sheets" },
  marking: { who: "dev", label: "Dev marks round 3" },
  marked: { who: "priya", label: "Priya sees her marks" },
  final: { who: "tom", label: "Tom collects" },
};

export type Person = "dev" | "priya" | "tom" | "hannah" | "kwame" | "ben";
export const ADDR: Record<Person, string> = {
  dev: "0x00000000000000000000000000000000000de701",
  priya: "0x0000000000000000000000000000000000a91a01",
  tom: "0x0000000000000000000000000000000000a70201",
  hannah: "0x0000000000000000000000000000000000a4a301",
  kwame: "0x0000000000000000000000000000000000a14e01",
  ben: "0x0000000000000000000000000000000000ab3e01",
};
export const PEOPLE: Record<Person, string> = { dev: "Dev", priya: "Priya", tom: "Tom", hannah: "Hannah", kwame: "Kwame", ben: "Ben" };

/** Each person's seed for the sealing key, fixed so the sample is the same every time. */
export function seedOf(p: Person): Uint8Array {
  const order: Person[] = ["dev", "priya", "tom", "hannah", "kwame", "ben"];
  const i = order.indexOf(p);
  return Uint8Array.from({ length: 32 }, (_, k) => (i * 37 + k * 11 + 7) & 0xff);
}

const START = 1_798_480_800; // Tue 22 Dec 2026, 7:45 pm in New York: the quiz is reached by the clock only through this
const ENTRY = 2n * UNIT;

interface TeamDef { name: string; captain: Person | null; players: number }
export const TEAMS: TeamDef[] = [
  { name: "Quiz Team Aguilera", captain: "priya", players: 4 },
  { name: "Les Quizerables", captain: "tom", players: 5 },
  { name: "Universally Challenged", captain: "hannah", players: 3 },
  { name: "The Mitochondria", captain: "kwame", players: 4 },
  { name: "Agatha Quiztie", captain: null, players: 2 }, // on paper: Dev took their $4 at the door
  { name: "Sofa So Good", captain: "ben", players: 4 },
];

/** What Dev read out in round 3, General knowledge. The site never sees questions: the sample shows
 *  them so a stranger can follow the marking. */
export const ROUND3_QUESTIONS = [
  "What is the capital of Mongolia?",
  "Which element has the symbol K?",
  "How many players are in a rugby union team?",
  "Who painted The Persistence of Memory?",
  "Which country has the most natural lakes?",
  "What is the longest bone in the human body?",
  "In which year did the Berlin Wall fall?",
  "What is a group of crows called?",
];
const ROUND3_KEY: string[][] = [
  ["Ulaanbaatar"], ["Potassium"], ["15", "fifteen"], ["Salvador Dali", "Dali"], ["Canada"], ["Femur", "Thigh bone"], ["1989"], ["A murder"],
];

/** Every team's round 3 sheet, as written (Agatha Quiztie's is on paper; Dev ticks it by hand). */
export const ROUND3: (string[] | null)[] = [
  ["Ulaanbaatar", "Potassium", "15", "Dali", "Canada", "Femur", "1989", "A murder"],
  ["Ulaanbaatar", "Potassium", "15", "Salvador Dalí", "Canada", "Femur", "1989", "murder"],
  ["Ulan Bator", "Krypton", "15", "Dali", "Russia", "femur", "1989", "a murder"],
  ["ulaanbaatar", "potassium", "13", "Magritte", "Canada", "Thigh bone", "1990", "Murder"],
  null,
  ["Beijing", "Potassium", "fifteen", "Dalí", "Canada", "Femur", "1989", "A murder"],
];
/** The paper team's sheet, read off the paper by Dev: Q1 to Q4 and Q6 right. */
export const PAPER_TICKS = new Map<number, Set<number>>([[4, new Set([0, 1, 2, 3, 5])]]);
export const PAPER_ANSWERS: Record<number, string[]> = { 4: ["Ulanbatar", "Potassium", "15", "Salvador Dali", "Finland", "Femur", "1991", "a parliament"] };
/** Priya's sheet half written when the sample opens on her phone. */
export const PRIYA_DRAFT = ["Ulaanbaatar", "Potassium", "15", "Dali", "", "", "", ""];

/** Round scores per team, rounds 1 to 6 (round 3 comes from the sheets above). */
const ROUND_SCORES: number[][] = [
  [6, 6, 8, 5, 6, 6], // 37
  [7, 6, 8, 6, 6, 6], // 39
  [5, 5, 6, 5, 5, 5], // 31
  [7, 7, 5, 6, 6, 6], // 37
  [3, 3, 5, 3, 3, 2], // 19
  [6, 5, 7, 5, 0, 5], // 28: Sofa So Good handed in late in round 5
];

/** A mask with n right answers out of 8, spread differently for each team and round. */
function maskOf(n: number, team: number, round: number): number {
  let m = 0;
  for (let k = 0; k < n; k++) m |= 1 << ((k * 3 + team + round) % 8);
  // collisions can't happen: k*3 mod 8 is a permutation of 0..7
  return m;
}

/** Which piles are right in round 3, by Dev's own answers. */
export function round3Right(groups: AnswerGroup[][]): boolean[][] {
  return groups.map((gs, q) => gs.map((g) => g.key !== "" && g.spellings.some((s) => ROUND3_KEY[q].some((k) => similar(s, k) || normalise(s) === normalise(k)))));
}

export class Demo {
  readonly chain: FakeChain;
  readonly quizId = 1;
  readonly stage: Stage;
  readonly person: Person;
  /** The sample's own little store (drafts), standing in for the app's storage. */
  readonly drafts = new Map<string, string[]>();

  private constructor(stage: Stage) {
    this.stage = stage;
    this.person = STAGE_INFO[stage].who;
    this.chain = new FakeChain(START, ADDR.dev);
    this.chain.delay = 380;
    for (const p of Object.keys(ADDR) as Person[]) this.chain.fund(ADDR[p], 40n * UNIT);
    this.build();
    this.chain.as(ADDR[this.person]);
  }

  static start(stage: Stage): Demo { return new Demo(stage); }

  hostKey(): Hex { return toHex(keyPair(seedOf("dev")).public); }
  seed(): Uint8Array { return seedOf(this.person); }

  private quizAt(round: number, open: boolean, marked: number, teamsJoined = TEAMS.length): Quiz {
    const teams = TEAMS.slice(0, teamsJoined).map((t, i) => ({
      index: i, who: t.captain ? ADDR[t.captain] : ADDR.dev, name: t.name, players: t.players, paper: !t.captain,
      score: ROUND_SCORES[i].slice(0, marked).reduce((a, b) => a + b, 0),
    }));
    const handedIn: boolean[][] = [];
    for (let r = 1; r <= round; r++) handedIn.push(teams.map((t) => !t.paper && (r < round || !open) && !(r === 5 && t.index === 5)));
    const masks: number[][] = [];
    for (let r = 1; r <= marked; r++) masks.push(teams.map((t) => maskOf(ROUND_SCORES[t.index][r - 1], t.index, r)));
    return {
      id: this.quizId, host: ADDR.dev, name: "The Wheatsheaf, Tuesday", entryPerHead: ENTRY, rounds: 6, questions: 8, splitBps: [7000, 3000, 0],
      hostKey: this.hostKey(), finishBy: START + 6 * 3600, currentRound: round, roundOpen: open, markedRounds: marked, state: "open",
      pot: teams.reduce((a, t) => a + ENTRY * BigInt(t.players), 0n), teams, handedIn, masks,
    };
  }

  /** Hands in a team's real sealed round 3 sheet. */
  private handIn(team: number) {
    const t = TEAMS[team];
    const answers = ROUND3[team];
    if (!t.captain || !answers) return;
    const seed = seedOf(t.captain);
    const nonce = Uint8Array.from({ length: 24 }, (_, k) => (team * 29 + k * 13 + 3) & 0xff);
    const hostPub = keyPair(seedOf("dev")).public;
    const sheet = toHex(sealSheet({ quiz: this.quizId, round: 3, answers }, seed, hostPub, nonce));
    const commit = commitment(this.quizId, 3, ADDR[t.captain], answers, commitSalt(seed, this.quizId, 3));
    this.chain.as(ADDR[t.captain]).run({ fn: "handIn", quiz: this.quizId, round: 3, sheet, commitment: commit });
  }

  private build() {
    const c = this.chain;
    switch (this.stage) {
      case "start":
      case "join":
        c.seed(this.quizAt(0, false, 0, this.stage === "join" ? 5 : 4));
        break;
      case "sheet":
        c.seed(this.quizAt(3, true, 2));
        this.handIn(1); this.handIn(2);
        this.drafts.set(`draft:${this.quizId}:3`, [...PRIYA_DRAFT]);
        break;
      case "live":
        c.seed(this.quizAt(3, true, 2));
        this.handIn(0); this.handIn(1); this.handIn(2); this.handIn(5);
        break;
      case "marking":
      case "marked": {
        c.seed(this.quizAt(3, true, 2));
        for (const i of [0, 1, 2, 3, 5]) this.handIn(i);
        c.as(ADDR.dev).run({ fn: "pensDown", quiz: this.quizId });
        if (this.stage === "marked") {
          const groups = groupRound(ROUND3, 8);
          const masks = masksFromMarks(groups, round3Right(groups), TEAMS.length, PAPER_TICKS);
          c.as(ADDR.dev).run({ fn: "mark", quiz: this.quizId, round: 3, masks });
          this.drafts.set(`draft:${this.quizId}:3`, [...(ROUND3[0] ?? [])]);
        }
        break;
      }
      case "final": {
        const q = this.quizAt(6, false, 6);
        const sheets = new Map<string, { sheet: Hex; commitment: Hex }>();
        c.seed(q, sheets);
        c.as(ADDR.dev).run({ fn: "finish", quiz: this.quizId });
        break;
      }
    }
  }

  /** The demo's notes for the host's marking screen: the question Dev read out. */
  question(round: number, q: number): string | null {
    return round === 3 ? ROUND3_QUESTIONS[q] ?? null : null;
  }

  /** Dev's own reading of a paper team's sheet (the sample only). */
  paperAnswers(team: number): string[] | null { return PAPER_ANSWERS[team] ?? null; }
}

/** Live signals the sample plays while Dev waits for sheets: progress and one phone away. */
export function playLive(d: Demo, stop: () => boolean) {
  const c = d.chain;
  const steps: [number, () => void][] = [
    [600, () => void c.signal({ kind: "writing", quiz: d.quizId, round: 3, team: ADDR.kwame, filled: 5 })],
    [1400, () => void c.signal({ kind: "away", quiz: d.quizId, round: 3, team: ADDR.kwame, seconds: 40 })],
    [2600, () => void c.signal({ kind: "writing", quiz: d.quizId, round: 3, team: ADDR.kwame, filled: 7 })],
  ];
  for (const [ms, f] of steps) setTimeout(() => { if (!stop()) f(); }, ms);
}

export { sheetKey };
