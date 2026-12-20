// What the quiz chat says and does, on plain Quiz objects: every line a team and a host see, the
// numbered options, a stale number, a restart that mustn't repeat itself.

import { test } from "node:test";
import assert from "node:assert/strict";
import type { Quiz, Team } from "../domain/quiz.ts";
import {
  applyEdits, choose, decide, draftKey, editReply, emptyMemory, finalSummary, hostEvents, hostProgress, loadMemory, names, normDraft, optionsFor,
  optionsText, pickNumber, pickWords, quizEvents, quizOfSource, readMessage, roleOf, roomName, roomSource, sheetText, teamEvents, worthARoom,
  type Event,
} from "./logic.ts";
import { parseTeamMessage } from "../domain/chat.ts";

const T0 = 1_800_000_000;
const HOST = "0x" + "aa".repeat(20);
const PRIYA = "0x" + "01".repeat(20);
const TOM = "0x" + "02".repeat(20);
const KEY = ("0x" + "11".repeat(32)) as `0x${string}`;
const $ = (d: number) => BigInt(Math.round(d * 1_000_000));

function team(index: number, who: string, name: string, players = 4, score = 0, paper = false): Team {
  return { index, who, name, players, score, paper };
}

function quiz(over: Partial<Quiz> = {}): Quiz {
  return {
    id: 7, host: HOST, name: "Tuesday at The Wheatsheaf", entryPerHead: $(2), rounds: 6, questions: 8, splitBps: [7000, 3000, 0], hostKey: KEY,
    finishBy: T0 + 4 * 3600, currentRound: 0, roundOpen: false, markedRounds: 0, state: "open", pot: $(18),
    teams: [team(0, PRIYA, "Quiz Team Aguilera"), team(1, TOM, "Les Quizerables", 5)], handedIn: [], masks: [],
    ...over,
  };
}

const ctx = { filled: null, owed: 0n };
const byKey = (ev: Event[], key: string) => ev.find((e) => e.key === key);

test("rooms, names and the draft key the page shares", () => {
  assert.equal(roomSource(7), "pens-down/quiz/7");
  assert.equal(quizOfSource("pens-down/quiz/7"), 7);
  assert.equal(quizOfSource("pens-down/home"), null);
  assert.equal(quizOfSource("reserved/guest/7"), null);
  assert.equal(roomName(quiz()), "Tuesday at The Wheatsheaf, quiz 7");
  assert.equal(draftKey(7, 3), "draft:7:3");
  assert.equal(names(["A"]), "A");
  assert.equal(names(["A", "B"]), "A and B");
  assert.equal(names(["A", "B", "C"]), "A, B and C");
  assert.equal(names(["A", "B", "C", "D"], 2), "A, B and 2 more");
});

test("options are numbered lines, and a number or the option's words picks one", () => {
  const opts = [{ id: "sheet", title: "See your sheet" }, { id: "handin:3", title: "Hand in" }];
  assert.equal(optionsText("Round 3 is open.", opts), "Round 3 is open.\n\nReply with a number:\n1. See your sheet\n2. Hand in");
  assert.equal(optionsText("Hello.", []), "Hello.");
  assert.equal(pickNumber(2, opts)?.id, "handin:3");
  assert.equal(pickNumber(3, opts), null);
  assert.equal(pickNumber(0, opts), null);
  const collect = [{ id: "collect", title: "Collect $6.60" }, { id: "pensdown:2", title: "Pens down" }];
  assert.equal(pickWords("collect", collect)?.id, "collect");
  assert.equal(pickWords("Pens down!", collect)?.id, "pensdown:2");
  assert.equal(pickWords("ok", collect), null);
  assert.equal(pickWords("paris", collect), null);
});

test("who I am: a team, the host, or both; a paper team is never the host's own team", () => {
  const q = quiz({ teams: [team(0, PRIYA, "Quiz Team Aguilera"), team(1, HOST, "Table 9", 3, 0, true)] });
  assert.equal(roleOf(q, PRIYA).team?.name, "Quiz Team Aguilera");
  assert.equal(roleOf(q, PRIYA).host, false);
  assert.equal(roleOf(q, HOST).team, null);
  assert.equal(roleOf(q, HOST).host, true);
  assert.equal(roleOf(q, PRIYA.toUpperCase().replace("0X", "0x")).team?.index, 0);
});

test("a team hears it's in, with the entry it paid", () => {
  const q = quiz();
  const ev = teamEvents(q, q.teams[1], ctx);
  assert.equal(ev.length, 1);
  assert.equal(ev[0].text, "You're in as Les Quizerables. Entry paid: $10. I'll post here when round 1 opens.");
  assert.equal(ev[0].catchUp, true);
});

test("a round opening, handing in, and pens down with and without a sheet", () => {
  const open = quiz({ currentRound: 3, roundOpen: true, handedIn: [[true, true], [true, true], [true, false]], markedRounds: 2, masks: [[1, 1], [1, 1]] });
  const ev = teamEvents(open, open.teams[0], { filled: 7, owed: 0n });
  assert.equal(byKey(ev, "t:open:3")?.text, "Round 3 is open: 8 questions. Reply with answers like 4 Ulaanbaatar, then hand in.");
  assert.equal(byKey(ev, "t:open:3")?.notify, "Round 3 of Tuesday at The Wheatsheaf is open. Answer in the chat or on the page.");
  assert.equal(byKey(ev, "t:in:3")?.text, "Handed in round 3: 7 of 8 answered. You can change it until pens down.");
  assert.equal(byKey(ev, "t:down:3"), undefined);
  assert.equal(byKey(ev, "t:in:2")?.text, "Handed in round 2. You can change it until pens down.");

  const down = { ...open, roundOpen: false };
  const mine = teamEvents(down, down.teams[0], ctx);
  assert.equal(byKey(mine, "t:down:3")?.text, "Pens down on round 3. Your sheet is sealed.");
  assert.equal(byKey(mine, "t:down:3")?.notify, undefined);
  const late = teamEvents(down, down.teams[1], ctx);
  assert.equal(byKey(late, "t:down:3")?.text, "Pens down on round 3. Your sheet didn't go in, so this round scores 0.");
  assert.equal(byKey(late, "t:down:3")?.notify, "Pens down on round 3 of Tuesday at The Wheatsheaf. Your sheet didn't go in.");
});

test("a marked round: the score out of the questions, and the place with the running total", () => {
  // Priya 7, 6, 7 = 20; Tom 8, 7, 7 = 22.
  const masks = [[0x7f, 0xff], [0x3f, 0x7f], [0x7f, 0x7f]];
  const q = quiz({ currentRound: 3, roundOpen: false, markedRounds: 3, masks, handedIn: [[true, true], [true, true], [true, true]], teams: [team(0, PRIYA, "Quiz Team Aguilera", 4, 20), team(1, TOM, "Les Quizerables", 5, 22)] });
  assert.equal(byKey(teamEvents(q, q.teams[0], ctx), "t:marked:3")?.text, "Round 3 marked: you scored 7 of 8. You're 2nd with 20.");
  assert.equal(byKey(teamEvents(q, q.teams[1], ctx), "t:marked:1")?.text, "Round 1 marked: you scored 8 of 8. You're 1st with 8.");
  const tied = quiz({ ...q, masks: [[0xff, 0xff]], markedRounds: 1, currentRound: 1 });
  assert.equal(byKey(teamEvents(tied, tied.teams[0], ctx), "t:marked:1")?.text, "Round 1 marked: you scored 8 of 8. You're tied 1st with 8.");
});

// The scenario in PRODUCT.md: six teams, $44, 70/30; Aguilera and The Mitochondria tie second.
function finished(): Quiz {
  const t = [
    team(0, PRIYA, "Quiz Team Aguilera", 4, 37), team(1, TOM, "Les Quizerables", 5, 39), team(2, "0x" + "03".repeat(20), "Universally Challenged", 3, 31),
    team(3, "0x" + "04".repeat(20), "The Mitochondria", 4, 37), team(4, "0x" + "05".repeat(20), "Agatha Quiztie", 2, 19), team(5, "0x" + "06".repeat(20), "Sofa So Good", 4, 28),
  ];
  return quiz({ teams: t, pot: $(44), state: "finished", currentRound: 6, markedRounds: 6, masks: [], handedIn: [] });
}

test("finished: the place, tied or not, what's owed, and the collect option", () => {
  const q = finished();
  const priya = byKey(teamEvents(q, q.teams[0], { filled: null, owed: $(6.6) }), "t:final");
  assert.equal(priya?.text, "Final: you came 2nd, tied, with 37. You're owed $6.60.");
  assert.equal(priya?.notify, "You're owed $6.60 from Tuesday at The Wheatsheaf. Collect it in the chat.");
  assert.deepEqual(optionsFor(q, PRIYA, $(6.6)), [{ id: "collect", title: "Collect $6.60" }]);
  assert.equal(byKey(teamEvents(q, q.teams[1], { filled: null, owed: 0n }), "t:final")?.text, "Final: you came 1st with 39. You won $30.80, and it's already collected.");
  const last = byKey(teamEvents(q, q.teams[4], ctx), "t:final");
  assert.equal(last?.text, "Final: you came 6th with 19. Thanks for playing.");
  assert.equal(last?.notify, undefined);
});

test("cancelled: the entry comes back", () => {
  const q = quiz({ state: "cancelled" });
  assert.equal(byKey(teamEvents(q, q.teams[0], { filled: null, owed: $(8) }), "t:cancelled")?.text, "Tuesday at The Wheatsheaf was cancelled. Your entry of $8 is waiting for you to collect.");
  assert.equal(byKey(hostEvents(q), "h:cancelled")?.text, "Tuesday at The Wheatsheaf was cancelled. Every team can collect its entry back.");
});

test("the host's room: hello, round open with the count, pens down and ready to mark, the final summary", () => {
  const q = quiz({ currentRound: 3, roundOpen: false, markedRounds: 2, masks: [[1, 1], [1, 3]], handedIn: [[true, true], [true, true], [true, false]] });
  const ev = hostEvents(q);
  assert.match(byKey(ev, "h:hello")!.text, /^You're hosting Tuesday at The Wheatsheaf: 2 teams so far, \$18 in the pot\./);
  assert.equal(byKey(ev, "h:open:3")?.text, "Round 3 is open: 1 of 2 sheets in.");
  assert.equal(byKey(ev, "h:down:3")?.text, "Pens down on round 3: 1 of 2 sheets went in. Round 3 is ready to mark: open the quiz page to mark it by piles.");
  assert.equal(byKey(ev, "h:down:3")?.catchUp, true);
  assert.equal(byKey(ev, "h:marked:2")?.text, "Round 2 marked. Top of the table: Les Quizerables with 3.");
  assert.equal(ev.some((e) => e.notify), false);
  assert.equal(finalSummary(finished()), "Final: Les Quizerables won with 39. The pot of $44 is paid out: 1st Les Quizerables, $30.80; 2nd, tied, Quiz Team Aguilera and The Mitochondria, $6.60 each.");
  const paper = finished();
  paper.teams[1] = { ...paper.teams[1], who: HOST, paper: true };
  assert.match(finalSummary(paper), /Paper teams' winnings, \$30\.80, come to you to hand over in cash\.$/);
});

test("host vs team: only my own role's lines, and the options each one gets", () => {
  const q = quiz({ currentRound: 1, roundOpen: true, handedIn: [[false, false]] });
  assert.ok(quizEvents(q, HOST, ctx).every((e) => e.key.startsWith("h:")));
  assert.ok(quizEvents(q, PRIYA, ctx).every((e) => e.key.startsWith("t:")));
  assert.deepEqual(quizEvents(q, "0x" + "99".repeat(20), ctx), []);
  assert.deepEqual(optionsFor(q, PRIYA, 0n).map((o) => o.title), ["See your sheet", "Hand in"]);
  assert.deepEqual(optionsFor(q, HOST, 0n), [{ id: "pensdown:1", title: "Pens down" }]);
  const between = { ...q, roundOpen: false };
  assert.deepEqual(optionsFor(between, HOST, 0n), [{ id: "open:2", title: "Open round 2" }]);
  assert.deepEqual(optionsFor(between, PRIYA, 0n), []);
  const handed = { ...q, handedIn: [[true, false]] };
  assert.deepEqual(optionsFor(handed, PRIYA, $(1)).map((o) => o.title), ["See your sheet", "Hand in again", "Collect $1"]);
  // A host who also plays sees both.
  const both = { ...q, teams: [...q.teams, team(2, HOST, "The Host's Table", 2)] };
  assert.deepEqual(optionsFor(both, HOST, 0n).map((o) => o.id), ["sheet", "handin:1", "pensdown:1"]);
});

test("first sight posts only what still matters; later each event goes once; a restart repeats nothing", () => {
  const q = quiz({ currentRound: 3, roundOpen: true, markedRounds: 2, masks: [[1, 1], [3, 1]], handedIn: [[true, true], [true, true], [false, false]] });
  const ev = teamEvents(q, q.teams[0], ctx);
  const first = choose(q.id, ev, {}, true);
  assert.deepEqual(first.post.map((e) => e.key), ["t:joined", "t:marked:2", "t:open:3"]);
  assert.ok(first.quiet.includes("7:t:open:1") && first.quiet.includes("7:t:down:2"));
  const posted: Record<string, number> = {};
  for (const e of first.post) posted[`7:${e.key}`] = T0;
  for (const k of first.quiet) posted[k] = T0;
  // A restart with the memory saved: nothing new.
  assert.deepEqual(choose(q.id, ev, posted, false).post, []);
  // Pens down after the restart: just that.
  const down = { ...q, roundOpen: false };
  assert.deepEqual(choose(q.id, teamEvents(down, down.teams[0], ctx), posted, false).post.map((e) => e.key), ["t:down:3"]);
});

test("the host's running count: on change, at most every 30 s; still out once a minute", () => {
  const q = quiz({ currentRound: 2, roundOpen: true, handedIn: [[true, true], [false, false]] });
  const start = hostProgress(q, T0, undefined);
  assert.equal(start.text, null);
  assert.deepEqual(start.next, { round: 2, n: 0, at: T0, outAt: T0 });
  const one = { ...q, handedIn: [[true, true], [true, false]] };
  assert.equal(hostProgress(one, T0 + 10, start.next).text, null); // too soon after the last line
  const later = hostProgress(one, T0 + 30, start.next);
  assert.equal(later.text, "1 of 2 sheets in. 1 sheet still out: Les Quizerables.");
  assert.equal(hostProgress(one, T0 + 75, later.next).text, null);
  const nudge = hostProgress(one, T0 + 90, later.next);
  assert.equal(nudge.text, "1 sheet still out: Les Quizerables.");
  assert.equal(nudge.next?.n, 1);
  const all = { ...q, handedIn: [[true, true], [true, true]] };
  assert.equal(hostProgress(all, T0 + 200, nudge.next).text, "All 2 sheets are in for round 2.");
  assert.deepEqual(hostProgress({ ...all, roundOpen: false }, T0 + 300, nudge.next), { text: null, next: null });
});

test("typed messages: answers, numbers, words, hand in, sheet, help", () => {
  const offers = [{ id: "sheet", title: "See your sheet" }, { id: "handin:3", title: "Hand in" }];
  const q = { questions: 8 };
  assert.deepEqual(readMessage("4 Ulaanbaatar", q, offers), { kind: "edit", cmds: [{ kind: "answer", q: 4, text: "Ulaanbaatar" }], handIn: false });
  assert.deepEqual(readMessage("1 Paris\n2 Rome\nhand in", q, offers), { kind: "edit", cmds: parseTeamMessage("1 Paris\n2 Rome\nhand in", 8), handIn: true });
  assert.deepEqual(readMessage("2", q, offers), { kind: "option", option: offers[1] });
  assert.deepEqual(readMessage("2.", q, offers), { kind: "option", option: offers[1] });
  assert.deepEqual(readMessage("5", q, offers), { kind: "noOption", n: 5 });
  assert.deepEqual(readMessage("hand in", q, offers), { kind: "handin" });
  assert.deepEqual(readMessage("sheet", q, offers), { kind: "sheet" });
  assert.deepEqual(readMessage("see your sheet", q, offers), { kind: "option", option: offers[0] });
  assert.deepEqual(readMessage("collect", q, [{ id: "collect", title: "Collect $6.60" }]), { kind: "option", option: { id: "collect", title: "Collect $6.60" } });
  assert.deepEqual(readMessage("what?", q, offers), { kind: "help" });
  assert.deepEqual(readMessage("", q, offers), { kind: "help" });
  assert.deepEqual(readMessage("9 Oslo", q, offers), { kind: "help" }); // no question 9
});

test("the working sheet: edits, the reply, and the numbered sheet", () => {
  const d0 = normDraft(["", "", "", "Ulan Bator", 5, "Rome"], 8);
  assert.deepEqual(d0, ["", "", "", "Ulan Bator", "", "Rome", "", ""]);
  assert.deepEqual(normDraft("junk", 3), ["", "", ""]);
  const e = applyEdits(d0, parseTeamMessage("4 Ulaanbaatar", 8));
  assert.equal(e.draft[3], "Ulaanbaatar");
  assert.equal(editReply(e, 8, false), "Q4 saved. 2 of 8 written.");
  const many = applyEdits(e.draft, parseTeamMessage("1 Paris; 2 Oslo; 6 -; nonsense", 8));
  assert.equal(editReply(many, 8, false), "Q1 and Q2 saved, Q6 cleared. 3 of 8 written. One line didn't look like an answer: write the question number, then the answer.");
  assert.equal(editReply(applyEdits(e.draft, parseTeamMessage("5 Lima", 8)), 8, true), "Q5 saved. 3 of 8 written. The sheet you handed in doesn't have this yet, so hand in again to send it.");
  assert.equal(sheetText(3, ["Paris", "", "Rome"], false, true), "Your sheet for round 3, 2 of 3 written:\n\n1. Paris\n2. (blank)\n3. Rome\n\nNot handed in yet.");
  assert.match(sheetText(3, ["Paris"], true, false), /Pens are down: this is what you wrote on this phone\.$/);
});

test("a number means what the room showed, checked against the quiz as it is now (the stale number)", () => {
  const open = quiz({ currentRound: 3, roundOpen: true, handedIn: [[true, true], [true, true], [false, false]] });
  const shown = optionsFor(open, PRIYA, 0n); // 1. See your sheet 2. Hand in
  const picked = readMessage("2", open, shown);
  assert.equal(picked.kind, "option");
  if (picked.kind !== "option") return;
  assert.deepEqual(decide(picked.option, open, PRIYA, 0n), { kind: "handin", round: 3 });
  // Pens down happened between the message and the reply.
  const down = { ...open, roundOpen: false };
  assert.deepEqual(decide(picked.option, down, PRIYA, 0n), { kind: "say", text: "Pens are down on round 3, so the sheet can't change now." });
  // Or the next round opened since.
  const next = { ...open, currentRound: 4, handedIn: [...open.handedIn, [false, false]] };
  assert.deepEqual(decide(picked.option, next, PRIYA, 0n), { kind: "say", text: "Pens are down on round 3, so the sheet can't change now. Round 4 is open now." });
  // "hand in" before any round.
  assert.equal(decide({ id: "handin:0", title: "" }, quiz(), PRIYA, 0n).kind, "say");
});

test("host options: pens down and opening the next round send the right call, and stale ones explain", () => {
  const open = quiz({ currentRound: 2, roundOpen: true, handedIn: [[true, true], [true, false]] });
  const pd = decide({ id: "pensdown:2", title: "Pens down" }, open, HOST, 0n);
  assert.equal(pd.kind, "call");
  if (pd.kind === "call") assert.deepEqual(pd.call, { fn: "pensDown", quiz: 7 });
  assert.deepEqual(decide({ id: "pensdown:2", title: "Pens down" }, { ...open, roundOpen: false }, HOST, 0n), { kind: "say", text: "Pens are already down on round 2." });
  assert.deepEqual(decide({ id: "pensdown:2", title: "Pens down" }, open, PRIYA, 0n), { kind: "say", text: "Only the night's host can say pens down." });
  const between = { ...open, roundOpen: false };
  const op = decide({ id: "open:3", title: "Open round 3" }, between, HOST, 0n);
  if (op.kind !== "call") assert.fail("expected a call");
  else assert.deepEqual(op.call, { fn: "openRound", quiz: 7 });
  assert.deepEqual(decide({ id: "open:3", title: "" }, open, HOST, 0n), { kind: "say", text: "Round 2 is still open. Say pens down on it first." });
  assert.deepEqual(decide({ id: "collect", title: "" }, open, PRIYA, 0n), { kind: "say", text: "There's nothing waiting for you to collect." });
  const c = decide({ id: "collect", title: "" }, open, PRIYA, $(6.6));
  assert.equal(c.kind === "call" ? c.call.fn : null, "withdraw");
});

test("memory read back from storage keeps only what's well formed; old finished quizzes get no room", () => {
  assert.deepEqual(loadMemory(null), emptyMemory());
  const m = loadMemory({ rooms: { "pens-down/quiz/1": "r1", bad: 3 }, posted: { "1:t:joined": 5, x: "no" }, offers: { r1: [{ id: "sheet", title: "See your sheet" }], r2: [1] }, progress: { 1: { round: 1, n: 0, at: 1, outAt: 1 } }, seen: "x" });
  assert.deepEqual(m.rooms, { "pens-down/quiz/1": "r1" });
  assert.deepEqual(m.posted, { "1:t:joined": 5 });
  assert.deepEqual(Object.keys(m.offers), ["r1"]);
  assert.deepEqual(m.seen, {});
  const old = quiz({ state: "finished", finishBy: T0 - 3 * 86_400 });
  assert.equal(worthARoom(old, T0, false), false);
  assert.equal(worthARoom(old, T0, true), true);
  assert.equal(worthARoom(quiz(), T0, false), true);
});
